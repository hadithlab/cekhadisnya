import { sql } from '@/lib/db';
import { SCHEMA_SQL } from '@/lib/schema-sql.mjs';
import { checkSetupCode, hasUsers } from '@/lib/setup';
import { currentUser, sessionSecret } from '@/lib/auth';
import { rateLimit } from '@/lib/ratelimit';
import { json, fail, clientIp, sameOrigin } from '@/lib/http';

export const maxDuration = 60;

/** Membuat/memperbarui tabel. Boleh selama belum ada akun (dengan kode setup), atau oleh admin yang sedang masuk. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Permintaan ditolak.', 403);
  const { code } = await req.json().catch(() => ({}));
  const users = await hasUsers();
  if (users) {
    const u = await currentUser().catch(() => null);
    if (!u || u.role !== 'admin') return fail('Setup sudah selesai. Masuk sebagai admin untuk memperbarui tabel.', 403);
  } else {
    if (!checkSetupCode(code)) {
      try { if (!(await rateLimit('setup:' + clientIp(req), 10, 900))) return fail('Terlalu banyak percobaan. Tunggu 15 menit.', 429); } catch { /* tabel belum ada */ }
      return fail('Kode setup salah. Isi dengan sandi basis data Supabase Anda.', 401);
    }
  }
  await sql.unsafe(SCHEMA_SQL);
  await sessionSecret();
  return json({ ok: true });
}
