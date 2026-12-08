// LOCAL ONLY: create (or reset the password of) a login in the local auth shim.
// Usage: node tools/dev-stack/create-user.mjs email password
import pg from 'pg';
const [email, password] = process.argv.slice(2);
if (!email || !password) { console.error('usage: create-user.mjs email password'); process.exit(1); }
const db = new pg.Client({ connectionString: process.env.LOCAL_DATABASE_URL ?? 'postgres://localhost:5432/gws_local' });
await db.connect();
await db.query(`insert into auth.users (email, encrypted_password, email_confirmed_at) values ($1, crypt($2, gen_salt('bf')), now())
  on conflict (email) do update set encrypted_password = excluded.encrypted_password`, [email.toLowerCase(), password]);
await db.end();
console.log(`Local user ready: ${email}`);
