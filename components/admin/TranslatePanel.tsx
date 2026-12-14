'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from './api';

interface B { code: string; name_id: string; total: number; missing: number; machine: number }

/**
 * Terjemahan mesin (Gemini) untuk hadis yang belum berterjemahan, langsung ke basis data, lalu bisa diunduh
 * sebagai berkas data/hadith/<kitab>.json.gz untuk diunggah ke GitHub.
 */
export default function TranslatePanel() {
  const [books, setBooks] = useState<B[]>([]);
  const [ready, setReady] = useState(true);
  const [model, setModel] = useState('');
  const [book, setBook] = useState('');
  const [run, setRun] = useState(false);
  const [log, setLog] = useState('');
  const [done, setDone] = useState(0);
  const [dl, setDl] = useState('');
  const stop = useRef(false);
  const load = () => api<{ books: B[]; ready: boolean; model: string }>('/api/admin/translate').then((d) => {
    setBooks(d.books); setReady(d.ready); setModel(d.model);
    setBook((cur) => cur || d.books.find((b) => b.missing > 0 && ['ibnhibban', 'ibnkhuzaimah', 'awsath'].includes(b.code))?.code || d.books.find((b) => b.missing > 0)?.code || '');
  }).catch((e) => setLog(e.message));
  useEffect(() => { load(); }, []);
  const cur = books.find((b) => b.code === book);

  // tiga permintaan berjalan bersamaan; masing-masing menerjemahkan ±6.000 huruf
  async function start() {
    if (!book) return;
    stop.current = false; setRun(true); setDone(0); setLog('Memulai…');
    const skip: number[] = [];
    let remaining = cur?.missing ?? 0, errors = 0, total = 0;
    const SLOTS = 3;
    const worker = async (slot: number) => {
      while (!stop.current) {
        try {
          const r = await api<{ done: number; failed?: number[]; remaining: number }>('/api/admin/translate', { method: 'POST', body: { book, skip, slot, slots: SLOTS } });
          if (r.failed?.length) skip.push(...r.failed);
          total += r.done; remaining = r.remaining; errors = 0;
          setDone(total); setLog(`${total.toLocaleString('id-ID')} hadis diterjemahkan · sisa ${remaining.toLocaleString('id-ID')}`);
          if (!r.remaining || (!r.done && !r.failed?.length)) break;   // bagian ini selesai
        } catch (e) {
          errors++;
          setLog(`Galat: ${(e as Error).message} — mencoba lagi…`);
          if (errors >= 5) { stop.current = true; setLog(`Berhenti setelah 5 galat berturut-turut: ${(e as Error).message}`); break; }
          await new Promise((res) => setTimeout(res, 5000 * errors));
        }
      }
    };
    await Promise.all(Array.from({ length: SLOTS }, (_, i) => worker(i)));
    setRun(false); load();
  }

  // susun berkas data/hadith/<kitab>.json.gz di peramban (per 2.000 hadis), lalu unduh
  async function download(code: string) {
    setDl(code);
    try {
      const doc: { book: string; source: string; license: string; translation_source: string; sections: Record<string, string>; hadiths: unknown[]; machine_translated: number[] } =
        { book: code, source: 'cekhadisnya (ekspor dari basis data)', license: 'lihat data/hadith/README.md', translation_source: `terjemahan mesin (${model}) untuk nomor di machine_translated`, sections: {}, hadiths: [], machine_translated: [] };
      for (let from = 0; ; from += 2000) {
        const r = await api<{ total: number; sections: Record<string, string>; hadiths: unknown[]; machine: number[] }>(`/api/admin/data/${code}?dari=${from}&jumlah=2000`);
        if (from === 0) doc.sections = r.sections;
        doc.hadiths.push(...r.hadiths); doc.machine_translated.push(...r.machine);
        if (from + 2000 >= r.total) break;
      }
      const gz = await new Response(new Blob([JSON.stringify(doc)]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
      const a = document.createElement('a'); a.href = URL.createObjectURL(gz); a.download = `${code}.json.gz`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (e) { setLog((e as Error).message); } finally { setDl(''); }
  }

  return (
    <div className="card" style={{ padding: 20, marginTop: 18 }}>
      <h2 style={{ margin: 0 }}>Terjemahan otomatis (AI)</h2>
      <p className="hint" style={{ marginTop: 6 }}>
        Menerjemahkan hadis yang belum berterjemahan dengan Gemini ({model || '…'}), memakai kunci yang sama dengan OCR. Hasilnya langsung tampil di situs
        dengan catatan <b>&quot;Terjemahan mesin (AI), belum diperiksa editor&quot;</b> sampai editor menyunting atau mencentangnya
        (cari lewat Data hadis › Terjemahan: <i>Terjemahan mesin belum diperiksa</i>). Pemakaian API Gemini ditagihkan ke akun Google Anda.
      </p>
      {!ready && <div style={{ marginBottom: 12, padding: "10px 12px", borderRadius: 10, background: "#FFF6E0", color: "#7A5B12" }}>GEMINI_API_KEY belum diisi di Environment Variables server. Isi dulu, lalu deploy ulang.</div>}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="sel" value={book} onChange={(e) => setBook(e.target.value)} disabled={run} aria-label="Kitab">
          {books.map((b) => <option key={b.code} value={b.code}>{b.name_id} — {b.missing.toLocaleString('id-ID')} belum diterjemahkan</option>)}
        </select>
        {!run
          ? <button className="btn primary" disabled={!ready || !cur?.missing} onClick={start}>Mulai terjemahkan</button>
          : <button className="btn ghost" onClick={() => { stop.current = true; setLog('Menghentikan setelah permintaan yang sedang berjalan…'); }}>Hentikan</button>}
      </div>
      {cur && cur.total > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ height: 8, borderRadius: 99, background: '#E6EBE4', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${Math.round(100 * (cur.total - Math.max(0, cur.missing - done)) / cur.total)}%`, background: 'var(--primary,#4D7854)', transition: 'width .4s' }} />
          </div>
          <p className="hint" style={{ margin: '6px 0 0' }}>{log || `${(cur.total - cur.missing).toLocaleString('id-ID')} dari ${cur.total.toLocaleString('id-ID')} hadis sudah berterjemahan.`} Halaman ini boleh ditutup kapan saja; lanjutkan dengan menekan Mulai lagi.</p>
        </div>
      )}
      <h3 style={{ margin: '20px 0 6px', fontSize: 15 }}>Simpan ke GitHub</h3>
      <p className="hint" style={{ marginTop: 0 }}>Unduh berkas data kitab (berisi terjemahan terbaru dari basis data), lalu unggah ke folder <code>data/hadith</code> di repositori GitHub agar ikut tersimpan di sana.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {books.filter((b) => b.total > 0 && b.total - b.missing > 0).map((b) => (
          <button key={b.code} className="btn ghost" style={{ height: 36, fontSize: 13 }} disabled={!!dl} onClick={() => download(b.code)}>
            {dl === b.code ? 'Menyiapkan…' : `${b.code}.json.gz`}
          </button>
        ))}
      </div>
    </div>
  );
}
