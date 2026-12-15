import { sql, hasDbUrl } from '@/lib/db';
import { hasUsers } from '@/lib/setup';
import { ocrProvider } from '@/lib/ocr';
import { json } from '@/lib/http';
import { ensureSchema } from '@/lib/migrate';

export const dynamic = 'force-dynamic';

export async function GET() {
  await ensureSchema();
  if (!hasDbUrl()) return json({ db: 'missing' });
  let schema = false;
  try { await sql`select 1`; } catch (e) { return json({ db: 'error', message: (e as Error).message.slice(0, 200) }); }
  try { await sql`select 1 from hadiths limit 1`; await sql`select 1 from app_settings limit 1`; schema = true; } catch { /* belum ada tabel */ }
  const users = schema ? await hasUsers() : false;
  let books: { code: string; total: number }[] = [];
  if (schema) books = await sql`select h.book as code, count(*)::int as total from hadiths h group by h.book`;
  return json({ db: 'ok', schema, users, books, ocr: !!ocrProvider() });
}
