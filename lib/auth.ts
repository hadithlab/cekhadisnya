import { scryptSync, randomBytes, timingSafeEqual, createHmac } from 'node:crypto';
import { cookies } from 'next/headers';
import { sql } from './db';

export const COOKIE = 'ih_session';
const MAX_AGE = 60 * 60 * 12; // 12 jam

export interface User { id: number; email: string; name: string; role: 'admin' | 'editor' }

export function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(pw: string, stored: string) {
  const [alg, saltHex, hashHex] = stored.split('$');
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false;
  const hash = scryptSync(pw, Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 });
  const want = Buffer.from(hashHex, 'hex');
  return want.length === hash.length && timingSafeEqual(want, hash);
}

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET belum diisi (minimal 32 karakter).');
  return s;
}
const sign = (data: string) => createHmac('sha256', secret()).update(data).digest('base64url');

export function makeSessionToken(userId: number) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Math.floor(Date.now() / 1000) + MAX_AGE })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function readToken(token?: string) {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const good = sign(payload);
  if (good.length !== sig.length || !timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() / 1000 ? (data.uid as number) : null;
  } catch { return null; }
}

export const cookieOptions = {
  httpOnly: true, sameSite: 'lax' as const, path: '/', maxAge: MAX_AGE,
  secure: process.env.NODE_ENV === 'production' && process.env.INSECURE_COOKIE !== 'true',
};

/** Pengguna yang sedang masuk, atau null. Dicek ulang ke basis data agar akun nonaktif langsung tertolak. */
export async function currentUser(): Promise<User | null> {
  const store = await cookies();
  const uid = readToken(store.get(COOKIE)?.value);
  if (!uid) return null;
  const [u] = await sql<User[]>`select id, email, name, role from users where id = ${uid} and active`;
  return u || null;
}
