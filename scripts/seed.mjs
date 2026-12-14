// Mengimpor 10 koleksi hadis ke basis data dari berkas bawaan data/hadith/*.json.gz.
// Jalankan: npm run seed            (aman diulang; hadis yang sudah disunting di dashboard TIDAK ditimpa)
//           npm run seed -- --only=bukhari,muslim
// (Alternatif tanpa komputer: tombol "Impor" di halaman /setup atau Dashboard › Kitab & bab.)
import { connect } from './_db.mjs';
import { BOOKS, importBook, readLocalBook } from '../lib/seed.mjs';

const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const sql = connect();
const t0 = Date.now();
let total = 0, skipped = 0;
for (const b of BOOKS) {
  if (only.length && !only.includes(b.code)) continue;
  process.stdout.write(`  ${b.name_id}${readLocalBook(b.code) ? '' : ' (unduh dari hadith-api)'}… `);
  const r = await importBook(sql, b.code);
  total += r.rows; skipped += r.skipped;
  console.log(`${r.rows.toLocaleString('id-ID')} hadis`);
}
await sql`analyze hadiths`;
const [{ n }] = await sql`select count(*)::int as n from hadiths`;
console.log(`Selesai dalam ${((Date.now() - t0) / 1000).toFixed(0)} detik. Diproses ${total.toLocaleString('id-ID')}, entri kosong dilewati ${skipped}. Total di basis data: ${n.toLocaleString('id-ID')} hadis.`);
await sql.end();
