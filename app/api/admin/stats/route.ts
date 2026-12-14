import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const u = await guard(req); if (u instanceof Response) return u;
  const books = await sql`
    select b.code, b.name_id, b.translation_enabled, b.source,
      count(h.id)::int as total,
      count(h.id) filter (where h.status = 'edited')::int as edited,
      count(h.id) filter (where h.status = 'verified')::int as verified,
      count(h.id) filter (where h.hidden)::int as hidden,
      count(h.id) filter (where h.text_id is null)::int as no_translation,
      count(h.id) filter (where h.id_checked)::int as id_checked
    from books b left join hadiths h on h.book = b.code
    group by b.code order by b.sort_order, b.code`;
  const recent = await sql`
    select r.id, r.action, r.created_at, r.hadith_id::text as hadith_id, u.name as user_name,
      h.book, h.hadith_no::text as hadith_no, b.short_name
    from hadith_revisions r join hadiths h on h.id = r.hadith_id join books b on b.code = h.book
    left join users u on u.id = r.user_id
    order by r.created_at desc limit 15`;
  return json({ books, recent });
}
