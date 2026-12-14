import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';

export const dynamic = 'force-dynamic';

/** Unduh semua hadis yang sudah disunting/diverifikasi (CSV) — untuk arsip atau diusulkan kembali ke hadith-api. */
export async function GET(req: Request) {
  const u = await guard(req); if (u instanceof Response) return u;
  const book = new URL(req.url).searchParams.get('book');
  const rows = await sql`
    select h.book, h.hadith_no::text as hadith_no, h.arabic_no, h.section_no, h.in_section_no, h.status, h.hidden, h.id_checked, h.id_machine,
      h.text_ar, h.text_id, h.grades::text as grades, h.notes, h.updated_at, us.name as updated_by
    from hadiths h left join users us on us.id = h.updated_by
    where h.status <> 'imported' ${book ? sql`and h.book = ${book}` : sql``}
    order by h.book, h.hadith_no`;
  const cols = ['book', 'hadith_no', 'arabic_no', 'section_no', 'in_section_no', 'status', 'hidden', 'id_checked', 'id_machine', 'text_ar', 'text_id', 'grades', 'notes', 'updated_at', 'updated_by'];
  const esc = (v: unknown) => { const s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => esc((r as Record<string, unknown>)[c])).join(','))].join('\n');
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="cekhadisnya-suntingan${book ? '-' + book : ''}.csv"` } });
}
