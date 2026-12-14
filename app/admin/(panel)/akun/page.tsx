'use client';

import { useState } from 'react';
import { api } from '@/components/admin/api';

export default function Account() {
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null);
    if (f.newPassword !== f.confirm) { setMsg({ kind: 'err', text: 'Konfirmasi sandi baru tidak sama.' }); return; }
    try { await api('/api/admin/account', { method: 'PUT', body: f }); setF({ currentPassword: '', newPassword: '', confirm: '' }); setMsg({ kind: 'ok', text: 'Sandi berhasil diganti.' }); }
    catch (err) { setMsg({ kind: 'err', text: (err as Error).message }); }
  };
  return (
    <>
      <h1>Akun saya</h1>
      <p className="adm-sub">Ganti sandi masuk dashboard.</p>
      <form className="panel stack" style={{ maxWidth: 440 }} onSubmit={submit}>
        {msg && <div className={'msg ' + msg.kind}>{msg.text}</div>}
        <div className="fld"><label htmlFor="c">Sandi saat ini</label><input id="c" className="inp" type="password" autoComplete="current-password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} /></div>
        <div className="fld"><label htmlFor="n">Sandi baru (minimal 10 karakter)</label><input id="n" className="inp" type="password" autoComplete="new-password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} /></div>
        <div className="fld"><label htmlFor="k">Ulangi sandi baru</label><input id="k" className="inp" type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} /></div>
        <div><button className="b pri">Ganti sandi</button></div>
      </form>
    </>
  );
}
