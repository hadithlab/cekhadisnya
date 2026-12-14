'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/components/admin/api';
import ImportPanel from '@/components/admin/ImportPanel';
import TranslatePanel from '@/components/admin/TranslatePanel';

interface Book { code: string; name_id: string; short_name: string; name_ar: string; sort_order: number; translation_enabled: boolean; source: string; is_sahih: boolean; total: number; sections: number; sections_named: number }

export default function Books() {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [nb, setNb] = useState({ code: '', name_id: '', short_name: '', name_ar: '', sort_order: '20', is_sahih: false });
  const load = () => api<{ books: Book[] }>('/api/admin/books').then((d) => setBooks(d.books)).catch((e) => setMsg({ kind: 'err', text: e.message }));
  useEffect(() => { load(); }, []);
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null);
    try {
      await api('/api/admin/books', { method: 'POST', body: { ...nb, sort_order: Number(nb.sort_order) } });
      setNb({ code: '', name_id: '', short_name: '', name_ar: '', sort_order: '20', is_sahih: false });
      setMsg({ kind: 'ok', text: 'Kitab ditambahkan. Sekarang Anda bisa menambah hadisnya lewat Data hadis › Tambah hadis.' }); load();
    } catch (err) { setMsg({ kind: 'err', text: (err as Error).message }); }
  };
  return (
    <>
      <h1>Kitab & bab</h1>
      <p className="adm-sub">Atur nama kitab, urutan tampil, terjemahan, dan nama bab dalam bahasa Indonesia.</p>
      {msg && <div className={'msg ' + msg.kind} style={{ marginBottom: 14 }}>{msg.text}</div>}
      <div className="panel" style={{ padding: 0, marginBottom: 20 }}>
        {!books ? <p className="empty-s">Memuat…</p> : (
          <div className="tbl-wrap"><table className="t">
            <thead><tr><th>Urutan</th><th>Kitab</th><th>Hadis</th><th>Nama bab Indonesia</th><th>Terjemahan</th><th>Sumber</th></tr></thead>
            <tbody>{books.map((b) => (
              <tr key={b.code} className="click" onClick={() => (location.href = '/admin/kitab/' + b.code)}>
                <td>{b.sort_order}</td>
                <td><Link href={'/admin/kitab/' + b.code} onClick={(e) => e.stopPropagation()}><b>{b.name_id}</b></Link><div className="hint">{b.code} · {b.short_name}</div></td>
                <td>{b.total.toLocaleString('id-ID')}</td>
                <td>{b.sections_named} / {b.sections}</td>
                <td>{b.translation_enabled ? <span className="pill-s st-verified">Tampil</span> : <span className="pill-s st-edited">Dinonaktifkan</span>}</td>
                <td className="hint">{b.source === 'manual' ? 'Ditambahkan manual' : b.source}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </div>
      <div className="panel stack" style={{ marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>Impor data bawaan</h2>
        <ImportPanel onDone={load} />
        <TranslatePanel />
      </div>
      <form className="panel stack" onSubmit={add} style={{ maxWidth: 720 }}>
        <h2 style={{ margin: 0 }}>Tambah kitab baru</h2>
        <p className="hint" style={{ margin: 0 }}>Untuk kitab di luar dataset, mis. al-Mustadrak al-Hakim atau Sunan al-Baihaqi. Hanya admin yang bisa menambah kitab.</p>
        <div className="row2">
          <div className="fld"><label htmlFor="c">Kode (untuk tautan)</label><input id="c" className="inp" placeholder="hakim" value={nb.code} onChange={(e) => setNb({ ...nb, code: e.target.value })} /></div>
          <div className="fld"><label htmlFor="n">Nama kitab</label><input id="n" className="inp" placeholder="al-Mustadrak" value={nb.name_id} onChange={(e) => setNb({ ...nb, name_id: e.target.value })} /></div>
          <div className="fld"><label htmlFor="s">Nama singkat (untuk “HR. …”)</label><input id="s" className="inp" placeholder="al-Hakim" value={nb.short_name} onChange={(e) => setNb({ ...nb, short_name: e.target.value })} /></div>
          <div className="fld"><label htmlFor="a">Nama Arab</label><input id="a" className="inp" dir="rtl" placeholder="المستدرك" value={nb.name_ar} onChange={(e) => setNb({ ...nb, name_ar: e.target.value })} /></div>
          <div className="fld"><label htmlFor="o">Urutan</label><input id="o" className="inp" inputMode="numeric" value={nb.sort_order} onChange={(e) => setNb({ ...nb, sort_order: e.target.value })} /></div>
        </div>
        <label className="chk"><input type="checkbox" checked={nb.is_sahih} onChange={(e) => setNb({ ...nb, is_sahih: e.target.checked })} />Kitab Sahih (derajat tidak wajib dicantumkan)</label>
        <div><button className="b pri">Tambah kitab</button></div>
      </form>
    </>
  );
}
