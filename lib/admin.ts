import { currentUser, type User } from './auth';
import { fail, sameOrigin } from './http';
import { normalizeArabic, arabicKeys } from './text/arabic.mjs';
import { normalizeIndo } from './text/indo.mjs';

/** Pastikan permintaan berasal dari pengguna dashboard. Mengembalikan User atau Response galat. */
import { ensureSchema } from './migrate';

export async function guard(req: Request, opts: { admin?: boolean } = {}): Promise<User | Response> {
  await ensureSchema();
  if (req.method !== 'GET' && !sameOrigin(req)) return fail('Permintaan ditolak (asal tidak dikenal).', 403);
  const u = await currentUser();
  if (!u) return fail('Sesi berakhir. Silakan masuk lagi.', 401);
  if (opts.admin && u.role !== 'admin') return fail('Hanya admin yang boleh melakukan ini.', 403);
  return u;
}

export const EDITABLE = ['hadith_no', 'arabic_no', 'section_no', 'in_section_no', 'text_ar', 'text_id', 'id_checked', 'grades', 'notes', 'status', 'hidden'] as const;
export type Editable = (typeof EDITABLE)[number];

export interface HadithInput {
  hadith_no?: string | number; arabic_no?: string | null; section_no?: number | null; in_section_no?: number | null;
  text_ar?: string; text_id?: string | null; id_checked?: boolean; grades?: { name: string; grade: string }[];
  notes?: string | null; status?: 'imported' | 'edited' | 'verified'; hidden?: boolean;
}

const intOrNull = (v: unknown) => (v === '' || v == null ? null : Number.isInteger(Number(v)) ? Number(v) : NaN);

/** Validasi + bersihkan masukan. Mengembalikan pesan galat (string) atau objek kolom siap simpan. */
export function cleanInput(body: HadithInput, partial: boolean): string | Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (body.hadith_no !== undefined || !partial) {
    const n = String(body.hadith_no ?? '').trim();
    if (!/^\d+(\.\d+)?$/.test(n) || Number(n) <= 0) return 'Nomor hadis harus angka positif (boleh desimal, mis. 402.2).';
    out.hadith_no = n;
  }
  if (body.arabic_no !== undefined) {
    const a = (body.arabic_no ?? '').toString().trim();
    if (a && !/^\d+(\.\d+)?$/.test(a)) return 'Nomor Arab harus angka (boleh desimal).';
    out.arabic_no = a || null;
  }
  for (const k of ['section_no', 'in_section_no'] as const) {
    if (body[k] !== undefined) { const v = intOrNull(body[k]); if (Number.isNaN(v)) return 'Nomor bab harus bilangan bulat.'; out[k] = v; }
  }
  if (body.text_ar !== undefined || !partial) {
    const t = String(body.text_ar ?? '').replace(/\s+/g, ' ').trim();
    if (!/[ء-ي]/.test(t)) return 'Teks Arab wajib diisi.';
    if (t.length > 30000) return 'Teks Arab terlalu panjang.';
    out.text_ar = t; out.text_norm = normalizeArabic(t); out.text_key = arabicKeys(out.text_norm as string);
  }
  if (body.text_id !== undefined) {
    const t = (body.text_id ?? '').toString().replace(/\s+/g, ' ').trim();
    if (t.length > 40000) return 'Terjemahan terlalu panjang.';
    out.text_id = t || null; out.text_id_norm = t ? normalizeIndo(t) : null;
  }
  if (body.id_checked !== undefined) out.id_checked = !!body.id_checked;
  if (body.grades !== undefined) {
    if (!Array.isArray(body.grades)) return 'Format derajat tidak valid.';
    const g = body.grades.map((x) => ({ name: String(x?.name || '').trim(), grade: String(x?.grade || '').trim() })).filter((x) => x.name || x.grade);
    if (g.some((x) => !x.name || !x.grade)) return 'Setiap baris derajat perlu nama muhaqqiq dan derajatnya.';
    out.grades = g;
  }
  if (body.notes !== undefined) out.notes = (body.notes ?? '').toString().trim() || null;
  if (body.status !== undefined) {
    if (!['imported', 'edited', 'verified'].includes(body.status)) return 'Status tidak dikenal.';
    out.status = body.status;
  }
  if (body.hidden !== undefined) out.hidden = !!body.hidden;
  return out;
}

/** Ambil hanya kolom yang ditampilkan di riwayat revisi. */
export function snapshot(row: Record<string, unknown>) {
  const o: Record<string, unknown> = {};
  for (const k of EDITABLE) if (k in row) o[k] = row[k];
  return o;
}
