import { sql } from '@/lib/db';
import { ocrProvider } from '@/lib/ocr';
import { json } from '@/lib/http';
import { ensureSchema } from '@/lib/migrate';

export const dynamic = 'force-dynamic';

export async function GET() {
  await ensureSchema();
  const books = await sql`
    select b.code, b.name_id as name, b.short_name as short, b.name_ar, b.translation_enabled,
           count(h.id) filter (where not h.hidden)::int as total
    from books b left join hadiths h on h.book = b.code
    group by b.code order by b.sort_order, b.code`;
  return json({ books, ocr: !!ocrProvider() });
}
