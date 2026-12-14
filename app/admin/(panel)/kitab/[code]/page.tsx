'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { api } from '@/components/admin/api';

interface Book { code: string; name_id: string; short_name: string; name_ar: string; sort_order: number; translation_enabled: boolean; is_sahih: boolean; source: string }
interface Sec { section_no: number; name_en: string; name_id: string | null; total: number }

export default function BookPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [book, setBook] = useState<Book | null>(null);
  const [secs, setSecs] = useState<Sec[]>([]);
  const [origSecs, setOrigSecs] = useState<string>('[]');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [newSec, setNewSec] = useState({ section_no: '', name_id: '' });

  const load = async () => {
    const [b, s] = await Promise.all([api<{ books: Book[] }>('/api/admin/books'), api<{ sections: Sec[] }>(`/api/admin/books/${code}/sections`)]);
    setBook(b.books.find((x) => x.code === code) || null); setSecs(s.sections); setOrigSecs(JSON.stringify(s.sections));
  };
  useEffect(() => { load().catch((e) => setMsg({ kind: 'err', text: e.message })); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveBook = async () => {
    if (!book) return; setMsg(null);
    try { await api(`/api/admin/books/${code}`, { method: 'PUT', body: book }); setMsg({ kind: 'ok', text: 'Pengaturan kitab tersimpan.' }); }
    catch (e) { setMsg({ kind: 'err', text: (e as Error).message }); }
  };
  const saveSecs = async () => {
    setMsg(null);
    const before: Sec[] = JSON.parse(origSecs);
    const changed = secs.filter((s, i) => (s.name_id || '') !== (before[i]?.name_id || ''));
    try { const d = await api<{ saved: number }>(`/api/admin/books/${code}/sections`, { method: 'PUT', body: { sections: changed } }); setOrigSecs(JSON.stringify(secs)); setMsg({ kind: 'ok', text: `${d.saved} nama bab tersimpan.` }); }
    catch (e) { setMsg({ kind: 'err', text: (e as Error).message }); }
  };
  const addSec = async () => {
    if (!newSec.section_no) return;
    try { await api(`/api/admin/books/${code}/sections`, { method: 'PUT', body: { sections: [newSec] } }); setNewSec({ section_no: '', name_id: '' }); await load(); }
    catch (e) { setMsg({ kind: 'err', text: (e as Error).message }); }
  };

  if (!book) return msg ? <div className="msg err">{msg.text}</div> : <p className="adm-sub">Memuat…</p>;
  const secDirty = JSON.stringify(secs) !== origSecs;
  return (
    <>
      <p className="hint" style={{ margin: '0 0 6px' }}><Link href="/admin/kitab">← Kitab & bab</Link></p>
      <h1>{book.name_id}</h1>
      <p className="adm-sub"><Link href={'/admin/hadis?book=' + code}>Lihat hadis kitab ini →</Link></p>
      {msg && <div className={'msg ' + msg.kind} style={{ marginBottom: 14 }}>{msg.text}</div>}
      <div className="edit-grid">
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <h2 style={{ margin: 0 }}>Nama bab</h2>
            <button className="b pri sm" disabled={!secDirty} onClick={saveSecs}>Simpan nama bab</button>
          </div>
          <p className="hint" style={{ marginTop: 0 }}>Nama Indonesia dipakai di situs dan di rujukan (“HR. …, Kitab …”). Bila kosong, situs memakai nama Inggris dari dataset.</p>
          <div className="tbl-wrap"><table className="t">
            <thead><tr><th>No.</th><th>Nama dari dataset</th><th>Nama Indonesia</th><th>Hadis</th></tr></thead>
            <tbody>{secs.map((s, i) => (
              <tr key={s.section_no}>
                <td>{s.section_no}</td><td className="hint">{s.name_en}</td>
                <td><input className="inp" style={{ width: '100%' }} aria-label={`Nama Indonesia bab ${s.section_no}`} placeholder="mis. Kitab ash-Shalat" value={s.name_id || ''} onChange={(e) => setSecs(secs.map((x, j) => (j === i ? { ...x, name_id: e.target.value } : x)))} /></td>
                <td>{s.total}</td>
              </tr>))}
              <tr>
                <td><input className="inp" style={{ width: 70 }} aria-label="Nomor bab baru" placeholder="No." value={newSec.section_no} onChange={(e) => setNewSec({ ...newSec, section_no: e.target.value })} /></td>
                <td className="hint">Bab baru</td>
                <td><input className="inp" style={{ width: '100%' }} aria-label="Nama bab baru" placeholder="Nama bab" value={newSec.name_id} onChange={(e) => setNewSec({ ...newSec, name_id: e.target.value })} /></td>
                <td><button className="b sec sm" onClick={addSec}>Tambah</button></td>
              </tr>
            </tbody>
          </table></div>
        </div>
        <div className="edit-side">
          <div className="panel stack">
            <h2 style={{ margin: 0 }}>Pengaturan kitab</h2>
            <div className="fld"><label htmlFor="n">Nama kitab</label><input id="n" className="inp" value={book.name_id} onChange={(e) => setBook({ ...book, name_id: e.target.value })} /></div>
            <div className="fld"><label htmlFor="s">Nama singkat</label><input id="s" className="inp" value={book.short_name} onChange={(e) => setBook({ ...book, short_name: e.target.value })} /></div>
            <div className="fld"><label htmlFor="a">Nama Arab</label><input id="a" className="inp" dir="rtl" value={book.name_ar} onChange={(e) => setBook({ ...book, name_ar: e.target.value })} /></div>
            <div className="fld"><label htmlFor="o">Urutan tampil</label><input id="o" className="inp" inputMode="numeric" value={book.sort_order} onChange={(e) => setBook({ ...book, sort_order: Number(e.target.value) || 0 })} /></div>
            <label className="chk"><input type="checkbox" checked={book.translation_enabled} onChange={(e) => setBook({ ...book, translation_enabled: e.target.checked })} />Tampilkan & cari terjemahan Indonesia</label>
            <span className="hint">Matikan bila terjemahan kitab ini banyak yang tidak selaras. Hadis yang terjemahannya dicentang “sudah diperiksa” tetap tampil.</span>
            <label className="chk"><input type="checkbox" checked={book.is_sahih} onChange={(e) => setBook({ ...book, is_sahih: e.target.checked })} />Kitab Sahih</label>
            <button className="b pri" onClick={saveBook}>Simpan pengaturan</button>
            <span className="hint">Hanya admin yang bisa mengubah pengaturan kitab.</span>
          </div>
        </div>
      </div>
    </>
  );
}
