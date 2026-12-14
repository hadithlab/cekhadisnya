import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { json, fail } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const u = await guard(req); if (u instanceof Response) return u;
  const books = await sql`
    select b.*, (select count(*)::int from hadiths h where h.book = b.code) as total,
      (select count(*)::int from sections s where s.book = b.code) as sections,
      (select count(*)::int from sections s where s.book = b.code and s.name_id is not null) as sections_named
    from books b order by sort_order, code`;
  return json({ books });
}

export async function POST(req: Request) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  const b = await req.json().catch(() => ({}));
  const code = String(b.code || '').trim().toLowerCase();
  if (!/^[a-z][a-z0-9_-]{1,39}$/.test(code)) return fail('Kode kitab: huruf kecil/angka, 2–40 karakter, diawali huruf (mis. ahmad).');
  if (!String(b.name_id || '').trim() || !String(b.short_name || '').trim()) return fail('Nama kitab dan nama singkat wajib diisi.');
  try {
    await sql`insert into books (code, name_id, short_name, name_ar, sort_order, translation_enabled, source, is_sahih)
      values (${code}, ${String(b.name_id).trim()}, ${String(b.short_name).trim()}, ${String(b.name_ar || '').trim()},
              ${Number(b.sort_order) || 100}, ${b.translation_enabled !== false}, 'manual', ${!!b.is_sahih})`;
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return fail('Kode kitab itu sudah dipakai.', 409);
    throw e;
  }
  return json({ ok: true, code }, 201);
}
