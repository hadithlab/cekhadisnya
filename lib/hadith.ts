// Bentuk data hadis yang dikirim ke peramban.
export interface Grade { name: string; grade: string }
export interface HadithRow {
  id: string; book: string; hadith_no: string; arabic_no: string | null; section_no: number | null; in_section_no: number | null;
  text_ar: string; text_id: string | null; grades: Grade[]; book_name: string; book_short: string; book_ar: string;
  is_sahih: boolean; sort_order?: number; section_en: string | null; section_id: string | null; show_translation: boolean; id_machine?: boolean;
}

export function displayNo(hadithNo: string, arabicNo: string | null) {
  const n = Math.floor(parseFloat(hadithNo));
  const a = arabicNo ? Math.floor(parseFloat(arabicNo)) : NaN;
  const clean = (s: string) => s.replace(/\.0+$/, '');
  if (isNaN(a)) return { main: clean(hadithNo), alt: '' };
  return a !== n ? { main: String(a), alt: 'No. dataset: ' + clean(hadithNo) } : { main: clean(arabicNo!), alt: '' };
}

export function sectionName(r: Pick<HadithRow, 'section_id' | 'section_en' | 'section_no'>) {
  return r.section_id || r.section_en || (r.section_no ? 'Kitab ke-' + r.section_no : '');
}

// Kitab kumpulan (tanpa sanad sendiri): dirujuk dengan nama kitabnya, bukan «HR. …».
const COMPILATIONS = new Set(['nawawi', 'qudsi', 'dehlawi', 'riyadhus', 'bulughul', 'misykat']);

// Derajat dari al-Albani tidak ditampilkan (keputusan redaksi), termasuk bila masih tersisa di basis data lama.
export const isExcludedGrader = (name: string) => /alba+ni/i.test((name || '').replace(/[^a-z]/gi, ''));

export function toPublic(r: HadithRow) {
  const no = displayNo(r.hadith_no, r.arabic_no);
  const section = sectionName(r);
  return {
    id: r.id, book: r.book, bookName: r.book_name, bookShort: r.book_short, bookAr: r.book_ar, isSahih: r.is_sahih,
    hadithNo: r.hadith_no.replace(/\.0+$/, ''), no: no.main, altNo: no.alt, sectionNo: r.section_no, inSectionNo: r.in_section_no,
    section, textAr: r.text_ar, textId: r.show_translation ? r.text_id : null, textIdMachine: !!(r.show_translation && r.text_id && r.id_machine), grades: (r.grades || []).filter((g) => !isExcludedGrader(g.name)),
    citation: `${COMPILATIONS.has(r.book) ? r.book_name : 'HR. ' + r.book_short}, no. ${no.main}${section ? ', ' + section : ''}.`,
  };
}
export type PublicHadith = ReturnType<typeof toPublic>;

export const HADITH_COLS = `h.id::text as id, h.book, h.hadith_no::text as hadith_no, h.arabic_no, h.section_no, h.in_section_no,
  h.text_ar, h.text_id, h.grades, b.name_id as book_name, b.short_name as book_short, b.name_ar as book_ar, b.is_sahih, b.sort_order,
  s.name_en as section_en, s.name_id as section_id, (b.translation_enabled or h.id_checked) as show_translation, (h.id_machine and not h.id_checked) as id_machine`;
export const HADITH_FROM = `hadiths h join books b on b.code = h.book left join sections s on s.book = h.book and s.section_no = h.section_no`;

/** Urutkan hasil: skor (dibulatkan 2 desimal), lalu kitab induk lebih dulu (urutan kitab), lalu nomor. */
export function rankResults<T extends { id: string; score: number; hadithNo: string }>(results: T[], rows: Pick<HadithRow, 'id' | 'sort_order'>[]) {
  const ord = new Map(rows.map((r) => [r.id, r.sort_order ?? 100]));
  return results.sort((a, b) => Math.round(b.score * 100) - Math.round(a.score * 100)
    || (ord.get(a.id) ?? 100) - (ord.get(b.id) ?? 100) || parseFloat(a.hadithNo) - parseFloat(b.hadithNo));
}
