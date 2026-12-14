// Menerjemahkan hadis ke bahasa Indonesia dengan Gemini, langsung ke berkas data/hadith/<kitab>.json.gz.
// Hasilnya ditandai sebagai terjemahan mesin (tampil di aplikasi dengan catatan "belum diperiksa editor").
//
// Pakai:
//   GEMINI_API_KEY=... node scripts/translate.mjs ibnhibban ibnkhuzaimah awsath
//   (atau taruh kuncinya di berkas teks dan pakai --kunci <berkas>)
// Opsi:
//   --batas N        berhenti setelah N hadis (untuk mencoba dulu)
//   --model NAMA     bawaan: gemini-3.6-flash (atau GEMINI_MODEL)
//   --paralel N      jumlah permintaan bersamaan (bawaan 4)
// Aman dihentikan kapan saja (Ctrl+C): hasil disimpan berkala dan jalankan ulang untuk melanjutkan.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DATA_DIR } from '../lib/seed.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
const keyFile = opt('--kunci', null);
const limit = +opt('--batas', 0) || Infinity;
const model = opt('--model', process.env.GEMINI_MODEL || 'gemini-3.6-flash');
const parallel = +opt('--paralel', 4);
const books = args;
const KEY = (keyFile ? fs.readFileSync(keyFile, 'utf8') : process.env.GEMINI_API_KEY || '').trim();
const BASE = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com';
if (!KEY || !books.length) {
  console.error('Pakai: GEMINI_API_KEY=... node scripts/translate.mjs <kitab...> [--batas N] [--kunci berkas]');
  process.exit(1);
}

import { makeBatches, translateBatch as tb } from '../lib/translate.mjs';
const translateBatch = (rows) => tb(rows.map((h) => ({ no: h[0], ar: h[4] })), { key: KEY, model, base: BASE });
const batches = (list) => makeBatches(list.map((h) => Object.assign(h, { no: h[0], ar: h[4] }))).map((b) => b);

let done = 0;
for (const code of books) {
  const file = path.join(DATA_DIR, `${code}.json.gz`);
  const doc = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
  const machine = new Set(doc.machine_translated || []);
  const todo = doc.hadiths.filter((h) => !h[5]).slice(0, Math.max(0, limit - done));
  console.log(`${code}: ${todo.length} hadis akan diterjemahkan (model ${model})`);
  const save = () => {
    doc.machine_translated = [...machine].sort((a, b) => a - b);
    const tag = `terjemahan mesin (${model})`;
    if (!(doc.translation_source || '').includes(tag)) doc.translation_source = doc.translation_source ? `${doc.translation_source}; ${tag}` : tag;
    fs.writeFileSync(file + '.tmp', zlib.gzipSync(JSON.stringify(doc), { level: 9 }));
    fs.renameSync(file + '.tmp', file);
  };
  const queue = batches(todo);
  const byNo = new Map(doc.hadiths.map((h) => [h[0], h]));
  let n = 0, lastSave = Date.now();
  const worker = async () => {
    while (queue.length) {
      const b = queue.shift();
      const map = await translateBatch(b);
      for (const h of b) {
        const t = map.get(h[0]);
        if (t) { byNo.get(h[0])[5] = t; machine.add(h[0]); n++; done++; }
      }
      if (Date.now() - lastSave > 30000) { save(); lastSave = Date.now(); }
      process.stdout.write(`\r  ${code}: ${n}/${todo.length}   `);
    }
  };
  try { await Promise.all(Array.from({ length: parallel }, worker)); }
  finally { save(); console.log(`\n  ${code}: tersimpan, ${n} terjemahan baru.`); }
  if (done >= limit) break;
}
