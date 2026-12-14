import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { json, fail } from '@/lib/http';

export const dynamic = 'force-dynamic';

/**
 * Isi satu kitab dari basis data dalam format berkas data/hadith/<kitab>.json.gz, per halaman (?dari=&jumlah=).
 * Dashboard menyusun dan memampatkan berkasnya di peramban, lalu admin mengunggahnya ke GitHub.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  const { code } = await params;
  const url = new URL(req.url);
  const from = Math.max(0, Number(url.searchParams.get('dari')) || 0);
  const size = Math.min(3000, Math.max(100, Number(url.searchParams.get('jumlah')) || 2000));
  const [book] = await sql`select code, name_id, source from books where code = ${code}`;
  if (!book) return fail('Kitab tidak dikenal.', 404);
  const rows = await sql<{ no: string; arno: string | null; sec: number | null; insec: number | null; ar: string; id: string | null; grades: unknown; machine: boolean }[]>`
    select hadith_no::text as no, arabic_no as arno, section_no as sec, in_section_no as insec, text_ar as ar, text_id as id, grades, id_machine as machine
    from hadiths where book = ${code} and not hidden order by hadith_no offset ${from} limit ${size}`;
  const [{ total }] = await sql<{ total: number }[]>`select count(*)::int as total from hadiths where book = ${code} and not hidden`;
  let sections: Record<string, string> = {};
  if (from === 0) {
    const s = await sql<{ section_no: number; name_en: string }[]>`select section_no, name_en from sections where book = ${code} order by section_no`;
    sections = Object.fromEntries(s.map((x) => [x.section_no, x.name_en]));
  }
  return json({
    total, sections,
    hadiths: rows.map((r) => [Number(r.no), r.arno == null ? null : Number(r.arno), r.sec, r.insec, r.ar, r.id, r.grades || []]),
    machine: rows.filter((r) => r.machine && r.id).map((r) => Number(r.no)),
  });
}
