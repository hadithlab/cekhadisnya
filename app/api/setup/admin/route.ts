import { sql } from '@/lib/db';
import { checkSetupCode, hasUsers } from '@/lib/setup';
import { hashPassword, makeSessionToken, COOKIE, cookieOptions } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { json, fail, clientIp, sameOrigin } from '@/lib/http';

/** Membuat akun admin pertama. Hanya berlaku selama belum ada satu pun akun. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Permintaan ditolak.', 403);
  if (!(await rateLimit('setup:' + clientIp(req), 10, 900))) return fail('Terlalu banyak percobaan. Tunggu 15 menit.', 429);
  const b = await req.json().catch(() => ({}));
  if (!checkSetupCode(b.code)) return fail('Kode setup salah.', 401);
  if (await hasUsers()) return fail('Akun admin sudah ada. Silakan masuk di /admin/masuk.', 409);
  const email = String(b.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Email tidak valid.');
  if (!String(b.name || '').trim()) return fail('Nama wajib diisi.');
  if (String(b.password || '').length < 10) return fail('Sandi minimal 10 karakter.');
  const [u] = await sql<{ id: number }[]>`
    insert into users (email, name, role, password_hash) values (${email}, ${String(b.name).trim()}, 'admin', ${hashPassword(String(b.password))})
    returning id`;
  const res = json({ ok: true });
  res.cookies.set(COOKIE, await makeSessionToken(u.id), cookieOptions);
  return res;
}
