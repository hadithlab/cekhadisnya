import { sql } from '@/lib/db';
import { guard } from '@/lib/admin';
import { BOOKS, importBook } from '@/lib/seed.mjs';
import { json, fail } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const maxDuration = 60; // impor dipecah per 1.000 hadis, jadi tiap permintaan jauh di bawah batas ini

/** Daftar kitab di dataset hadith-api beserta jumlah yang sudah ada di basis data. */
export async function GET(req: Request) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  const counts = await sql<{ book: string; n: number; edited: number }[]>`
    select book, count(*)::int as n, count(*) filter (where status <> 'imported')::int as edited from hadiths group by book`;
  const m = Object.fromEntries(counts.map((c) => [c.book, c]));
  return json({ books: BOOKS.map((b) => ({ code: b.code, name: b.name_id, count: m[b.code]?.n || 0, edited: m[b.code]?.edited || 0 })) });
}

/** Impor (atau perbarui) satu kitab. Hadis yang sudah disunting tidak ditimpa. */
export async function POST(req: Request) {
  const u = await guard(req, { admin: true }); if (u instanceof Response) return u;
  const { book, part } = await req.json().catch(() => ({}));
  if (!BOOKS.some((b) => b.code === book)) return fail('Kitab tidak dikenal.');
  const p = Number.isInteger(part) && part >= 0 ? part : 0;
  try {
    const r = await importBook(sql, book, undefined, { part: p });
    if (r.part === r.parts - 1) await sql`analyze hadiths`;
    return json({ ok: true, ...r });
  } catch (e) {
    console.error('import', book, p, e);
    const m = (e as Error).message || '';
    const hint = /fetch failed|ENOTFOUND|ECONNRESET|404/.test(m) ? ' (berkas data bawaan tidak ditemukan dan unduhan dari hadith-api gagal; pastikan folder data/hadith ikut terunggah ke GitHub)'
      : /timeout|canceling statement/i.test(m) ? ' (basis data terlalu lama menjawab; coba lagi)'
      : /relation .* does not exist/.test(m) ? ' (tabel belum dibuat; jalankan langkah 1 di /setup)' : '';
    return fail('Gagal mengimpor: ' + m.slice(0, 200) + hint, 502);
  }
}
