// Prints local anon/service JWTs for .env.local (LOCAL ONLY).
import { SignJWT } from 'jose';
const SECRET = new TextEncoder().encode(process.env.LOCAL_JWT_SECRET ?? 'local-dev-jwt-secret-at-least-32-characters-long');
const mk = (role) => new SignJWT({ role, iss: 'supabase-local' }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setIssuedAt().setExpirationTime('10y').sign(SECRET);
console.log(`NEXT_PUBLIC_SUPABASE_ANON_KEY=${await mk('anon')}`);
console.log(`SUPABASE_SERVICE_ROLE_KEY=${await mk('service_role')}`);
