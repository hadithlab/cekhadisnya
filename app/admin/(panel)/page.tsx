'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, fmtDate, ACTION_LABEL } from '@/components/admin/api';

interface BookStat { code: string; name_id: string; translation_enabled: boolean; total: number; edited: number; verified: number; hidden: number; no_translation: number; id_checked: number }
interface Recent { id: string; action: string; created_at: string; hadith_id: string; user_name: string | null; short_name: string; hadith_no: string }

export default function Overview() {
  const [d, setD] = useState<{ books: BookStat[]; recent: Recent[] } | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api<{ books: BookStat[]; recent: Recent[] }>('/api/admin/stats').then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <div className="msg err">{err}</div>;
  if (!d) return <p className="adm-sub">Memuat…</p>;
  const sum = (k: keyof BookStat) => d.books.reduce((a, b) => a + Number(b[k] || 0), 0);
  return (
    <>
      <h1>Ringkasan</h1>
      <p className="adm-sub">Data bawaan dari hadith-api, Maktabah Syamilah, hadith-json, dan terjemahan gadingnst; sudah ikut di dalam aplikasi (folder data/hadith). Hadis yang sudah disunting tidak akan ditimpa saat impor ulang.</p>
      <div className="grid-stats">
        <div className="stat"><b>{sum('total').toLocaleString('id-ID')}</b><span>hadis di {d.books.length} kitab</span></div>
        <div className="stat"><b>{sum('edited').toLocaleString('id-ID')}</b><span>disunting</span></div>
        <div className="stat"><b>{sum('verified').toLocaleString('id-ID')}</b><span>terverifikasi</span></div>
        <div className="stat"><b>{sum('no_translation').toLocaleString('id-ID')}</b><span>tanpa terjemahan</span></div>
        <div className="stat"><b>{sum('hidden').toLocaleString('id-ID')}</b><span>disembunyikan</span></div>
      </div>
      <div className="edit-grid">
        <div className="panel">
          <h2>Per kitab</h2>
          <div className="tbl-wrap">
            <table className="t">
              <thead><tr><th>Kitab</th><th>Hadis</th><th>Disunting</th><th>Terverifikasi</th><th>Tanpa terjemahan</th><th>Terjemahan</th></tr></thead>
              <tbody>
                {d.books.map((b) => (
                  <tr key={b.code} className="click" onClick={() => (location.href = `/admin/hadis?book=${b.code}`)}>
                    <td><b>{b.name_id}</b></td><td>{b.total.toLocaleString('id-ID')}</td><td>{b.edited}</td><td>{b.verified}</td>
                    <td>{b.no_translation.toLocaleString('id-ID')}</td>
                    <td>{b.translation_enabled ? <span className="pill-s st-verified">Tampil</span> : <span className="pill-s st-edited" title="Hanya terjemahan yang sudah dicentang 'diperiksa' yang tampil">Dinonaktifkan · {b.id_checked} diperiksa</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="panel">
          <h2>Perubahan terbaru</h2>
          {!d.recent.length && <p className="hint">Belum ada perubahan.</p>}
          {d.recent.map((r) => (
            <div className="rev" key={r.id}>
              <div className="rev-h"><Link href={`/admin/hadis/${r.hadith_id}`}><b>{r.short_name} {r.hadith_no}</b></Link><span className="hint">{fmtDate(r.created_at)}</span></div>
              <span className="hint">{ACTION_LABEL[r.action] || r.action} oleh {r.user_name || '—'}</span>
            </div>
          ))}
          <p style={{ margin: '10px 0 0' }}><Link href="/admin/riwayat" className="hint">Lihat semua riwayat →</Link></p>
        </div>
      </div>
    </>
  );
}
