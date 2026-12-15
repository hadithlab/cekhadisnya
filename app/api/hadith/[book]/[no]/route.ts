import { sql } from '@/lib/db';
import { HADITH_COLS, HADITH_FROM, toPublic, type HadithRow } from '@/lib/hadith';
import { json, fail } from '@/lib/http';
import { ensureSchema } from '@/lib/migrate';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, ctx: { params: Promise<{ book: string; no: string }> }) {
  await ensureSchema();
  const { book, no } = await ctx.params;
  if (!/^[a-z0-9_-]{1,40}$/.test(book) || !/^\d+(\.\d+)?$/.test(no)) return fail('Alamat hadis tidak valid.', 404);
  // ?nomor=tampil → cari berdasarkan nomor yang ditampilkan (nomor Arab, mis. Muslim 1907), lalu nomor dataset
  const byDisplay = new URL(req.url).searchParams.get('nomor') === 'tampil';
  let rows = [] as HadithRow[];
  if (byDisplay) {
    rows = (await sql.unsafe(
      `select ${HADITH_COLS} from ${HADITH_FROM} where h.book = $1 and (h.arabic_no = $2 or h.arabic_no like $2 || '.%') and not h.hidden
       order by h.hadith_no limit 1`, [book, no],
    )) as unknown as HadithRow[];
  }
  if (!rows.length) rows = (await sql.unsafe(
    `select ${HADITH_COLS} from ${HADITH_FROM} where h.book = $1 and h.hadith_no = $2::numeric and not h.hidden`, [book, no],
  )) as unknown as HadithRow[];
  if (!rows.length) return fail('Hadis tidak ditemukan.', 404);
  const [nav] = await sql`
    select (select hadith_no::text from hadiths where book = ${book} and hadith_no < ${rows[0].hadith_no}::numeric and not hidden order by hadith_no desc limit 1) as prev,
           (select hadith_no::text from hadiths where book = ${book} and hadith_no > ${rows[0].hadith_no}::numeric and not hidden order by hadith_no asc limit 1) as next`;
  return json({ hadith: toPublic(rows[0]), prev: nav.prev, next: nav.next });
}
