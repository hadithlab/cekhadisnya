'use client';

/** fetch JSON untuk dashboard: melempar Error berisi pesan dari server; 401 → kembali ke halaman masuk. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers: opts.body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: 'no-store',
  });
  if (res.status === 401) { window.location.href = '/admin/masuk?lanjut=' + encodeURIComponent(location.pathname + location.search); throw new Error('Sesi berakhir.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.error) throw new Error(data.error);
    if (res.status === 504) throw new Error('Server melewati batas waktu (504).');
    if (res.status === 413) throw new Error('Data terlalu besar untuk server (413).');
    throw new Error(`Galat server ${res.status}.`);
  }
  return data as T;
}

export const fmtDate = (s: string | Date | null) =>
  s ? new Date(s).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–';

export const STATUS_LABEL: Record<string, string> = { imported: 'Impor', edited: 'Disunting', verified: 'Terverifikasi' };
export const ACTION_LABEL: Record<string, string> = { create: 'Dibuat', edit: 'Disunting', hide: 'Disembunyikan', restore: 'Ditampilkan lagi', revert: 'Dikembalikan' };
export const FIELD_LABEL: Record<string, string> = {
  hadith_no: 'Nomor hadis', arabic_no: 'Nomor Arab', section_no: 'Bab', in_section_no: 'Nomor dalam bab', text_ar: 'Teks Arab',
  text_id: 'Terjemahan', id_checked: 'Terjemahan diperiksa', grades: 'Derajat', notes: 'Catatan', status: 'Status', hidden: 'Disembunyikan',
};
export function fieldValue(k: string, v: unknown) {
  if (v == null || v === '') return '(kosong)';
  if (k === 'grades' && Array.isArray(v)) return v.length ? v.map((g: { name: string; grade: string }) => `${g.name}: ${g.grade}`).join('\n') : '(tidak ada)';
  if (k === 'status') return STATUS_LABEL[String(v)] || String(v);
  if (typeof v === 'boolean') return v ? 'Ya' : 'Tidak';
  return String(v);
}
