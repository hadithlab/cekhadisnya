// Mengubah halaman Maktabah Syamilah hasil ekstraksi (scripts/shamela/extract_books.py) menjadi data/hadith/<kitab>.json.gz.
// Teks berharakat + catatan muhaqqiq langsung dari indeks Syamilah 4 di komputer pengguna.
//
// Pakai:
//   node scripts/convert-shamela.mjs <kitab> <halaman.jsonl> [berkas OpenITI, khusus ahmad/darimi untuk bab]
//   kitab: ahmad | darimi | ibnhibban | ibnkhuzaimah | awsath
//   --isi-dari <halaman.jsonl>: tambal nomor yang hilang dari kitab lain bernomor sama
//     (Ibnu Hibban: at-Ta'liqat al-Hisan, Syamilah no. 641 — teks hadisnya saja, komentar al-Albani dibuang)
//
// Terjemahan Indonesia dari gadingnst/hadith-api dipasang bila tersedia untuk kitab itu (perlu internet).
// Terjemahan yang sudah ada di berkas lama (mis. hasil `npm run translate`) dipertahankan per nomor hadis.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { BOOKS, DATA_DIR, attachTranslations, parseOpenIti, readLocalBook } from '../lib/seed.mjs';

const args = process.argv.slice(2);
const fillIdx = args.indexOf('--isi-dari');
const fillFile = fillIdx >= 0 ? args.splice(fillIdx, 2)[1] : null;
const [code, pagesFile, openitiFile] = args;
const b = BOOKS.find((x) => x.code === code);
if (!b || !pagesFile) {
  console.error('Pakai: node scripts/convert-shamela.mjs <kitab> <halaman.jsonl> [openiti]');
  process.exit(1);
}

// Pengaturan per kitab
//   start: halaman Syamilah pertama yang berisi hadis (pengantar muhaqqiq dilewati)
//   foot:  'paren' = catatan kaki «(١) …», 'bare' = «١ …»; inline = komentar muhaqqiq di badan teks
const CFG = {
  ahmad: { start: 152, foot: 'paren', grader: "Syu'aib al-Arna'uth" },
  darimi: { foot: 'paren', grader: 'Husain Salim Asad' },
  ibnhibban: { start: 82, foot: 'bare', grader: "Syu'aib al-Arna'uth" },
  ibnkhuzaimah: { foot: null, grader: "Muhammad Mushthafa al-A'zhami" },
  awsath: { foot: null, grader: null },
}[code];

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toInt = (s) => parseInt(s.replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d)), 10);
const stripTags = (s) => s.replace(/<[^>]+>/g, ' ');
const PAREN_MARK = /\(¬?([٠-٩]+)\)/g;   // «(١)» atau «(¬١)»
// penanda catatan kaki tanpa kurung: angka yang menempel pada huruf/tanda kutip sebelumnya (mis. «سبيله"١.»)
const BARE_MARK = /(?<=[^\s٠-٩[:(\-])\s?([٠-٩]{1,2})(?=[\s.،؛:"»)\u0621-\u064A]|$)/g;
const tidy = (s) => s
  .replace(PAREN_MARK, ' ')
  .replace(CFG.foot === 'bare' ? BARE_MARK : /$^/g, ' ')
  .replace(/\[[٠-٩]+\s*:\s*[٠-٩]+\]/g, ' ')        // rujukan at-Taqasim Ibnu Hibban «[٢:١]»
  .replace(/⦗[^⦘]*⦘/g, ' ')                         // nomor halaman cetak
  .replace(/\s+([،,.:؛!؟])/g, '$1').replace(/\s+/g, ' ').trim();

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
  const re = CFG.foot === 'bare' ? /^\s*(?:\(¬?([٠-٩]+)\)|([٠-٩]+)\s)\s*(.*)$/ : /^\s*\(¬?([٠-٩]+)\)\s*()(.*)$/;
  for (const line of foot.split(/\r|\n/)) {
    const m = line.match(re);
    if (m) { cur = toInt(m[1] || m[2]); map[cur] = m[3]; }
    else if (cur != null && line.trim() && !line.startsWith('=')) map[cur] += ' ' + line.trim();
  }
  return map;
}

// kalimat derajat dari catatan muhaqqiq
const GRADE_RE = /(إسناده|إسنادُه|إسناد\s|حديث (?:صحيح|حسن|ضعيف)|صحيح لغيره|حسن لغيره|ضعيف جدًا|ضعيف جدا|موضوع|منكر|لم يحكم|صحيح|حسن|ضعيف)/;
const STRICT_RE = /(إسناده|إسنادُه|حديث (?:صحيح|حسن|ضعيف)|صحيح لغيره|حسن لغيره|ضعيف جد|موضوع|^\s*(?:صحيح|حسن|ضعيف)\b)/;
function gradeOf(note, strict = false) {
  if (!note) return '';
  const sentences = stripTags(note).split(/(?<=[.])\s+|\s(?=والحديث)/);
  const s = sentences.find((x) => (strict ? STRICT_RE : GRADE_RE).test(x));
  if (!s) return '';
  let g = tidy(s).replace(/^[-–=\s]+/, '').replace(/^والحديث\s+/, '').replace(/[.،]$/, '');
  const cut = g.indexOf('،');
  if (cut >= 10) g = g.slice(0, cut);
  return g.slice(0, 140);
}

// Ibnu Khuzaimah: «<s0>٣٣ - قال الأعظمي: إسناده صحيح …» (komentar al-Albani tidak dipakai)
function azamiGrade(comment) {
  const m = comment.match(/قال الأعظم?ي\s*:\s*([\s\S]*?)(?=قال الألباني|$)/);
  if (!m) return '';
  return gradeOf(m[1]) || tidy(m[1]).split(/[.،]/)[0].slice(0, 140);
}

// ---- bab
let secOfPage = () => 0;
let sections = {};
const toc = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'shamela-toc.json'), 'utf8'))[code];
if (toc) {
  // bab = urutan kitab tingkat pertama (mulai 1); «المقدمة» Ibnu Hibban = 0
  const list = toc.map(([pg, title], i) => ({ pg, title, no: code === 'ibnhibban' ? i : i + 1 }));
  for (const t of list) sections[t.no] = t.title;
  secOfPage = (pg) => { let s = list[0].no; for (const t of list) if (t.pg <= pg) s = t.no; return s; };
}
let secByNo = null;
if (openitiFile && fs.existsSync(openitiFile)) {
  const oi = parseOpenIti(fs.readFileSync(openitiFile, 'utf8'), code, null);
  sections = oi.sections;
  secByNo = new Map(oi.hadiths.map((h) => [h[0], h[2]]));
}

// ---- pecah halaman menjadi hadis
const START = /^\s*(?:[*•°+]\s*)*([٠-٩]+)(?:\s*[،,]\s*[٠-٩]+)*\s*-\s*(.*)$/;
const hadiths = [];
let cur = null;
for (const pg of pages) {
  if (pg.id < (CFG.start || 0)) continue;
  const notes = CFG.foot ? footMap(pg.foot) : {};
  for (let line of pg.body.split(/\r|\n/)) {
    // komentar muhaqqiq di badan teks
    if (/<s0>/.test(line)) { if (cur) cur.inline.push(stripTags(line)); if (cur) cur.mode = 'none'; continue; }
    const tq = line.match(/<span[^>]*>\s*\[تعليق المحقق\]\s*<\/span>(.*)$/);
    if (tq) { if (cur) { cur.inline.push(stripTags(tq[1])); cur.mode = 'grade'; } continue; }
    // baris judul (boleh diawali nomor kitab/bab, mis. «١-<span …>[المقدمة]</span>»)
    const TITLE_SPAN = /<span data-type=['"]title['"][^>]*>[\s\S]*?<\/span>/g;
    const isTitle = TITLE_SPAN.test(line) && /^[\s٠-٩\-–"”]*$/.test(stripTags(line.replace(TITLE_SPAN, '')));
    line = stripTags(line);
    const m = line.match(START);
    if (m && !isTitle) {
      cur = { no: toInt(m[1]), page: pg.id, parts: [], inline: [], marks: [], mode: 'text' };
      hadiths.push(cur);
      line = m[2];
    } else if (isTitle) {
      if (cur) cur.mode = 'none';
      continue;
    }
    if (!cur || cur.mode === 'none') continue;
    if (cur.mode === 'grade') { if (line.trim()) cur.inline.push(line); continue; }
    for (const mk of line.matchAll(new RegExp(PAREN_MARK.source, 'g'))) cur.marks.push({ n: toInt(mk[1]), notes });
    if (CFG.foot === 'bare') for (const mk of line.replace(PAREN_MARK, ' ').matchAll(new RegExp(BARE_MARK.source, 'g'))) cur.marks.push({ n: toInt(mk[1]), notes });
    if (line.trim()) cur.parts.push(line);
  }
}

// ---- hasil akhir
const old = new Map((readLocalBook(code)?.hadiths || []).map((h) => [h[0], h[5]]));
const seen = new Set();
const out = [];
const inSec = {};
let lastSec = secOfPage(0);
let graded = 0;
for (const h of hadiths) {
  if (seen.has(h.no)) continue;
  const text = tidy(h.parts.join(' '));
  if ((text.match(/[ء-ي]/g) || []).length < 5) continue;   // naskah hilang (titik-titik)
  seen.add(h.no);
  const sec = secByNo ? (secByNo.get(h.no) ?? lastSec) : secOfPage(h.page);
  lastSec = sec;
  inSec[sec] = (inSec[sec] || 0) + 1;
  let grade = '';
  if (code === 'ibnkhuzaimah') grade = azamiGrade(h.inline.join(' '));
  else if (h.inline.length) grade = gradeOf(h.inline.join(' ')) || tidy(h.inline.join(' ')).split(/[.،]/)[0].slice(0, 140);
  else if (h.marks.length) {
    // catatan terakhir yang memuat derajat (catatan lain sering tentang perawi atau perbedaan naskah)
    for (let i = h.marks.length - 1; i >= 0 && !grade; i--) grade = gradeOf(h.marks[i].notes[h.marks[i].n], true);
    for (let i = h.marks.length - 1; i >= 0 && !grade; i--) grade = gradeOf(h.marks[i].notes[h.marks[i].n]);
  }
  if (grade && /الألباني/.test(grade)) grade = '';
  if (grade) graded++;
  out.push([h.no, null, sec, inSec[sec], text, old.get(h.no) || null, grade && CFG.grader ? [{ name: CFG.grader, grade }] : []]);
}

// ---- tambal nomor yang hilang dari kitab lain bernomor sama
let patched = 0;
if (fillFile) {
  const fpages = fs.readFileSync(fillFile, 'utf8').split('\n').filter(Boolean).map((l) => {
    const r = JSON.parse(l); return { id: +r.key.split('-')[1], body: Object.fromEntries(r.fields)[7] || '' };
  }).sort((a, b2) => a.id - b2.id);
  const extra = new Map();
  let fc = null;
  for (const pg of fpages) for (let line of pg.body.split(/\r|\n/)) {
    if (/<s0>/.test(line) || /^\s*=\s*\(/.test(line)) { fc = null; continue; }   // komentar al-Albani / rujukan at-Taqasim
    if (/^\s*<span data-type=['"]title/.test(line)) { fc = null; continue; }
    line = stripTags(line);
    const m = line.match(START);
    if (m) { fc = { no: toInt(m[1]), parts: [m[2]] }; if (!extra.has(fc.no)) extra.set(fc.no, fc); else fc = null; continue; }
    if (fc && line.trim()) fc.parts.push(line);
  }
  const have = new Set(out.map((h) => h[0]));
  const secOfNo = (no) => { let s = out[0]?.[2] ?? 0; for (const h of out) { if (h[0] > no) break; s = h[2]; } return s; };
  for (const [no, h] of extra) {
    if (have.has(no)) continue;
    const text = tidy(h.parts.join(' ').replace(/[()]/g, (c) => (c === '(' ? '"' : '"')));
    if ((text.match(/[\u0621-\u064A]/g) || []).length < 5) continue;
    out.push([no, null, secOfNo(no), null, text, old.get(no) || null, []]);
    patched++;
  }
  out.sort((a, b2) => a[0] - b2[0]);
  const cnt = {};
  for (const h of out) { cnt[h[2]] = (cnt[h[2]] || 0) + 1; h[3] = cnt[h[2]]; }
}

// ---- terjemahan Indonesia dari gadingnst (bila kitab ini ada di sana)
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
console.log(`${code}: ${out.length} hadis (tambalan ${patched}) (nomor ${Math.min(...nums)}–${Math.max(...nums)}), berderajat ${graded}, berterjemahan ${out.filter((h) => h[5]).length} (baru dari gadingnst ${filled}), ${(gz.length / 1e6).toFixed(1)} MB`);
