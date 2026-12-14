'use client';

import { useState } from 'react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(d.error || 'Gagal masuk.'); setBusy(false); return; }
    const next = new URLSearchParams(location.search).get('lanjut');
    window.location.href = next && next.startsWith('/admin') ? next : '/admin';
  };
  return (
    <div className="login">
      <form className="panel" onSubmit={submit}>
        <div>
          <img src="/brand/logo-mark.svg" alt="" width={48} height={48} style={{ display: 'block', marginBottom: 12 }} />
          <h1 style={{ fontSize: 22, margin: 0 }}>Dashboard cekhadisnya</h1>
          <p className="adm-sub" style={{ margin: '4px 0 0' }}>Masuk untuk menyunting data hadis.</p>
        </div>
        {err && <div className="msg err" role="alert">{err}</div>}
        <div className="fld"><label htmlFor="em">Email</label><input id="em" className="inp" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="fld"><label htmlFor="pw">Sandi</label><input id="pw" className="inp" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <button className="b pri" style={{ justifyContent: 'center', height: 44 }} disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
        <a href="/" className="hint" style={{ textAlign: 'center' }}>← Kembali ke situs</a>
        <a href="/setup" className="hint" style={{ textAlign: 'center' }}>Baru memasang aplikasi ini? Buka halaman setup</a>
      </form>
    </div>
  );
}
