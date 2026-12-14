import { sql } from '@/lib/db';
import { guard, cleanInput, snapshot, type HadithInput } from '@/lib/admin';
import { normalizeArabic } from '@/lib/text/arabic.mjs';
import { json, fail } from '@/lib/http';

export const dynamic = 'force-dynamic';
const PAGE = 25;

export async function GET(req: Request) {
  const u = await guard(req); if (u instanceof Response) return u;
  const p = new URL(req.url).searchParams;
  const conds: string[] = []; const args: unknown[] = [];
  const add = (c: string, v?: unknown) => { if (v !== undefined) { args.push(v); conds.push(c.replace('$?', '$' + args.length)); } else conds.push(c); };
  const book = p.get('book'); if (book) add('h.book = $?', book);
  const status = p.get('status'); if (status && ['imported', 'edited', 'verified'].includes(status)) add('h.status = $?', status);
  const tr = p.get('terjemahan');
  if (tr === 'kosong') add('h.text_id is null');
  if (tr === 'ada') add('h.text_id is not null');
  if (tr === 'belum-diperiksa') add('h.text_id is not null and not h.id_checked and not b.translation_enabled');
  if (tr === 'mesin') add('h.text_id is not null and h.id_machine and not h.id_checked');
  const hidden = p.get('tersembunyi');
  if (hidden === '1') add('h.hidden'); else if (hidden !== 'semua') add('not h.hidden');
  const q = (p.get('q') || '').trim();
  if (q) {
    args.push(/[\u0600-\u06FF]/.test(q) ? normalizeArabic(q) : q);
    const i = args.length;
    if (/^\d+(\.\d+)?$/.test(q)) conds.push(`(h.hadith_no::text = $${i} or h.arabic_no = $${i} or h.arabic_no like $${i} || '.%')`);
    else if (/[\u0600-\u06FF]/.test(q)) conds.push(`h.text_norm like '%' || $${i} || '%'`);
    else conds.push(`(h.text_id ilike '%' || $${i} || '%' or h.notes ilike '%' || $${i} || '%')`);
  }
  const where = conds.length ? 'where ' + conds.join(' and ') : '';
  const page = Math.max(1, Number(p.get('page') || 1));
  const sort = p.get('urut') === 'terbaru' ? 'h.updated_at desc' : 'b.sort_order, h.book, h.hadith_no';
  const [{ total }] = (await sql.unsafe(`select count(*)::int as total from hadiths h join books b on b.code = h.book ${where}`, args as never[])) as unknown as { total: number }[];
  const items = await sql.unsafe(
    `select h.id::text as id, h.book, b.short_name, h.hadith_no::text as hadith_no, h.arabic_no, h.section_no,
       left(h.text_ar, 220) as text_ar, left(h.text_id, 200) as text_id, h.status, h.hidden, h.id_checked, h.id_machine,
       jsonb_array_length(h.grades) as grades_count, h.updated_at, b.translation_enabled
     from hadiths h join books b on b.code = h.book ${where}
     order by ${sort} limit ${PAGE} offset ${(page - 1) * PAGE}`, args as never[]);
  return json({ items, total, page, pages: Math.max(1, Math.ceil(total / PAGE)) });
}

export async function POST(req: Request) {
  const u = await guard(req); if (u instanceof Response) return u;
  const body = (await req.json().catch(() => ({}))) as HadithInput & { book?: string };
  const [book] = await sql`select code from books where code = ${String(body.book || '')}`;
  if (!book) return fail('Pilih kitab yang valid.');
  const data = cleanInput(body, false);
  if (typeof data === 'string') return fail(data);
  data.status = data.status && data.status !== 'imported' ? data.status : 'edited';
  try {
    const [row] = await sql`insert into hadiths ${sql({ ...data, book: book.code, updated_by: u.id } as never)} returning *`;
    await sql`insert into hadith_revisions (hadith_id, user_id, action, before, after) values (${row.id}, ${u.id}, 'create', null, ${sql.json(snapshot(row) as never)})`;
    return json({ id: String(row.id) }, 201);
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return fail('Nomor hadis itu sudah ada di kitab ini.', 409);
    throw e;
  }
}
