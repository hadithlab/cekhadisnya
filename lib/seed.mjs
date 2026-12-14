// Logika impor data hadis — dipakai oleh `npm run seed` dan tombol impor di /setup & dashboard.
// Sumber utama: berkas bawaan di data/hadith/*.json.gz (ikut di repositori).
// Bila berkas tidak ada, data diunduh dari sumber aslinya (lihat `src` di BOOKS).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { normalizeArabic, normalizeWord, arabicKeys } from './text/arabic.mjs';
import { normalizeIndo } from './text/indo.mjs';

const BASES = [
  'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1',
  'https://raw.githubusercontent.com/fawazahmed0/hadith-api/1',
];

// src: dari mana data kitab diambil saat `npm run data:refresh` (aplikasi sendiri membaca data/hadith/*.json.gz)
//   hadith-api  = github.com/fawazahmed0/hadith-api (Arab + Indonesia + derajat)
//   gadingnst   = github.com/gadingnst/hadith-api (Arab + Indonesia, penomoran Lidwa)
//   hadith-json = github.com/AhmedBaset/hadith-json (Arab, dari sunnah.com; bab dari dataset)
// sort: urutan tampil; legacy_sort: urutan lama (versi pertama) agar basis data lama ikut dirapikan
export const BOOKS = [
  { code: 'bukhari',  sort: 1,  src: 'hadith-api', id_from: 'bukhari', name_id: 'Sahih al-Bukhari',     short_name: 'al-Bukhari',  name_ar: 'صحيح البخاري',        is_sahih: true },
  // Terjemahan Indonesia Sahih Muslim dari hadith-api bergeser dari nomor Arabnya, jadi seluruhnya diganti
  // dengan terjemahan gadingnst yang dicocokkan lewat teks Arabnya (id_replace).
  { code: 'muslim',   sort: 2,  src: 'hadith-api', id_from: 'muslim', id_replace: true, name_id: 'Sahih Muslim', short_name: 'Muslim', name_ar: 'صحيح مسلم', is_sahih: true },
  { code: 'abudawud', sort: 3,  src: 'hadith-api', id_from: 'abu-daud', name_id: 'Sunan Abu Dawud',      short_name: 'Abu Dawud',   name_ar: 'سنن أبي داود' },
  { code: 'tirmidhi', sort: 4,  src: 'hadith-api', id_from: 'tirmidzi', name_id: "Jami' at-Tirmidzi",    short_name: 'at-Tirmidzi', name_ar: 'جامع الترمذي' },
  { code: 'nasai',    sort: 5,  src: 'hadith-api', id_from: 'nasai', name_id: "Sunan an-Nasa'i",      short_name: "an-Nasa'i",   name_ar: 'سنن النسائي' },
  { code: 'ibnmajah', sort: 6,  src: 'hadith-api', id_from: 'ibnu-majah', name_id: 'Sunan Ibnu Majah',     short_name: 'Ibnu Majah',  name_ar: 'سنن ابن ماجه' },
  { code: 'malik',    sort: 7,  src: 'hadith-api', id_from: 'malik', name_id: "Muwaththa' Malik",     short_name: 'Malik',       name_ar: 'موطأ مالك' },
  // Teks lengkap Maktabah Syamilah (berharakat + catatan muhaqqiq), diambil dari indeks Syamilah 4 di komputer
  // dengan scripts/shamela/ lalu scripts/convert-shamela.mjs. data:refresh untuk kitab ini memakai salinan
  // OpenITI (teks Syamilah yang sama, tetapi tanpa harakat dan tanpa catatan kaki) sebagai cadangan.
  // Terjemahan Indonesia dari gadingnst (Lidwa) dipasang pada hadis yang teks Arabnya cocok.
  { code: 'darimi',   sort: 8,  src: 'shamela', fallback: 'openiti', shamela: 21795, id_from: 'darimi', grader: 'Husain Salim Asad',
    file: '0275AH/master/data/0255CabdAllahDarimi/0255CabdAllahDarimi.Sunan/0255CabdAllahDarimi.Sunan.Shamela0021795-ara3',
    name_id: 'Sunan ad-Darimi', short_name: 'ad-Darimi', name_ar: 'سنن الدارمي' },
  { code: 'ahmad',    sort: 9,  src: 'shamela', fallback: 'openiti', shamela: 25794, id_from: 'ahmad',
    file: '0250AH/master/data/0241IbnHanbal/0241IbnHanbal.Musnad/0241IbnHanbal.Musnad.Shamela0025794-ara1.mARkdown',
    name_id: 'Musnad Ahmad', short_name: 'Ahmad', name_ar: 'مسند أحمد' },
  // Dari Maktabah Syamilah 4 (scripts/shamela + scripts/convert-shamela.mjs). Belum ada sumber terjemahan Indonesia terbuka;
  // terjemahan dibuat dengan `npm run translate` (AI, ditandai belum diperiksa).
  { code: 'ibnhibban',    sort: 10, src: 'shamela', shamela: 1729,  name_id: 'Shahih Ibnu Hibban',    short_name: 'Ibnu Hibban',    name_ar: 'صحيح ابن حبان' },
  { code: 'ibnkhuzaimah', sort: 11, src: 'shamela', shamela: 1446,  name_id: 'Shahih Ibnu Khuzaimah', short_name: 'Ibnu Khuzaimah', name_ar: 'صحيح ابن خزيمة' },
  { code: 'awsath',       sort: 12, src: 'shamela', shamela: 28171, name_id: "al-Mu'jam al-Awsath",   short_name: "ath-Thabarani dalam al-Mu'jam al-Awsath", name_ar: 'المعجم الأوسط' },
  { code: 'nawawi',   sort: 20, legacy_sort: 8,  src: 'hadith-api', name_id: "Arba'in an-Nawawi",   short_name: 'an-Nawawi',   name_ar: 'الأربعون النووية' },
  { code: 'qudsi',    sort: 21, legacy_sort: 9,  src: 'hadith-api', name_id: '40 Hadis Qudsi',      short_name: 'Hadis Qudsi', name_ar: 'الأحاديث القدسية' },
  { code: 'dehlawi',  sort: 22, legacy_sort: 10, src: 'hadith-api', name_id: '40 Hadis ad-Dihlawi', short_name: 'ad-Dihlawi',  name_ar: 'أربعون الدهلوي' },
  { code: 'adabmufrad',  sort: 30, src: 'hadith-json', file: 'other_books/aladab_almufrad', name_id: 'al-Adab al-Mufrad', short_name: 'al-Bukhari dalam al-Adab al-Mufrad', name_ar: 'الأدب المفرد' },
  { code: 'syamail',     sort: 31, src: 'hadith-json', file: 'other_books/shamail_muhammadiyah', name_id: "asy-Syama'il al-Muhammadiyyah", short_name: "at-Tirmidzi dalam asy-Syama'il", name_ar: 'الشمائل المحمدية' },
  { code: 'riyadhus',    sort: 40, src: 'hadith-json', file: 'other_books/riyad_assalihin', name_id: 'Riyadhus Shalihin', short_name: 'Riyadhus Shalihin', name_ar: 'رياض الصالحين' },
  { code: 'bulughul',    sort: 41, src: 'hadith-json', file: 'other_books/bulugh_almaram', name_id: 'Bulughul Maram', short_name: 'Bulughul Maram', name_ar: 'بلوغ المرام' },
  { code: 'misykat',     sort: 42, src: 'hadith-json', file: 'other_books/mishkat_almasabih', name_id: 'Misykat al-Mashabih', short_name: 'Misykat al-Mashabih', name_ar: 'مشكاة المصابيح' },
];

// Nama bab bahasa Indonesia: data/sections-id.json (kunci "<kitab>:<nomor bab>").
// Nama lama berikut (versi awal, gaya transliterasi) diganti otomatis saat impor ulang bila belum diubah editor.
const LEGACY_SECTION_ID = {
  'bukhari:1': "Kitab Bad' al-Wahy", 'bukhari:2': 'Kitab al-Iman', 'bukhari:3': "Kitab al-'Ilm", 'bukhari:4': "Kitab al-Wudhu'",
  'bukhari:8': 'Kitab ash-Shalat', 'bukhari:24': 'Kitab az-Zakat', 'bukhari:30': 'Kitab ash-Shaum', 'bukhari:25': 'Kitab al-Hajj',
  'bukhari:49': "Kitab al-'Itq", 'bukhari:63': 'Kitab Manaqib al-Anshar', 'bukhari:67': 'Kitab an-Nikah', 'bukhari:78': 'Kitab al-Adab',
  'bukhari:83': 'Kitab al-Aiman wa an-Nudzur', 'bukhari:90': 'Kitab al-Hiyal',
  'muslim:1': 'Kitab al-Iman', 'muslim:33': 'Kitab al-Imarah', 'abudawud:13': 'Kitab ath-Thalaq', 'abudawud:43': 'Kitab al-Adab',
  'nasai:1': 'Kitab ath-Thaharah', 'nasai:27': 'Kitab ath-Thalaq', 'nasai:35': "Kitab al-Muzara'ah", 'nasai:39': "Kitab al-Bai'ah",
  'tirmidhi:22': "Kitab Fadha'il al-Jihad", 'tirmidhi:27': 'Kitab al-Birr wa ash-Shilah', 'tirmidhi:36': 'Kitab az-Zuhd',
  'ibnmajah:36': 'Kitab al-Fitan', 'ibnmajah:37': 'Kitab az-Zuhd',
};
let sectionIdCache = null;
function sectionIdMap() {
  if (!sectionIdCache) {
    try { sectionIdCache = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'sections-id.json'), 'utf8')); }
    catch { sectionIdCache = {}; }
  }
  return sectionIdCache;
}

export async function getJson(endpoint) {
  let lastErr;
  for (const base of BASES) {
    for (const ext of ['.min.json', '.json']) {
      try {
        const res = await fetch(`${base}/${endpoint}${ext}`);
        if (res.ok) return await res.json();
        lastErr = new Error(`${res.status} ${base}/${endpoint}${ext}`);
      } catch (e) { lastErr = e; }
    }
  }
  throw lastErr;
}

const clean = (s) => (s || '').replace(/[\u200E\u200F\u202A-\u202E]/g, '').replace(/\s+/g, ' ').trim();


export const DATA_DIR = path.join(process.cwd(), 'data', 'hadith');

/** Baca berkas bawaan data/hadith/<kitab>.json.gz, atau null bila tidak ada. */
export function readLocalBook(code) {
  const file = path.join(DATA_DIR, `${code}.json.gz`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString('utf8'));
}

let indexCache = null;
/** Daftar edisi + metadata dari hadith-api (hanya dipakai bila berkas bawaan tidak ada). */
export async function loadIndex() {
  if (indexCache && Date.now() - indexCache.at < 30 * 60_000) return indexCache;
  const [editions, info] = await Promise.all([getJson('editions'), getJson('info')]);
  indexCache = { editions, info, at: Date.now() };
  return indexCache;
}

async function getRaw(url) {
  let lastErr;
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); lastErr = new Error(`${r.status} ${url}`); } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

/** Hitung kemunculan kata (bentuk ternormalisasi) dalam satu kitab. */
function wordFreq(texts) {
  const f = new Map();
  for (const t of texts) for (const w of normalizeArabic(t).split(' ')) if (w) f.set(w, (f.get(w) || 0) + 1);
  return f;
}
const SUFFIXES = new Set(['هما', 'هم', 'هن', 'كما', 'كم', 'كن', 'نا', 'تها', 'تهم', 'وها', 'وهم', 'تما', 'تموه']);
const SPLIT_LEFT = new Set(['قال', 'قالت', 'فقال', 'فقالت', 'يقول', 'تقول', 'قالا', 'قالوا', 'فقالوا', 'يقولون']);
/**
 * Dataset gadingnst kadang menempelkan akhir sanad dengan awal matan tanpa spasi (mis. «قَالَقَامَ»).
 * Pisahkan kata langka yang ternyata gabungan «قال/يقول…» + kata yang lazim muncul di kitab itu.
 */
export function splitMergedWords(texts) {
  const freq = wordFreq(texts);
  let fixed = 0;
  const out = texts.map((t) => t.replace(/[{}()]/g, (c) => ` ${c} `).replace(/\S+/g, (tok) => {
    const n = normalizeWord(tok);
    if (!n) return tok;
    for (let i = 2; i < tok.length - 1; i++) {
      if (!/[\u0621-\u064A]/.test(tok[i])) continue; // pisah hanya tepat sebelum huruf (harakat ikut kata kiri)
      const left = normalizeWord(tok.slice(0, i)), right = normalizeWord(tok.slice(i));
      // kanan minimal 3 huruf dan bukan akhiran ganti (قالها، قالهما، يقولون …), serta jauh lebih lazim daripada gabungannya
      if (SPLIT_LEFT.has(left) && right.length >= 3 && !SUFFIXES.has(right) && (freq.get(right) || 0) >= 3 && (freq.get(n) || 0) < (freq.get(right) || 0)) {
        fixed++; return tok.slice(0, i) + ' ' + tok.slice(i);
      }
    }
    return tok;
  }).replace(/\s+/g, ' ').trim());
  return { texts: out, fixed };
}

/** gadingnst/hadith-api: [{number, arab, id}] — Arab + terjemahan Indonesia. */
async function fetchGadingnst(b) {
  const list = await getRaw(`https://raw.githubusercontent.com/gadingnst/hadith-api/master/books/${b.file}.json`);
  const rows = list.filter((h) => clean(h.arab));
  const { texts } = splitMergedWords(rows.map((h) => clean(h.arab)));
  return {
    book: b.code, source: 'https://github.com/gadingnst/hadith-api', license: 'MIT', sections: {},
    hadiths: rows.map((h, i) => [h.number, null, null, null, texts[i], clean(h.id) || null, []]),
  };
}

/** AhmedBaset/hadith-json (sunnah.com): {chapters:[{id, english}], hadiths:[{idInBook, chapterId, arabic}]} — hanya teks Arab. */
async function fetchHadithJson(b) {
  const d = await getRaw(`https://raw.githubusercontent.com/AhmedBaset/hadith-json/main/db/by_book/${b.file}.json`);
  // nomor bab harus bilangan bulat; sub-bab seperti 8.2 disimpan sebagai 820
  const secNo = (id) => (id == null ? null : Number.isInteger(id) ? id : Math.round(id * 100));
  const sections = {};
  for (const c of d.chapters || []) sections[secNo(c.id)] = clean(c.english) || clean(c.arabic);
  const inSec = {};
  const hadiths = [];
  for (const h of d.hadiths) {
    const t = clean(h.arabic).replace(/[{}]/g, (c) => ` ${c} `).replace(/\s+/g, ' ').trim();
    if (!t) continue;
    const sec = secNo(h.chapterId);
    inSec[sec] = (inSec[sec] || 0) + 1;
    hadiths.push([h.idInBook, null, sec, sec != null ? inSec[sec] : null, t, null, []]);
  }
  return { book: b.code, source: 'https://github.com/AhmedBaset/hadith-json', license: 'ISC (repositori); teks dari sunnah.com', sections, hadiths };
}

async function getText(url) {
  let lastErr;
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.text(); lastErr = new Error(`${r.status} ${url}`); } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

const cleanOpenIti = (t) => t
  .replace(/PageV\d+P\d+/g, ' ').replace(/\bms\d+\b/g, ' ')
  .replace(/\(\d+\)/g, ' ')            // penanda catatan kaki (1)
  .replace(/\s+([،,.:؛])/g, '$1').replace(/\s+/g, ' ').trim();

/**
 * Teks Maktabah Syamilah dari korpus OpenITI (format mARkdown):
 *   Musnad Ahmad  → «# 58 - حدثنا …», bab tingkat pertama «### | مسند …»
 *   Sunan Darimi  → «### | 5 - » lalu teks «# …», kitab «### $ 1 - كتاب …», komentar muhaqqiq «### | [تعليق المحقق]»
 */
export function parseOpenIti(raw, code, grader) {
  const lines = raw.split(/\r?\n/);
  const sections = {};
  const hadiths = [];
  let sec = 0, cur = null, mode = 'none', inSec = {};
  const start = (no) => {
    cur = { no, sec, text: [], grade: [] };
    inSec[sec] = (inSec[sec] || 0) + 1; cur.inSec = inSec[sec];
    hadiths.push(cur); mode = 'text';
  };
  for (const line of lines) {
    let m;
    if (code === 'ahmad') {
      if ((m = line.match(/^### \|(?!\|)\s*(.+)/))) { sec++; sections[sec] = cleanOpenIti(m[1]); mode = 'none'; continue; }
      if (line.startsWith('###')) { mode = 'none'; continue; }
      if ((m = line.match(/^# (?:[*•°+]\s*)*(\d+)(?:\s*[،,]\s*\d+)*(?: ms\d+)? ?- ?(.*)$/))) { start(+m[1]); cur.text.push(m[2]); continue; }
    } else {
      if ((m = line.match(/^### \$ (\d+) - (.+)/))) { sec = +m[1]; sections[sec] = cleanOpenIti(m[2]); mode = 'none'; continue; }
      if ((m = line.match(/^### \| (\d+)(?: ms\d+)? - ?\s*$/))) { start(+m[1]); continue; }
      if (/^### \| \[تعليق المحقق\]/.test(line)) { mode = cur ? 'grade' : 'none'; continue; }
      if (/^### \| \[ص:/.test(line)) continue;   // nomor halaman cetak di tengah hadis
      if (line.startsWith('###')) { mode = 'none'; continue; }
    }
    if (!cur || mode === 'none') continue;
    if ((m = line.match(/^(?:# |~~)(.*)$/))) (mode === 'grade' ? cur.grade : cur.text).push(m[1]);
  }
  if (code !== 'ahmad') sections[0] = sections[0] || 'المقدمة';
  // nomor ganda (mis. salah ketik di sumber): pakai yang pertama
  const seen = new Set();
  const out = [];
  for (const h of hadiths) {
    const t = cleanOpenIti(h.text.join(' '));
    if (!t || seen.has(h.no)) continue;
    seen.add(h.no);
    const g = cleanOpenIti(h.grade.join(' '));
    // derajat = kalimat pertama komentar muhaqqiq (mis. «إسناده صحيح»)
    const grade = g ? g.split(/[.،:]| و(?:أخرجه|رواه)/)[0].trim().slice(0, 120) : '';
    out.push([h.no, null, h.sec, h.inSec, t, null, grade && grader ? [{ name: grader, grade }] : []]);
  }
  return { sections, hadiths: out };
}

async function fetchOpenIti(b) {
  const raw = await getText(`https://raw.githubusercontent.com/OpenITI/${b.file}`);
  const { sections, hadiths } = parseOpenIti(raw, b.code, b.grader);
  return {
    book: b.code, source: `Maktabah Syamilah no. ${b.shamela} (via https://github.com/OpenITI)`, license: 'CC BY-NC-SA 4.0 (OpenITI)',
    sections, hadiths,
  };
}

/**
 * Pasang terjemahan Indonesia dari gadingnst/hadith-api ([{arab, id}]) ke hadis yang teks Arabnya cocok.
 * Dicocokkan lewat kata-kata (tanpa harakat): kandidat dari kata-kata paling langka, lalu skor Dice ≥ 0,7.
 * replace=true: semua terjemahan lama dibuang dulu (untuk Sahih Muslim yang terjemahannya bergeser).
 */
export function attachTranslations(hadiths, src, { replace = false } = {}) {
  const words = (t) => [...new Set(normalizeArabic(t).split(' ').filter((w) => w.length > 1))];
  const tw = hadiths.map((h) => words(h[4]));
  const df = new Map();
  const inv = new Map();
  tw.forEach((ws, i) => ws.forEach((w) => { df.set(w, (df.get(w) || 0) + 1); (inv.get(w) || inv.set(w, []).get(w)).push(i); }));
  if (replace) for (const h of hadiths) h[5] = null;
  const best = new Map(); // indeks hadis → {score, id}
  for (const s of src) {
    const tid = clean(s.id);
    if (!tid) continue;
    // teks gadingnst kadang menempelkan dua kata (mis. «يقولاسمعت»): pecah kata yang tak dikenal menjadi dua kata yang dikenal
    const sw = [...new Set(words(clean(s.arab)).flatMap((w) => {
      if (df.has(w) || w.length < 5) return [w];
      for (let i = w.length - 2; i >= 2; i--) if (df.has(w.slice(0, i)) && df.has(w.slice(i))) return [w.slice(0, i), w.slice(i)];
      return [w];
    }))];
    if (sw.length < 3) continue;
    const rare = sw.filter((w) => df.has(w)).sort((a, b) => df.get(a) - df.get(b)).slice(0, 6);
    const cand = new Map();
    for (const w of rare) for (const i of inv.get(w)) cand.set(i, (cand.get(i) || 0) + 1);
    const sset = new Set(sw);
    // cocok bila: mirip secara keseluruhan (Dice ≥ 0,7), ATAU hampir seluruh kata hadis ada di entri gadingnst
    // (Lidwa sering menggabungkan hadis pokok dengan jalur-jalur sanad berikutnya dalam satu entri — yang dipilih hadis pokoknya)
    let top = -1, topScore = 0, topInter = 0;
    for (const [i, c] of cand) {
      if (c < Math.min(2, rare.length)) continue;
      let inter = 0; for (const w of tw[i]) if (sset.has(w)) inter++;
      const dice = (2 * inter) / (sw.length + tw[i].length);
      const contained = tw[i].length >= 12 && inter / tw[i].length >= 0.85;
      if (dice < 0.7 && !contained) continue;
      const score = Math.max(dice, contained ? 0.7 : 0);
      if (inter > topInter || (inter === topInter && score > topScore)) { top = i; topScore = score; topInter = inter; }
    }
    if (top >= 0 && (!best.has(top) || best.get(top).score < topScore)) best.set(top, { score: topScore, id: tid });
  }
  let filled = 0;
  for (const [i, { id }] of best) if (!hadiths[i][5]) { hadiths[i][5] = id; filled++; }
  return filled;
}

/** Unduh satu kitab dari sumber aslinya lalu ubah ke bentuk yang sama dengan berkas bawaan. */
export async function fetchRemoteBook(code) {
  const b = BOOKS.find((x) => x.code === code);
  const doc = await fetchSourceBook(b, code);
  if (b?.id_from) {
    const src = await getRaw(`https://raw.githubusercontent.com/gadingnst/hadith-api/master/books/${b.id_from}.json`);
    doc.translation_filled = attachTranslations(doc.hadiths, src, { replace: !!b.id_replace });
    doc.translation_source = (doc.translation_source ? doc.translation_source + '; ' : '') + 'https://github.com/gadingnst/hadith-api (dicocokkan lewat teks Arab)';
  }
  return doc;
}

async function fetchSourceBook(b, code) {
  if (b?.src === 'shamela' && b.fallback === 'openiti') return fetchOpenIti(b);   // cadangan tanpa harakat
  if (b?.src === 'shamela') throw new Error(`${b.name_id} hanya bisa dibuat dari indeks Syamilah: lihat scripts/shamela/README.md`);
  if (b?.src === 'gadingnst') return fetchGadingnst(b);
  if (b?.src === 'hadith-json') return fetchHadithJson(b);
  if (b?.src === 'openiti') return fetchOpenIti(b);
  const { editions, info } = await loadIndex();
  const eds = (editions[code]?.collection || []).map((c) => c.name);
  if (!eds.includes(`ara-${code}`)) throw new Error(`ara-${code} tidak ada di dataset`);
  const [araJson, indJson] = await Promise.all([
    getJson(`editions/ara-${code}`),
    eds.includes(`ind-${code}`) ? getJson(`editions/ind-${code}`) : Promise.resolve(null),
  ]);
  const ind = {};
  for (const h of indJson?.hadiths || []) ind[h.hadithnumber] = clean(h.text);
  const grades = {};
  for (const h of info[code]?.hadiths || []) grades[h.hadithnumber] = (h.grades || []).filter((g) => !/alba+ni/i.test(g?.name || ''));
  const hadiths = [];
  for (const h of araJson.hadiths) {
    const t = clean(h.text);
    if (!t) continue;
    hadiths.push([h.hadithnumber, h.arabicnumber ?? null, h.reference?.book ?? null, h.reference?.hadith ?? null, t, ind[h.hadithnumber] || null, grades[h.hadithnumber] || []]);
  }
  return { book: code, source: `https://github.com/fawazahmed0/hadith-api`, license: 'Unlicense', sections: info[code]?.metadata?.sections || {}, hadiths };
}

const bookCache = new Map();
async function loadBook(code) {
  const hit = bookCache.get(code);
  if (hit && Date.now() - hit.at < 15 * 60_000) return hit.doc;
  const doc = readLocalBook(code) || (await fetchRemoteBook(code));
  bookCache.set(code, { doc, at: Date.now() });
  return doc;
}

export const PART_SIZE = 1000;

/**
 * Impor satu kitab, atau satu potongan kitab (opts.part, mulai 0; PART_SIZE hadis per potongan).
 * Aman diulang: hadis yang statusnya bukan 'imported' (sudah disunting) tidak ditimpa.
 */
export async function importBook(sql, code, _index, opts = {}) {
  const i = BOOKS.findIndex((b) => b.code === code);
  if (i < 0) throw new Error('Kitab tidak dikenal: ' + code);
  const b = BOOKS[i];
  const doc = await loadBook(code);
  const part = Number.isInteger(opts.part) ? opts.part : null;

  if (part === null || part === 0) {
    await sql`
      insert into books (code, name_id, short_name, name_ar, sort_order, translation_enabled, source, is_sahih)
      values (${b.code}, ${b.name_id}, ${b.short_name}, ${b.name_ar}, ${b.sort ?? i + 1}, ${b.translation_enabled ?? true}, ${b.src || 'hadith-api'}, ${!!b.is_sahih})
      on conflict (code) do update set
        sort_order = case when books.sort_order = ${b.legacy_sort ?? -1} then excluded.sort_order else books.sort_order end,
        source = case when books.source = 'manual' then books.source else excluded.source end`;
    const secRows = Object.entries(doc.sections || {})
      .filter(([k, v]) => v && Number.isFinite(+k))
      .map(([k, v]) => ({ book: b.code, section_no: +k, name_en: v, name_id: sectionIdMap()[`${b.code}:${k}`] || null }));
    if (secRows.length) {
      await sql`
        insert into sections ${sql(secRows)}
        on conflict (book, section_no) do update set name_en = excluded.name_en,
          name_id = coalesce(sections.name_id, excluded.name_id)`;
    }
    // nama bab versi lama (transliterasi) → nama Indonesia, bila belum diubah editor
    const legacy = Object.entries(LEGACY_SECTION_ID).filter(([k]) => k.startsWith(b.code + ':') && sectionIdMap()[k])
      .map(([k, old]) => [b.code, String(+k.split(':')[1]), old, sectionIdMap()[k]]);
    if (legacy.length) {
      await sql`
        update sections s set name_id = v.nw from (values ${sql(legacy)}) as v(book, no, old, nw)
        where s.book = v.book and s.section_no = v.no::int and s.name_id = v.old`;
    }
    // hadis lama yang nomornya tidak ada lagi di data baru (mis. Ahmad/Darimi beralih ke penomoran edisi cetak)
    const nums = doc.hadiths.map((h) => h[0]);
    await sql`delete from hadiths where book = ${b.code} and status = 'imported' and not (hadith_no = any(${nums}::numeric[]))`;
    // sekali saja: terjemahan Sahih Muslim kini sudah dicocokkan ulang, jadi tampilkan lagi
    if (b.code === 'muslim') {
      const [done] = await sql`select 1 from app_settings where key = 'muslim_translation_v2'`;
      if (!done) {
        await sql`update books set translation_enabled = true where code = 'muslim'`;
        await sql`insert into app_settings (key, value) values ('muslim_translation_v2', 'ok') on conflict (key) do nothing`;
      }
    }
  }

  // Derajat al-Albani tidak dipakai: bersihkan juga dari hadis kitab ini yang sudah ada (termasuk yang disunting)
  if (part === null || part === 0) {
    await sql`
      update hadiths set grades = (select coalesce(jsonb_agg(g), '[]'::jsonb) from jsonb_array_elements(grades) g
                                   where g->>'name' !~* 'alba+ni')
      where book = ${b.code} and grades::text ~* 'alba+ni'`;
  }
  const items = doc.hadiths;
  const parts = Math.max(1, Math.ceil(items.length / PART_SIZE));
  const slice = part === null ? items : items.slice(part * PART_SIZE, (part + 1) * PART_SIZE);
  const machine = new Set(doc.machine_translated || []);
  const rows = slice.map(([n, a, sec, inSec, text, tid, grades]) => {
    const norm = normalizeArabic(text);
    return {
      book: b.code, hadith_no: n, arabic_no: a != null ? String(a) : null, section_no: sec, in_section_no: inSec,
      text_ar: text, text_norm: norm, text_key: arabicKeys(norm),
      text_id: tid || null, text_id_norm: tid ? normalizeIndo(tid) : null, id_machine: !!tid && machine.has(n), grades: sql.json((grades || []).filter((g) => !/alba+ni/i.test(g?.name || ''))),
    };
  });
  // kelompok kecil agar setiap perintah cepat selesai, juga di basis data paket gratis
  for (let k = 0; k < rows.length; k += 250) {
    await sql`
      insert into hadiths ${sql(rows.slice(k, k + 250))}
      on conflict (book, hadith_no) do update set
        arabic_no = excluded.arabic_no, section_no = excluded.section_no, in_section_no = excluded.in_section_no,
        text_ar = excluded.text_ar, text_norm = excluded.text_norm, text_key = excluded.text_key, -- terjemahan mesin yang dibuat lewat dashboard tidak dihapus oleh berkas data yang belum memuatnya
        text_id = case when excluded.text_id is null and hadiths.id_machine then hadiths.text_id else excluded.text_id end,
        text_id_norm = case when excluded.text_id is null and hadiths.id_machine then hadiths.text_id_norm else excluded.text_id_norm end,
        id_machine = case when excluded.text_id is null then hadiths.id_machine else excluded.id_machine end, grades = excluded.grades, updated_at = now()
      where hadiths.status = 'imported'`;
  }
  return { code: b.code, rows: rows.length, skipped: 0, total: items.length, parts, part: part ?? 0 };
}
