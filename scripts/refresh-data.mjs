// Memperbarui berkas bawaan data/hadith/*.json.gz dari sumber aslinya (lihat `src` di lib/seed.mjs).
// Jalankan: npm run data:refresh            (semua kitab)
//           npm run data:refresh -- ahmad darimi   (kitab tertentu)
// Perlu koneksi internet. Setelah itu commit folder data/hadith.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { BOOKS, DATA_DIR, fetchRemoteBook } from '../lib/seed.mjs';

const only = process.argv.slice(2);
fs.mkdirSync(DATA_DIR, { recursive: true });
for (const b of BOOKS.filter((x) => !only.length || only.includes(x.code))) {
  // Ahmad & Darimi dibuat dari indeks Syamilah (scripts/convert-shamela.mjs); jangan ditimpa versi OpenITI tanpa harakat
  if (b.src === 'shamela' && !(b.fallback && only.includes(b.code))) { console.log(`  ${b.name_id}: dilewati (dari indeks Syamilah, lihat scripts/shamela/README.md${b.fallback ? '; sebut namanya untuk memakai salinan OpenITI tanpa harakat' : ''})`); continue; }
  if (false) { console.log(`  ${b.name_id}: dilewati (data dari Syamilah; sebut namanya untuk memakai salinan OpenITI)`); continue; }
  process.stdout.write(`  ${b.name_id} (${b.src})… `);
  const doc = await fetchRemoteBook(b.code);
  const gz = zlib.gzipSync(JSON.stringify(doc), { level: 9 });
  fs.writeFileSync(path.join(DATA_DIR, `${b.code}.json.gz`), gz);
  console.log(`${doc.hadiths.length.toLocaleString('id-ID')} hadis, ${(gz.length / 1e6).toFixed(1)} MB`);
}
console.log('Selesai. Commit folder data/hadith agar ikut ter-deploy.');
