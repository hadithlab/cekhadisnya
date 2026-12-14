import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { json, fail } from '@/lib/http';
import { normalizeIndo } from '@/lib/text/indo.mjs';
import { makeBatches, translateBatch } from '@/lib/translate.mjs';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Jumlah hadis per kitab: total, belum berterjemahan, terjemahan mesin yang belum diperiksa. */
export async function GET(req: Request) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  const rows = await sql<{ code: string; name_id: string; total: number; missing: number; machine: number }[]>`
    select b.code, b.name_id,
      count(h.id)::int as total,
      count(h.id) filter (where h.text_id is null and not h.hidden)::int as missing,
      count(h.id) filter (where h.id_machine and not h.id_checked)::int as machine
    from books b left join hadiths h on h.book = b.code
    group by b.code, b.name_id, b.sort_order order by b.sort_order, b.code`;
  return json({ books: rows, ready: !!process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL || 'gemini-3.6-flash' });
}

/**
 * Terjemahkan satu kelompok hadis berikutnya (±6.000 huruf) yang belum berterjemahan di kitab ini.
 * Dipanggil berulang oleh dashboard; tiap panggilan selesai jauh di bawah batas waktu fungsi.
 */
export async function POST(req: Request) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  if (!process.env.GEMINI_API_KEY) return fail('GEMINI_API_KEY belum diisi di pengaturan server (Environment Variables).', 400);
  const { book, skip, slot, slots } = await req.json().catch(() => ({}));
  // tiap pekerja di dashboard mendapat bagian nomor sendiri (sisa bagi), agar tidak menerjemahkan hadis yang sama
  const n = Number.isInteger(slots) && slots > 0 && slots <= 8 ? slots : 1;
  const k = Number.isInteger(slot) && slot >= 0 && slot < n ? slot : 0;
  if (typeof book !== 'string') return fail('Kitab tidak dikenal.');
  // «skip»: nomor yang barusan gagal diterjemahkan, agar tidak diambil lagi dalam putaran yang sama
  const skipNos: string[] = Array.isArray(skip) ? skip.map(String).slice(0, 500) : [];
  const cand = await sql<{ id: string; no: string; ar: string }[]>`
    select id::text, hadith_no::text as no, text_ar as ar from hadiths
    where book = ${book} and text_id is null and not hidden and not (hadith_no::text = any(${skipNos}))
      and mod(floor(hadith_no)::bigint, ${n}) = ${k}
    order by hadith_no limit 40`;
  if (!cand.length) return json({ ok: true, done: 0, remaining: 0 });
  const [batch] = makeBatches(cand.map((c) => ({ ...c, no: Number(c.no) })));
  let map: Map<number, string>;
  try {
    map = await translateBatch(batch, { key: process.env.GEMINI_API_KEY!, model: process.env.GEMINI_MODEL || 'gemini-3.6-flash', base: process.env.GEMINI_BASE_URL || undefined, retries: 2 });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
  let done = 0;
  const failed: number[] = [];
  for (const h of batch) {
    const t = map.get(h.no);
    if (!t) { failed.push(h.no); continue; }
    const r = await sql`update hadiths set text_id = ${t}, text_id_norm = ${normalizeIndo(t)}, id_machine = true, updated_at = now()
              where id = ${h.id} and text_id is null`;
    done += r.count;
  }
  const [{ remaining }] = await sql<{ remaining: number }[]>`
    select count(*)::int as remaining from hadiths where book = ${book} and text_id is null and not hidden`;
  return json({ ok: true, done, failed, remaining });
}
