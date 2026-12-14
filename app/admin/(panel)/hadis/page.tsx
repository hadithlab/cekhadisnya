'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { api, fmtDate, STATUS_LABEL } from '@/components/admin/api';

interface Item { id: string; book: string; short_name: string; hadith_no: string; arabic_no: string | null; section_no: number | null; text_ar: string; text_id: string | null; status: string; hidden: boolean; id_checked: boolean; id_machine?: boolean; grades_count: number; updated_at: string; translation_enabled: boolean }
interface Book { code: string; name_id: string }

function List() {
  const router = useRouter();
  const sp = useSearchParams();
  const [books, setBooks] = useState<Book[]>([]);
  const [data, setData] = useState<{ items: Item[]; total: number; page: number; pages: number } | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState(sp.get('q') || '');
  const qs = sp.toString();

  useEffect(() => { api<{ books: Book[] }>('/api/admin/books').then((d) => setBooks(d.books)).catch(() => {}); }, []);
  useEffect(() => {
    setData(null);
    api<{ items: Item[]; total: number; page: number; pages: number }>('/api/admin/hadiths?' + qs).then(setData).catch((e) => setErr(e.message));
  }, [qs]);

  const setParam = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v); else p.delete(k);
    if (k !== 'page') p.delete('page');
    router.push('/admin/hadis?' + p.toString());
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div><h1>Data hadis</h1><p className="adm-sub">Cari berdasarkan nomor, potongan teks Arab, atau kata dalam terjemahan.</p></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <a className="b sec" href={'/api/admin/export' + (sp.get('book') ? '?book=' + sp.get('book') : '')}>Ekspor suntingan (CSV)</a>
          <Link className="b pri" href={'/admin/hadis/baru' + (sp.get('book') ? '?book=' + sp.get('book') : '')}>+ Tambah hadis</Link>
        </div>
      </div>
      <form className="filters" onSubmit={(e) => { e.preventDefault(); setParam('q', q.trim()); }}>
        <select className="sel" aria-label="Kitab" value={sp.get('book') || ''} onChange={(e) => setParam('book', e.target.value)}>
          <option value="">Semua kitab</option>
          {books.map((b) => <option key={b.code} value={b.code}>{b.name_id}</option>)}
        </select>
        <input className="inp" style={{ flex: '1 1 220px' }} placeholder="Nomor, teks Arab, atau kata terjemahan…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari" />
        <button className="b pri">Cari</button>
        <select className="sel" aria-label="Status" value={sp.get('status') || ''} onChange={(e) => setParam('status', e.target.value)}>
          <option value="">Semua status</option><option value="imported">Impor</option><option value="edited">Disunting</option><option value="verified">Terverifikasi</option>
        </select>
        <select className="sel" aria-label="Terjemahan" value={sp.get('terjemahan') || ''} onChange={(e) => setParam('terjemahan', e.target.value)}>
          <option value="">Terjemahan: semua</option><option value="kosong">Belum ada terjemahan</option><option value="ada">Ada terjemahan</option><option value="belum-diperiksa">Perlu diperiksa (kitab dinonaktifkan)</option><option value="mesin">Terjemahan mesin (AI) belum diperiksa</option>
        </select>
        <select className="sel" aria-label="Tampilan" value={sp.get('tersembunyi') || ''} onChange={(e) => setParam('tersembunyi', e.target.value)}>
          <option value="">Yang tampil</option><option value="1">Yang disembunyikan</option><option value="semua">Semua</option>
        </select>
        <select className="sel" aria-label="Urutan" value={sp.get('urut') || ''} onChange={(e) => setParam('urut', e.target.value)}>
          <option value="">Urut: kitab & nomor</option><option value="terbaru">Urut: terakhir diubah</option>
        </select>
      </form>
      {err && <div className="msg err">{err}</div>}
      <div className="panel" style={{ padding: 0 }}>
        {!data ? <p className="empty-s">Memuat…</p> : !data.items.length ? <p className="empty-s">Tidak ada hadis yang cocok dengan saringan ini.</p> : (
          <div className="tbl-wrap">
            <table className="t">
              <thead><tr><th>Kitab · No.</th><th style={{ width: '55%' }}>Teks</th><th>Status</th><th>Diubah</th></tr></thead>
              <tbody>
                {data.items.map((h) => (
                  <tr key={h.id} className="click" onClick={() => router.push('/admin/hadis/' + h.id)}>
                    <td><Link href={'/admin/hadis/' + h.id} onClick={(e) => e.stopPropagation()}><b>{h.short_name} {h.hadith_no}</b></Link>
                      {h.arabic_no && h.arabic_no !== h.hadith_no && <div className="hint">No. Arab {h.arabic_no}</div>}
                      {h.section_no != null && <div className="hint">Bab {h.section_no}</div>}</td>
                    <td><div className="snip-ar">{h.text_ar}{h.text_ar.length >= 220 ? '…' : ''}</div>
                      <div className="snip-id">{h.text_id ? h.text_id + (h.text_id.length >= 200 ? '…' : '') : <i>Belum ada terjemahan</i>}</div></td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span className={'pill-s st-' + h.status}>{STATUS_LABEL[h.status]}</span>
                      {h.hidden && <div style={{ marginTop: 4 }}><span className="pill-s st-hidden">Disembunyikan</span></div>}
                      {h.id_machine && !h.id_checked && h.text_id && <div className="hint" style={{ marginTop: 4, color: '#7A5B12' }}>Terjemahan mesin (AI) — perlu diperiksa</div>}
                      {!h.translation_enabled && h.text_id && <div className="hint" style={{ marginTop: 4 }}>{h.id_checked ? 'Terjemahan diperiksa' : 'Terjemahan belum diperiksa'}</div>}
                    </td>
                    <td className="hint" style={{ whiteSpace: 'nowrap' }}>{fmtDate(h.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {data && data.pages > 1 && (
        <div className="pager">
          <span className="hint">{data.total.toLocaleString('id-ID')} hadis · halaman {data.page} dari {data.pages.toLocaleString('id-ID')}</span>
          <button className="b sec sm" disabled={data.page <= 1} onClick={() => setParam('page', String(data.page - 1))}>← Sebelumnya</button>
          <button className="b sec sm" disabled={data.page >= data.pages} onClick={() => setParam('page', String(data.page + 1))}>Berikutnya →</button>
        </div>
      )}
    </>
  );
}

export default function Page() { return <Suspense fallback={<p className="adm-sub">Memuat…</p>}><List /></Suspense>; }
