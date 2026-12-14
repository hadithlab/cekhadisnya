import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { json } from '@/lib/http';

export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const u = await guard(req); if (u instanceof Response) return u;
  const page = Math.max(1, Number(new URL(req.url).searchParams.get('page') || 1));
  const rows = await sql`
    select r.id, r.action, r.created_at, r.before, r.after, r.hadith_id::text as hadith_id, u.name as user_name,
      h.book, h.hadith_no::text as hadith_no, b.short_name
    from hadith_revisions r join hadiths h on h.id = r.hadith_id join books b on b.code = h.book
    left join users u on u.id = r.user_id
    order by r.created_at desc limit 50 offset ${(page - 1) * 50}`;
  return json({ items: rows });
}
