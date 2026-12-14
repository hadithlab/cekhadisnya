// Logika impor dari fawazahmed0/hadith-api — dipakai oleh `npm run seed` dan tombol impor di /setup & dashboard.
import { normalizeArabic, arabicKeys } from './text/arabic.mjs';
import { normalizeIndo } from './text/indo.mjs';

const BASES = [
  'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1',
  'https://raw.githubusercontent.com/fawazahmed0/hadith-api/1',
];

export const BOOKS = [
  { code: 'bukhari',  name_id: 'Sahih al-Bukhari',     short_name: 'al-Bukhari',  name_ar: 'صحيح البخاري',        is_sahih: true },
  { code: 'muslim',   name_id: 'Sahih Muslim',         short_name: 'Muslim',      name_ar: 'صحيح مسلم',           is_sahih: true,
    // Terjemahan Indonesia Sahih Muslim di dataset bergeser dari nomor Arabnya di beberapa tempat (lihat spesifikasi §6.5).
    translation_enabled: false },
  { code: 'abudawud', name_id: 'Sunan Abu Dawud',      short_name: 'Abu Dawud',   name_ar: 'سنن أبي داود' },
  { code: 'tirmidhi', name_id: "Jami' at-Tirmidzi",    short_name: 'at-Tirmidzi', name_ar: 'جامع الترمذي' },
  { code: 'nasai',    name_id: "Sunan an-Nasa'i",      short_name: "an-Nasa'i",   name_ar: 'سنن النسائي' },
  { code: 'ibnmajah', name_id: 'Sunan Ibnu Majah',     short_name: 'Ibnu Majah',  name_ar: 'سنن ابن ماجه' },
  { code: 'malik',    name_id: "Muwaththa' Malik",     short_name: 'Malik',       name_ar: 'موطأ مالك' },
  { code: 'nawawi',   name_id: "Arba'in an-Nawawi",    short_name: 'an-Nawawi',   name_ar: 'الأربعون النووية' },
  { code: 'qudsi',    name_id: '40 Hadis Qudsi',       short_name: 'Hadis Qudsi', name_ar: 'الأحاديث القدسية' },
  { code: 'dehlawi',  name_id: '40 Hadis ad-Dihlawi',  short_name: 'ad-Dihlawi',  name_ar: 'أربعون الدهلوي' },
];

// Nama bab Indonesia awal (sisanya bisa diisi lewat dashboard › Kitab)
const SECTION_ID = {
  'bukhari:1': "Kitab Bad' al-Wahy", 'bukhari:2': 'Kitab al-Iman', 'bukhari:3': "Kitab al-'Ilm", 'bukhari:4': "Kitab al-Wudhu'",
  'bukhari:8': 'Kitab ash-Shalat', 'bukhari:24': 'Kitab az-Zakat', 'bukhari:30': 'Kitab ash-Shaum', 'bukhari:25': 'Kitab al-Hajj',
  'bukhari:49': "Kitab al-'Itq", 'bukhari:63': 'Kitab Manaqib al-Anshar', 'bukhari:67': 'Kitab an-Nikah', 'bukhari:78': 'Kitab al-Adab',
  'bukhari:83': 'Kitab al-Aiman wa an-Nudzur', 'bukhari:90': 'Kitab al-Hiyal',
  'muslim:1': 'Kitab al-Iman', 'muslim:33': 'Kitab al-Imarah', 'abudawud:13': 'Kitab ath-Thalaq', 'abudawud:43': 'Kitab al-Adab',
  'nasai:1': 'Kitab ath-Thaharah', 'nasai:27': 'Kitab ath-Thalaq', 'nasai:35': "Kitab al-Muzara'ah", 'nasai:39': "Kitab al-Bai'ah",
  'tirmidhi:22': "Kitab Fadha'il al-Jihad", 'tirmidhi:27': 'Kitab al-Birr wa ash-Shilah', 'tirmidhi:36': 'Kitab az-Zuhd',
  'ibnmajah:36': 'Kitab al-Fitan', 'ibnmajah:37': 'Kitab az-Zuhd',
};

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


let indexCache = null;
/** Daftar edisi + metadata (bab, derajat). Disimpan sementara di memori agar impor per kitab tidak mengunduh ulang. */
export async function loadIndex() {
  if (indexCache && Date.now() - indexCache.at < 30 * 60_000) return indexCache;
  const [editions, info] = await Promise.all([getJson('editions'), getJson('info')]);
  indexCache = { editions, info, at: Date.now() };
  return indexCache;
}

const bookCache = new Map();
/** Unduh teks Arab + terjemahan satu kitab, disimpan sementara agar impor per potongan tidak mengunduh ulang. */
async function loadBookData(b, eds) {
  const hit = bookCache.get(b.code);
  if (hit && Date.now() - hit.at < 15 * 60_000) return hit;
  const [araJson, indJson] = await Promise.all([
    getJson(`editions/ara-${b.code}`),
    eds.includes(`ind-${b.code}`) ? getJson(`editions/ind-${b.code}`) : Promise.resolve(null),
  ]);
  const ind = {};
  for (const h of indJson?.hadiths || []) ind[h.hadithnumber] = clean(h.text);
  const items = araJson.hadiths.filter((h) => clean(h.text));
  const data = { items, ind, skipped: araJson.hadiths.length - items.length, at: Date.now() };
  bookCache.set(b.code, data);
  return data;
}

export const PART_SIZE = 1000;

/**
 * Impor satu kitab, atau satu potongan kitab (opts.part, mulai 0; PART_SIZE hadis per potongan).
 * Aman diulang: hadis yang statusnya bukan 'imported' (sudah disunting) tidak ditimpa.
 * Mengembalikan { code, rows, skipped, total, parts, part }.
 */
export async function importBook(sql, code, index, opts = {}) {
  const i = BOOKS.findIndex((b) => b.code === code);
  if (i < 0) throw new Error('Kitab tidak dikenal: ' + code);
  const b = BOOKS[i];
  const { editions, info } = index || (await loadIndex());
  const eds = (editions[b.code]?.collection || []).map((c) => c.name);
  if (!eds.includes(`ara-${b.code}`)) throw new Error(`ara-${b.code} tidak ada di dataset`);
  const part = Number.isInteger(opts.part) ? opts.part : null;

  if (part === null || part === 0) {
    await sql`
      insert into books (code, name_id, short_name, name_ar, sort_order, translation_enabled, source, is_sahih)
      values (${b.code}, ${b.name_id}, ${b.short_name}, ${b.name_ar}, ${i + 1}, ${b.translation_enabled ?? true}, 'hadith-api', ${!!b.is_sahih})
      on conflict (code) do nothing`;
    const secs = info[b.code]?.metadata?.sections || {};
    const secRows = Object.entries(secs)
      .filter(([k, v]) => v && Number.isFinite(+k))
      .map(([k, v]) => ({ book: b.code, section_no: +k, name_en: v, name_id: SECTION_ID[`${b.code}:${k}`] || null }));
    if (secRows.length) {
      await sql`
        insert into sections ${sql(secRows)}
        on conflict (book, section_no) do update set name_en = excluded.name_en,
          name_id = coalesce(sections.name_id, excluded.name_id)`;
    }
  }

  const { items, ind, skipped } = await loadBookData(b, eds);
  const parts = Math.max(1, Math.ceil(items.length / PART_SIZE));
  const slice = part === null ? items : items.slice(part * PART_SIZE, (part + 1) * PART_SIZE);
  const grades = {};
  for (const h of info[b.code]?.hadiths || []) grades[h.hadithnumber] = h.grades || [];

  const rows = slice.map((h) => {
    const text = clean(h.text);
    const tid = ind[h.hadithnumber] || null;
    const norm = normalizeArabic(text);
    return {
      book: b.code, hadith_no: h.hadithnumber, arabic_no: h.arabicnumber != null ? String(h.arabicnumber) : null,
      section_no: h.reference?.book ?? null, in_section_no: h.reference?.hadith ?? null,
      text_ar: text, text_norm: norm, text_key: arabicKeys(norm),
      text_id: tid, text_id_norm: tid ? normalizeIndo(tid) : null,
      grades: sql.json(grades[h.hadithnumber] || []),
    };
  });
  // kelompok kecil agar setiap perintah cepat selesai, juga di basis data paket gratis
  for (let k = 0; k < rows.length; k += 250) {
    await sql`
      insert into hadiths ${sql(rows.slice(k, k + 250))}
      on conflict (book, hadith_no) do update set
        arabic_no = excluded.arabic_no, section_no = excluded.section_no, in_section_no = excluded.in_section_no,
        text_ar = excluded.text_ar, text_norm = excluded.text_norm, text_key = excluded.text_key, text_id = excluded.text_id,
        text_id_norm = excluded.text_id_norm, grades = excluded.grades, updated_at = now()
      where hadiths.status = 'imported'`;
  }
  return { code: b.code, rows: rows.length, skipped: part === null || part === 0 ? skipped : 0, total: items.length, parts, part: part ?? 0 };
}
