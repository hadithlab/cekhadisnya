import { timingSafeEqual } from 'node:crypto';
import { sql } from './db';
import { dbPassword } from './dburl.mjs';

/** Sudah ada akun dashboard? (false juga bila tabel belum dibuat) */
export async function hasUsers() {
  try { const [r] = await sql<{ n: number }[]>`select count(*)::int as n from users`; return r.n > 0; }
  catch { return false; }
}

/**
 * Kode setup = sandi basis data (bagian sandi di DATABASE_URL/POSTGRES_URL).
 * Bisa diganti dengan variabel SETUP_KEY bila ingin kode lain.
 */
export function checkSetupCode(code: unknown) {
  const want = process.env.SETUP_KEY || dbPassword();
  const got = String(code || '');
  if (!want || !got) return false;
  const a = Buffer.from(want), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}
