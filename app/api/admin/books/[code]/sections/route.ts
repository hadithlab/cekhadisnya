import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { json, fail } from '@/lib/http';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ code: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const u = await guard(req); if (u instanceof Response) return u;
  const { code } = await ctx.params;
  const sections = await sql`
    select s.section_no, s.name_en, s.name_id, (select count(*)::int from hadiths h where h.book = s.book and h.section_no = s.section_no) as total
    from sections s where s.book = ${code} order by s.section_no`;
  return json({ sections });
}

/** Simpan banyak nama bab sekaligus: [{section_no, name_id, name_en?}]. Baris baru otomatis ditambahkan. */
export async function PUT(req: Request, ctx: Ctx) {
  const u = await guard(req); if (u instanceof Response) return u;
  const { code } = await ctx.params;
  const { sections } = await req.json().catch(() => ({}));
  if (!Array.isArray(sections)) return fail('Format tidak valid.');
  const rows = sections
    .filter((s) => Number.isInteger(Number(s.section_no)))
    .map((s) => ({ book: code, section_no: Number(s.section_no), name_en: String(s.name_en ?? '').trim(), name_id: String(s.name_id ?? '').trim() || null }));
  if (!rows.length) return json({ ok: true, saved: 0 });
  await sql`insert into sections ${sql(rows)} on conflict (book, section_no) do update set
    name_id = excluded.name_id, name_en = case when excluded.name_en <> '' then excluded.name_en else sections.name_en end`;
  return json({ ok: true, saved: rows.length });
}
