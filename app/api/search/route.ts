import { searchHadith } from '@/lib/search';
import { rateLimit } from '@/lib/ratelimit';
import { json, fail, clientIp } from '@/lib/http';
import { ensureSchema } from '@/lib/migrate';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  await ensureSchema();
  let body: { text?: string; strip?: boolean; books?: string[] };
  try { body = await req.json(); } catch { return fail('Format permintaan tidak valid.'); }
  const text = String(body.text || '').trim();
  if (!text) return fail('Teks masih kosong.');
  if (text.length > 2000) return fail('Teks terlalu panjang (maksimal 2.000 karakter).');
  if (!(await rateLimit('search:' + clientIp(req), Number(process.env.RATE_SEARCH_PER_HOUR || 120), 3600)))
    return fail('Terlalu banyak pencarian. Coba lagi nanti.', 429);
  const books = Array.isArray(body.books) ? body.books.filter((b) => typeof b === 'string').slice(0, 20) : undefined;
  return json(await searchHadith(text, { strip: body.strip !== false, books }));
}
