// Mengimpor 10 koleksi dari fawazahmed0/hadith-api ke basis data.
// Jalankan: npm run seed            (aman diulang; hadis yang sudah disunting di dashboard TIDAK ditimpa)
//           npm run seed -- --only=bukhari,muslim
// (Alternatif tanpa komputer: tombol "Impor" di halaman /setup atau Dashboard › Kitab & bab.)
import { connect } from './_db.mjs';
import { BOOKS, loadIndex, importBook } from '../lib/seed.mjs';

const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const sql = connect();
const t0 = Date.now();
console.log('Mengunduh daftar edisi dan metadata…');
const index = await loadIndex();
let total = 0, skipped = 0;
for (const b of BOOKS) {
  if (only.length && !only.includes(b.code)) continue;
  process.stdout.write(`  ${b.name_id}… `);
  const r = await importBook(sql, b.code, index);
  total += r.rows; skipped += r.skipped;
  console.log(`${r.rows.toLocaleString('id-ID')} hadis`);
}
await sql`analyze hadiths`;
const [{ n }] = await sql`select count(*)::int as n from hadiths`;
console.log(`Selesai dalam ${((Date.now() - t0) / 1000).toFixed(0)} detik. Diproses ${total.toLocaleString('id-ID')}, entri kosong dilewati ${skipped}. Total di basis data: ${n.toLocaleString('id-ID')} hadis.`);
await sql.end();
