// Mengubah halaman Maktabah Syamilah hasil ekstraksi (scripts/shamela/extract_books.py) menjadi data/hadith/<kitab>.json.gz.
// Teks berharakat + catatan kaki muhaqqiq langsung dari indeks Syamilah 4 di komputer pengguna.
//
// Pakai:
//   node scripts/convert-shamela.mjs ahmad  <25794.jsonl>  <OpenITI Musnad (opsional, untuk bab)>
//   node scripts/convert-shamela.mjs darimi <21795.jsonl>
//
// Terjemahan Indonesia dipasang dari gadingnst/hadith-api (perlu internet) — sama seperti `npm run data:refresh`.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { BOOKS, DATA_DIR, attachTranslations, parseOpenIti } from '../lib/seed.mjs';

const [code, pagesFile, openitiFile] = process.argv.slice(2);
const b = BOOKS.find((x) => x.code === code);
if (!b || !pagesFile) {
  console.error('Pakai: node scripts/convert-shamela.mjs <ahmad|darimi> <halaman.jsonl> [openiti]');
  process.exit(1);
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toInt = (s) => parseInt(s.replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d)), 10);
const stripTags = (s) => s.replace(/<[^>]+>/g, ' ');
const MARK = /\(([٠-٩]+)\)/g;
const tidy = (s) => s.replace(MARK, ' ').replace(/⦗[^⦘]*⦘/g, ' ').replace(/\s+([،,.:؛!؟])/g, '$1').replace(/\s+/g, ' ').trim();

// ---- halaman, urut menurut nomor halaman Syamilah
const pages = fs.readFileSync(pagesFile, 'utf8').split('\n').filter(Boolean).map((l) => {
  const r = JSON.parse(l);
  const f = Object.fromEntries(r.fields);
  return { id: +r.key.split('-')[1], body: f[7] || '', foot: f[10] || '' };
}).sort((a, b2) => a.id - b2.id);

// ---- catatan kaki per halaman: nomor → teks
function footMap(foot) {
  const map = {};
  let cur = null;
  for (const line of foot.split(/\r|\n/)) {
    const m = line.match(/^\s*\(([٠-٩]+)\)\s*(.*)$/);
    if (m) { cur = toInt(m[1]); map[cur] = m[2]; }
    else if (cur != null && line.trim() && !line.startsWith('=')) map[cur] += ' ' + line.trim();
  }
  return map;
}

// kalimat derajat dari catatan muhaqqiq
const GRADE_RE = /(إسناده|إسنادُه|حديث (?:صحيح|حسن|ضعيف)|صحيح لغيره|حسن لغيره|ضعيف جدًا|ضعيف جدا|موضوع|منكر|لم يحكم)/;
function gradeOf(note) {
  if (!note) return '';
  const sentences = stripTags(note).split(/(?<=[.])\s+|\s(?=والحديث)/);
  const s = sentences.find((x) => GRADE_RE.test(x));
  if (!s) return '';
  let g = tidy(s).replace(/^[-–=\s]+/, '').replace(/^والحديث\s+/, '').replace(/[.،]$/, '');
  // cukup bagian pokoknya: sampai koma pertama (mis. «إسناده صحيح، رجاله ثقات …» → «إسناده صحيح»)
  const cut = g.indexOf('،');
  if (cut >= 10) g = g.slice(0, cut);
  return g.slice(0, 140);
}

// ---- pecah halaman menjadi hadis
const START = /^\s*(?:[*•°+]\s*)*([٠-٩]+)(?:\s*[،,]\s*[٠-٩]+)*\s*-\s*(.*)$/;
// halaman pengantar muhaqqiq (berisi daftar bernomor) dilewati: mulai dari halaman hadis pertama
const START_PAGE = { ahmad: 152 }[code] || 0;
const hadiths = [];
let cur = null;
for (const pg of pages) {
  if (pg.id < START_PAGE) continue;
  const notes = footMap(pg.foot);
  for (let line of pg.body.split(/\r|\n/)) {
    // komentar muhaqqiq di badan teks (Darimi): «[تعليق المحقق] إسناده …»
    const tq = line.match(/<span[^>]*>\s*\[تعليق المحقق\]\s*<\/span>(.*)$/);
    if (tq) { if (cur) { cur.inlineGrade.push(stripTags(tq[1])); cur.mode = 'grade'; } continue; }
    const isTitle = /^\s*<span data-type="title"/.test(line);
    line = stripTags(line);
    const m = line.match(START);
    if (m && !isTitle) {
      cur = { no: toInt(m[1]), parts: [], inlineGrade: [], marks: [], mode: 'text' };
      hadiths.push(cur);
      line = m[2];
    } else if (isTitle) {
      if (cur) cur.mode = 'none';
      continue;
    }
    if (!cur || cur.mode === 'none') continue;
    if (cur.mode === 'grade') { if (line.trim()) cur.inlineGrade.push(line); continue; }
    for (const mk of line.matchAll(MARK)) cur.marks.push({ page: pg.id, n: toInt(mk[1]), notes });
    if (line.trim()) cur.parts.push(line);
  }
}

// ---- bab: Darimi dari judul kitab, Ahmad dari pemetaan OpenITI (nomor sama)
let secByNo = new Map();
let sections = {};
if (openitiFile && fs.existsSync(openitiFile)) {
  const oi = parseOpenIti(fs.readFileSync(openitiFile, 'utf8'), code, null);
  sections = oi.sections;
  for (const h of oi.hadiths) secByNo.set(h[0], h[2]);
}

const seen = new Set();
const out = [];
let lastSec = code === 'darimi' ? 0 : 1;
const inSec = {};
let graded = 0;
for (const h of hadiths) {
  if (seen.has(h.no)) continue;
  const text = tidy(h.parts.join(' '));
  // nomor yang di edisi cetak hanya berisi titik-titik (naskah hilang) dilewati
  if ((text.match(/[\u0621-\u064A]/g) || []).length < 5) continue;
  seen.add(h.no);
  const sec = secByNo.get(h.no) ?? lastSec;
  lastSec = sec;
  inSec[sec] = (inSec[sec] || 0) + 1;
  let grade = '';
  if (h.inlineGrade.length) grade = gradeOf(h.inlineGrade.join(' ')) || tidy(h.inlineGrade.join(' ')).split(/[.،]/)[0].slice(0, 140);
  else if (h.marks.length) {
    const last = h.marks[h.marks.length - 1];
    grade = gradeOf(last.notes[last.n]);
  }
  const grader = code === 'ahmad' ? "Syu'aib al-Arna'uth" : b.grader;
  if (grade) graded++;
  out.push([h.no, null, sec, inSec[sec], text, null, grade ? [{ name: grader, grade }] : []]);
}

// ---- terjemahan Indonesia
let filled = 0;
if (b.id_from) {
  const r = await fetch(`https://raw.githubusercontent.com/gadingnst/hadith-api/master/books/${b.id_from}.json`);
  if (r.ok) filled = attachTranslations(out, await r.json());
  else console.warn('Gagal mengunduh terjemahan gadingnst:', r.status);
}

const doc = {
  book: code,
  source: `Maktabah Syamilah 4, kitab no. ${b.shamela} (indeks lokal pengguna)`,
  license: 'teks tahqiq penerbit; lihat data/hadith/README.md',
  translation_source: b.id_from ? 'https://github.com/gadingnst/hadith-api (dicocokkan lewat teks Arab)' : undefined,
  sections,
  hadiths: out,
};
const gz = zlib.gzipSync(JSON.stringify(doc), { level: 9 });
fs.writeFileSync(path.join(DATA_DIR, `${code}.json.gz`), gz);
const nums = out.map((h) => h[0]);
console.log(`${code}: ${out.length} hadis (nomor ${Math.min(...nums)}–${Math.max(...nums)}), berderajat ${graded}, berterjemahan ${filled}, ${(gz.length / 1e6).toFixed(1)} MB`);
