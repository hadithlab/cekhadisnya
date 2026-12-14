import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { hashPassword } from '@/lib/auth';
import { json, fail } from '@/lib/http';

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  const { id } = await ctx.params;
  const b = await req.json().catch(() => ({}));
  const set: Record<string, unknown> = {};
  if (b.name !== undefined) { if (!String(b.name).trim()) return fail('Nama wajib diisi.'); set.name = String(b.name).trim(); }
  if (b.role !== undefined) set.role = b.role === 'admin' ? 'admin' : 'editor';
  if (b.active !== undefined) set.active = !!b.active;
  if (b.password) { if (String(b.password).length < 10) return fail('Sandi minimal 10 karakter.'); set.password_hash = hashPassword(String(b.password)); }
  if (Number(id) === u.id && (set.active === false || set.role === 'editor')) return fail('Anda tidak bisa menonaktifkan atau menurunkan peran akun sendiri.');
  if (!Object.keys(set).length) return fail('Tidak ada perubahan.');
  const r = await sql`update users set ${sql(set as never)} where id = ${id} returning id`;
  if (!r.length) return fail('Pengguna tidak ditemukan.', 404);
  return json({ ok: true });
}
