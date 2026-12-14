import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { json, fail } from '@/lib/http';

export async function PUT(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  const { code } = await ctx.params;
  const b = await req.json().catch(() => ({}));
  const set: Record<string, unknown> = {};
  for (const k of ['name_id', 'short_name', 'name_ar'] as const) if (b[k] !== undefined) {
    const v = String(b[k]).trim(); if (!v && k !== 'name_ar') return fail('Nama kitab tidak boleh kosong.'); set[k] = v;
  }
  if (b.sort_order !== undefined) set.sort_order = Number(b.sort_order) || 100;
  if (b.translation_enabled !== undefined) set.translation_enabled = !!b.translation_enabled;
  if (b.is_sahih !== undefined) set.is_sahih = !!b.is_sahih;
  if (!Object.keys(set).length) return fail('Tidak ada perubahan.');
  const r = await sql`update books set ${sql(set as never)} where code = ${code} returning code`;
  if (!r.length) return fail('Kitab tidak ditemukan.', 404);
  return json({ ok: true });
}
