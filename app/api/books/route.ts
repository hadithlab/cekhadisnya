import { sql } from '@/lib/db';
import { ocrProvider } from '@/lib/ocr';
import { ensureSchema } from '@/lib/migrate';

export const dynamic = 'force-dynamic';

// Daftar kitab jarang berubah: disimpan 5 menit di server dan di CDN Vercel, jadi halaman awal tidak menunggu
// basis data menghitung ulang ±97 ribu hadis di setiap kunjungan.
let cache: { at: number; body: string } | null = null;
const TTL = 5 * 60_000;

export async function GET() {
  if (!cache || Date.now() - cache.at > TTL) {
    await ensureSchema();
    const counts = await sql<{ book: string; total: number }[]>`
      select book, count(*)::int as total from hadiths where not hidden group by book`;
    const m = new Map(counts.map((c) => [c.book, c.total]));
    const books = (await sql<{ code: string; name: string; short: string; name_ar: string; translation_enabled: boolean }[]>`
      select code, name_id as name, short_name as short, name_ar, translation_enabled from books order by sort_order, code`)
      .map((b) => ({ ...b, total: m.get(b.code) || 0 }));
    cache = { at: Date.now(), body: JSON.stringify({ books, ocr: !!ocrProvider() }) };
  }
  return new Response(cache.body, {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=86400',
    },
  });
}
