'use client';

import { useEffect, useState } from 'react';
import { api, fmtDate } from '@/components/admin/api';

interface U { id: number; email: string; name: string; role: 'admin' | 'editor'; active: boolean; last_login: string | null; edits: number }

export default function Users() {
  const [users, setUsers] = useState<U[] | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [nu, setNu] = useState({ email: '', name: '', role: 'editor', password: '' });
  const load = () => api<{ users: U[] }>('/api/admin/users').then((d) => setUsers(d.users)).catch((e) => setMsg({ kind: 'err', text: e.message }));
  useEffect(() => { load(); }, []);
  const act = async (fn: () => Promise<unknown>, ok: string) => { setMsg(null); try { await fn(); setMsg({ kind: 'ok', text: ok }); load(); } catch (e) { setMsg({ kind: 'err', text: (e as Error).message }); } };
  return (
    <>
      <h1>Pengguna</h1>
      <p className="adm-sub"><b>Editor</b> bisa menyunting hadis dan nama bab. <b>Admin</b> juga bisa mengatur kitab dan pengguna.</p>
      {msg && <div className={'msg ' + msg.kind} style={{ marginBottom: 14 }}>{msg.text}</div>}
      <div className="panel" style={{ padding: 0, marginBottom: 20 }}>
        {!users ? <p className="empty-s">Memuat…</p> : (
          <div className="tbl-wrap"><table className="t">
            <thead><tr><th>Nama</th><th>Peran</th><th>Suntingan</th><th>Terakhir masuk</th><th>Tindakan</th></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.id}>
                <td><b>{u.name}</b><div className="hint">{u.email}</div>{!u.active && <span className="pill-s st-hidden">Nonaktif</span>}</td>
                <td>
                  <select className="sel" aria-label={`Peran ${u.name}`} value={u.role} onChange={(e) => act(() => api(`/api/admin/users/${u.id}`, { method: 'PUT', body: { role: e.target.value } }), 'Peran diperbarui.')}>
                    <option value="editor">Editor</option><option value="admin">Admin</option>
                  </select>
                </td>
                <td>{u.edits}</td>
                <td className="hint">{fmtDate(u.last_login)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="b sec sm" onClick={() => { const pw = prompt(`Sandi baru untuk ${u.name} (minimal 10 karakter):`); if (pw) act(() => api(`/api/admin/users/${u.id}`, { method: 'PUT', body: { password: pw } }), 'Sandi diatur ulang. Sampaikan sandi baru ke yang bersangkutan.'); }}>Atur ulang sandi</button>{' '}
                  <button className={'b sm ' + (u.active ? 'dan' : 'sec')} onClick={() => act(() => api(`/api/admin/users/${u.id}`, { method: 'PUT', body: { active: !u.active } }), u.active ? 'Akun dinonaktifkan.' : 'Akun diaktifkan lagi.')}>{u.active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                </td>
              </tr>))}</tbody>
          </table></div>
        )}
      </div>
      <form className="panel stack" style={{ maxWidth: 620 }} onSubmit={(e) => { e.preventDefault(); act(() => api('/api/admin/users', { method: 'POST', body: nu }).then(() => setNu({ email: '', name: '', role: 'editor', password: '' })), 'Pengguna ditambahkan.'); }}>
        <h2 style={{ margin: 0 }}>Tambah pengguna</h2>
        <div className="row2">
          <div className="fld"><label htmlFor="un">Nama</label><input id="un" className="inp" value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} /></div>
          <div className="fld"><label htmlFor="ue">Email</label><input id="ue" className="inp" type="email" value={nu.email} onChange={(e) => setNu({ ...nu, email: e.target.value })} /></div>
          <div className="fld"><label htmlFor="ur">Peran</label><select id="ur" className="sel" value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value })}><option value="editor">Editor</option><option value="admin">Admin</option></select></div>
          <div className="fld"><label htmlFor="up">Sandi awal</label><input id="up" className="inp" type="text" autoComplete="off" value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} /></div>
        </div>
        <span className="hint">Minta pengguna baru mengganti sandinya di menu Akun saya setelah masuk pertama kali.</span>
        <div><button className="b pri">Tambah pengguna</button></div>
      </form>
    </>
  );
}
