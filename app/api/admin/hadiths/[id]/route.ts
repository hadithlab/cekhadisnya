import { sql } from '@/lib/db';
import { guard, cleanInput, snapshot, type HadithInput } from '@/lib/admin';
import { json, fail } from '@/lib/http';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };

async function load(id: string) {
  if (!/^\d+$/.test(id)) return null;
  const [h] = await sql`
    select h.*, h.id::text as id, h.hadith_no::text as hadith_no, b.name_id as book_name, b.short_name, b.translation_enabled,
      u.name as updated_by_name
    from hadiths h join books b on b.code = h.book left join users u on u.id = h.updated_by where h.id = ${id}`;
  return h || null;
}

export async function GET(req: Request, ctx: Ctx) {
  const u = await guard(req); if (u instanceof Response) return u;
  const { id } = await ctx.params;
  const h = await load(id);
  if (!h) return fail('Hadis tidak ditemukan.', 404);
  delete h.tsv; delete h.tsv_ar; delete h.text_norm; delete h.text_key; delete h.text_id_norm;
  const sections = await sql`select section_no, coalesce(name_id, name_en) as name from sections where book = ${h.book} order by section_no`;
  const revisions = await sql`
    select r.id::text as id, r.action, r.before, r.after, r.created_at, u.name as user_name
    from hadith_revisions r left join users u on u.id = r.user_id where r.hadith_id = ${id} order by r.created_at desc limit 50`;
  return json({ hadith: h, sections, revisions });
}

export async function PUT(req: Request, ctx: Ctx) {
  const u = await guard(req); if (u instanceof Response) return u;
  const { id } = await ctx.params;
  const before = await load(id);
  if (!before) return fail('Hadis tidak ditemukan.', 404);
  const body = (await req.json().catch(() => ({}))) as HadithInput & { expected_updated_at?: string };
  // cegah dua editor saling menimpa tanpa sadar
  if (body.expected_updated_at && new Date(body.expected_updated_at).getTime() !== new Date(before.updated_at).getTime())
    return fail('Hadis ini baru saja diubah oleh orang lain. Muat ulang halaman untuk melihat versi terbaru.', 409);
  const data = cleanInput(body, true);
  if (typeof data === 'string') return fail(data);
  const prev = snapshot(before), changedBefore: Record<string, unknown> = {}, changedAfter: Record<string, unknown> = {};
  const diff = () => {
    for (const k of Object.keys(changedAfter)) { delete changedAfter[k]; delete changedBefore[k]; }
    for (const [k, v] of Object.entries(snapshot(data))) {
      if (JSON.stringify(prev[k] ?? null) !== JSON.stringify(v ?? null)) { changedBefore[k] = prev[k] ?? null; changedAfter[k] = v; }
    }
  };
  diff();
  // perubahan isi otomatis menandai status "Disunting" bila statusnya masih "Impor"
  const contentKeys = ['hadith_no', 'arabic_no', 'section_no', 'in_section_no', 'text_ar', 'text_id', 'grades', 'id_checked'];
  if (before.status === 'imported' && (data.status === undefined || data.status === 'imported') && contentKeys.some((k) => k in changedAfter)) {
    data.status = 'edited'; diff();
  }
  if (!Object.keys(changedAfter).length) return json({ ok: true, unchanged: true, updated_at: before.updated_at });
  // terjemahan yang disunting editor tidak lagi dianggap terjemahan mesin
  const machineOff = 'text_id' in changedAfter ? { id_machine: false } : {};
  try {
    const [row] = await sql`update hadiths set ${sql({ ...data, ...machineOff, updated_by: u.id } as never)}, updated_at = now() where id = ${id} returning updated_at`;
    const action = 'hidden' in changedAfter && Object.keys(changedAfter).length === 1 ? (changedAfter.hidden ? 'hide' : 'restore') : 'edit';
    await sql`insert into hadith_revisions (hadith_id, user_id, action, before, after)
      values (${id}, ${u.id}, ${action}, ${sql.json(changedBefore as never)}, ${sql.json(changedAfter as never)})`;
    return json({ ok: true, updated_at: row.updated_at });
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return fail('Nomor hadis itu sudah dipakai hadis lain di kitab ini.', 409);
    throw e;
  }
}
