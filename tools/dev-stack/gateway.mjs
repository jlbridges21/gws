// LOCAL DEVELOPMENT/TEST ONLY.
// A tiny Supabase-compatible gateway so the app can run end-to-end without Docker:
//   /rest/v1/*     -> PostgREST (real RLS against local Postgres)
//   /auth/v1/*     -> minimal GoTrue subset (password grant, refresh, user, logout,
//                     admin create/list/update users, generate_link, verify)
//   /storage/v1/*  -> minimal object storage on local disk
// Never deploy this. Production uses a real Supabase project.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';
import { SignJWT, jwtVerify } from 'jose';

const PORT = Number(process.env.GATEWAY_PORT ?? 54321);
const POSTGREST = process.env.POSTGREST_URL ?? 'http://127.0.0.1:54330';
const SECRET = new TextEncoder().encode(process.env.LOCAL_JWT_SECRET ?? 'local-dev-jwt-secret-at-least-32-characters-long');
const DB = process.env.LOCAL_DATABASE_URL ?? 'postgres://localhost:5432/gws_local';
const STORAGE_DIR = path.resolve(process.env.LOCAL_STORAGE_DIR ?? '.local-storage');
const SITE = process.env.LOCAL_SITE_URL ?? 'http://localhost:3000';
const pool = new pg.Pool({ connectionString: DB });

const json = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', ...headers });
  res.end(body === undefined ? '' : JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => resolve(Buffer.concat(c))); });

async function sign(claims, exp = '1h') {
  return new SignJWT(claims).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setIssuedAt().setExpirationTime(exp).sign(SECRET);
}
async function verify(token) { try { return (await jwtVerify(token, SECRET)).payload; } catch { return null; } }
const bearer = (req) => (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '') || null;

function userJson(u) {
  return {
    id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email,
    email_confirmed_at: u.email_confirmed_at, created_at: u.created_at, updated_at: u.created_at,
    app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: u.raw_user_meta_data ?? {},
    identities: [], banned_until: u.banned_until,
  };
}
async function session(u) {
  const access_token = await sign({ sub: u.id, role: 'authenticated', aud: 'authenticated', email: u.email, session_id: crypto.randomUUID() });
  const refresh_token = await sign({ sub: u.id, typ: 'refresh' }, '30d');
  return { access_token, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token, user: userJson(u) };
}
const isService = async (req) => {
  const t = bearer(req) ?? req.headers.apikey;
  const c = t && (await verify(t));
  return c?.role === 'service_role';
};
const linkTokens = new Map(); // token_hash -> {userId, type}

async function auth(req, res, url) {
  const p = url.pathname.replace('/auth/v1', '');
  const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? JSON.parse((await readBody(req)).toString() || '{}') : {};
  if (p === '/settings') return json(res, 200, { external: { email: true, google: false }, disable_signup: true });
  if (p === '/token') {
    const grant = url.searchParams.get('grant_type');
    if (grant === 'password') {
      const { rows } = await pool.query("select * from auth.users where lower(email)=lower($1) and encrypted_password = crypt($2, encrypted_password)", [body.email, body.password]);
      if (!rows[0]) return json(res, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
      if (rows[0].banned_until && new Date(rows[0].banned_until) > new Date()) return json(res, 400, { code: 400, error_code: 'user_banned', msg: 'User is banned' });
      return json(res, 200, await session(rows[0]));
    }
    if (grant === 'refresh_token') {
      const c = await verify(body.refresh_token);
      if (!c || c.typ !== 'refresh') return json(res, 400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' });
      const { rows } = await pool.query('select * from auth.users where id=$1', [c.sub]);
      if (!rows[0]) return json(res, 400, { code: 400, msg: 'user not found' });
      return json(res, 200, await session(rows[0]));
    }
    return json(res, 400, { msg: 'unsupported grant' });
  }
  if (p === '/user' && req.method === 'GET') {
    const c = await verify(bearer(req) ?? '');
    if (!c?.sub || c.role !== 'authenticated') return json(res, 401, { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' });
    const { rows } = await pool.query('select * from auth.users where id=$1', [c.sub]);
    if (!rows[0]) return json(res, 403, { code: 403, error_code: 'user_not_found', msg: 'User not found' });
    return json(res, 200, userJson(rows[0]));
  }
  if (p === '/user' && req.method === 'PUT') {
    const c = await verify(bearer(req) ?? '');
    if (!c?.sub) return json(res, 401, { msg: 'invalid JWT' });
    if (body.password) await pool.query("update auth.users set encrypted_password = crypt($2, gen_salt('bf')) where id=$1", [c.sub, body.password]);
    const { rows } = await pool.query('select * from auth.users where id=$1', [c.sub]);
    return json(res, 200, userJson(rows[0]));
  }
  if (p === '/logout') return json(res, 204);
  if (p === '/verify' && req.method === 'POST') {
    const t = linkTokens.get(body.token_hash);
    if (!t) return json(res, 403, { code: 403, error_code: 'otp_expired', msg: 'Email link is invalid or has expired' });
    linkTokens.delete(body.token_hash);
    await pool.query('update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id=$1', [t.userId]);
    const { rows } = await pool.query('select * from auth.users where id=$1', [t.userId]);
    return json(res, 200, await session(rows[0]));
  }
  if (p === '/recover' && req.method === 'POST') return json(res, 200, {});
  if (p === '/authorize') return json(res, 400, { msg: 'Google sign-in is not available in the local dev stack' });
  // ---- admin ----
  if (p.startsWith('/admin')) {
    if (!(await isService(req))) return json(res, 401, { msg: 'service role required' });
    if (p === '/admin/users' && req.method === 'POST') {
      const { rows } = await pool.query(
        "insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data) values ($1, case when $2::text is null then null else crypt($2, gen_salt('bf')) end, case when $3 then now() end, $4) on conflict (email) do nothing returning *",
        [body.email, body.password ?? null, !!body.email_confirm, body.user_metadata ?? {}]);
      if (!rows[0]) return json(res, 422, { code: 422, error_code: 'email_exists', msg: 'A user with this email address has already been registered' });
      return json(res, 200, userJson(rows[0]));
    }
    if (p === '/admin/users' && req.method === 'GET') {
      const { rows } = await pool.query('select * from auth.users order by created_at');
      return json(res, 200, { users: rows.map(userJson), aud: 'authenticated' });
    }
    const m = p.match(/^\/admin\/users\/([0-9a-f-]+)$/);
    if (m && req.method === 'PUT') {
      if (body.ban_duration) await pool.query("update auth.users set banned_until = case when $2 = 'none' then null else now() + interval '100 years' end where id=$1", [m[1], body.ban_duration]);
      if (body.password) await pool.query("update auth.users set encrypted_password = crypt($2, gen_salt('bf')) where id=$1", [m[1], body.password]);
      const { rows } = await pool.query('select * from auth.users where id=$1', [m[1]]);
      return json(res, 200, userJson(rows[0]));
    }
    if (m && req.method === 'GET') {
      const { rows } = await pool.query('select * from auth.users where id=$1', [m[1]]);
      return rows[0] ? json(res, 200, userJson(rows[0])) : json(res, 404, { msg: 'not found' });
    }
    if (p === '/admin/generate_link') {
      let { rows } = await pool.query('select * from auth.users where lower(email)=lower($1)', [body.email]);
      if (!rows[0]) {
        if (body.type !== 'invite' && body.type !== 'signup') return json(res, 404, { code: 404, error_code: 'user_not_found', msg: 'User not found' });
        ({ rows } = await pool.query('insert into auth.users (email) values ($1) returning *', [body.email]));
      }
      const hashed = crypto.randomBytes(20).toString('hex');
      linkTokens.set(hashed, { userId: rows[0].id, type: body.type });
      return json(res, 200, { ...userJson(rows[0]), action_link: `${SITE}/admin/auth/confirm?token_hash=${hashed}&type=${body.type}`,
        properties: { action_link: `${SITE}/admin/auth/confirm?token_hash=${hashed}&type=${body.type}`, hashed_token: hashed, verification_type: body.type, email_otp: '000000', redirect_to: body.options?.redirectTo ?? SITE } });
    }
  }
  return json(res, 404, { msg: `not implemented in local gateway: ${req.method} ${p}` });
}

async function storage(req, res, url) {
  const p = decodeURIComponent(url.pathname.replace('/storage/v1', ''));
  let m;
  if ((m = p.match(/^\/object\/public\/([^/]+)\/(.+)$/)) && req.method === 'GET') {
    if (m[1] !== 'media') return json(res, 400, { message: 'Bucket not public' });
    const f = path.join(STORAGE_DIR, m[1], m[2]);
    if (!f.startsWith(STORAGE_DIR) || !fs.existsSync(f)) return json(res, 404, { message: 'Object not found' });
    const meta = fs.existsSync(f + '.meta') ? JSON.parse(fs.readFileSync(f + '.meta', 'utf8')) : {};
    res.writeHead(200, { 'content-type': meta.contentType ?? 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable' });
    return fs.createReadStream(f).pipe(res);
  }
  if ((m = p.match(/^\/object\/sign\/([^/]+)\/(.+)$/)) && req.method === 'POST') {
    const token = await sign({ bucket: m[1], key: m[2] }, '10m');
    return json(res, 200, { signedURL: `/object/sign/${m[1]}/${m[2]}?token=${token}` });
  }
  if ((m = p.match(/^\/object\/sign\/([^/]+)\/(.+)$/)) && req.method === 'GET') {
    const c = await verify(url.searchParams.get('token') ?? '');
    if (!c || c.bucket !== m[1] || c.key !== m[2]) return json(res, 400, { message: 'invalid signature' });
    const f = path.join(STORAGE_DIR, m[1], m[2]);
    if (!fs.existsSync(f)) return json(res, 404, { message: 'Object not found' });
    const meta = fs.existsSync(f + '.meta') ? JSON.parse(fs.readFileSync(f + '.meta', 'utf8')) : {};
    res.writeHead(200, { 'content-type': meta.contentType ?? 'application/octet-stream' });
    return fs.createReadStream(f).pipe(res);
  }
  if ((m = p.match(/^\/object\/([^/]+)\/(.+)$/)) && req.method === 'POST') {
    const c = await verify(bearer(req) ?? '');
    if (!c || (c.role !== 'service_role' && c.role !== 'authenticated')) return json(res, 403, { message: 'Unauthorized' });
    if (c.role === 'authenticated') {
      const { rows } = await pool.query("select 1 from public.team_members where user_id=$1 and status='active'", [c.sub]);
      if (!rows[0] || m[1] !== 'media') return json(res, 403, { statusCode: '403', message: 'new row violates row-level security policy' });
    }
    const f = path.join(STORAGE_DIR, m[1], m[2]);
    if (!f.startsWith(STORAGE_DIR)) return json(res, 400, { message: 'bad key' });
    if (fs.existsSync(f) && req.headers['x-upsert'] !== 'true') return json(res, 409, { statusCode: '409', error: 'Duplicate', message: 'The resource already exists' });
    fs.mkdirSync(path.dirname(f), { recursive: true });
    let buf = await readBody(req);
    let contentType = req.headers['content-type'] ?? 'application/octet-stream';
    if (contentType.startsWith('multipart/form-data')) {
      const boundary = contentType.split('boundary=')[1];
      const parts = buf.toString('latin1').split('--' + boundary);
      const filePart = parts.find((x) => x.includes('filename='));
      if (filePart) {
        const [head, ...rest] = filePart.split('\r\n\r\n');
        contentType = (head.match(/Content-Type:\s*(.+)/i)?.[1] ?? contentType).trim();
        buf = Buffer.from(rest.join('\r\n\r\n').replace(/\r\n$/, ''), 'latin1');
      }
    }
    fs.writeFileSync(f, buf);
    fs.writeFileSync(f + '.meta', JSON.stringify({ contentType }));
    return json(res, 200, { Key: `${m[1]}/${m[2]}`, Id: crypto.randomUUID() });
  }
  if ((m = p.match(/^\/object\/([^/]+)$/)) && req.method === 'DELETE') {
    const body = JSON.parse((await readBody(req)).toString() || '{}');
    for (const k of body.prefixes ?? []) { const f = path.join(STORAGE_DIR, m[1], k); if (fs.existsSync(f)) fs.rmSync(f); }
    return json(res, 200, []);
  }
  return json(res, 404, { message: `not implemented in local gateway: ${req.method} ${p}` });
}

async function rest(req, res, url) {
  const target = POSTGREST + url.pathname.replace('/rest/v1', '') + url.search;
  const headers = { ...req.headers };
  delete headers.host;
  if (!headers.authorization && headers.apikey) headers.authorization = `Bearer ${headers.apikey}`;
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await readBody(req);
  const r = await fetch(target, { method: req.method, headers, body });
  const out = {};
  r.headers.forEach((v, k) => { if (!['content-encoding', 'transfer-encoding', 'connection'].includes(k)) out[k] = v; });
  res.writeHead(r.status, out);
  res.end(Buffer.from(await r.arrayBuffer()));
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }); return res.end(); }
    if (url.pathname.startsWith('/rest/v1')) return await rest(req, res, url);
    if (url.pathname.startsWith('/auth/v1')) return await auth(req, res, url);
    if (url.pathname.startsWith('/storage/v1')) return await storage(req, res, url);
    json(res, 404, { msg: 'not found' });
  } catch (e) {
    console.error(e);
    json(res, 500, { msg: String(e?.message ?? e) });
  }
}).listen(PORT, () => console.log(`local supabase gateway on http://127.0.0.1:${PORT}`));
