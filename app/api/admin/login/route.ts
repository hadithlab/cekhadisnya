import { sql } from '@/lib/db';
import { verifyPassword, makeSessionToken, COOKIE, cookieOptions } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { json, fail, clientIp, sameOrigin } from '@/lib/http';

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Permintaan ditolak.', 403);
  if (!(await rateLimit('login:' + clientIp(req), 10, 900))) return fail('Terlalu banyak percobaan masuk. Tunggu 15 menit.', 429);
  const { email, password } = await req.json().catch(() => ({}));
  const [u] = await sql<{ id: number; password_hash: string; active: boolean }[]>`
    select id, password_hash, active from users where email = ${String(email || '').toLowerCase().trim()}`;
  if (!u || !u.active || !verifyPassword(String(password || ''), u.password_hash)) return fail('Email atau sandi salah.', 401);
  await sql`update users set last_login = now() where id = ${u.id}`;
  const res = json({ ok: true });
  res.cookies.set(COOKIE, await makeSessionToken(u.id), cookieOptions);
  return res;
}
