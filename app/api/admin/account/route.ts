import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { json, fail } from '@/lib/http';

export async function PUT(req: Request) {
  const u = await guard(req); if (u instanceof Response) return u;
  const { currentPassword, newPassword } = await req.json().catch(() => ({}));
  const [row] = await sql`select password_hash from users where id = ${u.id}`;
  if (!verifyPassword(String(currentPassword || ''), row.password_hash)) return fail('Sandi lama salah.', 400);
  if (String(newPassword || '').length < 10) return fail('Sandi baru minimal 10 karakter.');
  await sql`update users set password_hash = ${hashPassword(String(newPassword))} where id = ${u.id}`;
  return json({ ok: true });
}
