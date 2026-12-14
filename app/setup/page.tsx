'use client';

import { useCallback, useEffect, useState } from 'react';
import '../admin/admin.css';
import ImportPanel from '@/components/admin/ImportPanel';

interface Status { db: 'missing' | 'error' | 'ok'; message?: string; schema?: boolean; users?: boolean; books?: { code: string; total: number }[]; ocr?: boolean }

export default function Setup() {
  const [st, setSt] = useState<Status | null>(null);
  const [code, setCode] = useState('');
  const [admin, setAdmin] = useState({ name: '', email: '', password: '' });
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [createdAdmin, setCreatedAdmin] = useState(false);
  const [imported, setImported] = useState(false);

  const load = useCallback(() => fetch('/api/setup/status', { cache: 'no-store' }).then((r) => r.json()).then(setSt).catch(() => setSt({ db: 'error', message: 'Server tidak menjawab.' })), []);
  useEffect(() => { load(); }, [load]);

  const post = async (url: string, body: unknown) => {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'Gagal.');
      return true;
    } catch (e) { setMsg({ kind: 'err', text: (e as Error).message }); return false; }
    finally { setBusy(false); }
  };

  const step = !st || st.db !== 'ok' ? 0 : !st.schema ? 1 : !st.users && !createdAdmin ? 2 : 3;
  // fungsi biasa (bukan komponen) agar isian tidak kehilangan fokus saat mengetik
  const stepBox = (n: number, title: string, children: React.ReactNode) => (
    <div className="panel stack" style={{ opacity: step < n ? 0.5 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, background: step > n ? 'var(--primary)' : step === n ? 'var(--p1, #EAF1E5)' : '#EEE', color: step > n ? '#fff' : 'var(--primary)' }}>{step > n ? '✓' : n}</span>
        <h2 style={{ margin: 0, fontSize: 17 }}>{title}</h2>
      </div>
      {step === n && children}
    </div>
  );

  return (
    <div className="setup-page">
      <div style={{ width: '100%', maxWidth: 620, display: 'flex', flexDirection: 'column', gap: 14, padding: '20px 0 60px' }}>
        <div>
          <img src="/brand/logo-mark.svg" alt="" width={48} height={48} style={{ display: 'block', marginBottom: 12 }} />
          <h1 style={{ margin: 0, fontSize: 26 }}>Setup cekhadisnya</h1>
          <p className="adm-sub" style={{ margin: '4px 0 0' }}>Tiga langkah, semuanya dari halaman ini.</p>
        </div>

        {!st && <p className="adm-sub">Memeriksa koneksi basis data…</p>}
        {st?.db === 'missing' && (
          <div className="msg err">Alamat basis data belum diisi. Di Vercel, buka <b>Settings › Environment Variables</b>, tambahkan <code>DATABASE_URL</code> berisi alamat <b>Transaction pooler</b> dari Supabase, lalu klik <b>Redeploy</b>. Setelah itu muat ulang halaman ini.</div>
        )}
        {st?.db === 'error' && (
          <div className="msg err">Tidak bisa terhubung ke basis data. Periksa kembali <code>DATABASE_URL</code> (terutama sandinya), lalu Redeploy.<br /><span className="hint">{st.message}</span></div>
        )}
        {msg && <div className={'msg ' + msg.kind} role="alert">{msg.text}</div>}

        {st?.db === 'ok' && st.users && !createdAdmin && st.schema ? (
          <div className="panel stack">
            <h2 style={{ margin: 0 }}>Setup sudah selesai</h2>
            <p className="hint" style={{ margin: 0 }}>Akun admin sudah ada. Untuk mengimpor atau memperbarui kitab, masuk ke dashboard lalu buka <b>Kitab & bab</b>.</p>
            <div style={{ display: 'flex', gap: 10 }}><a className="b pri" href="/admin">Ke dashboard</a><a className="b sec" href="/">Buka situs</a></div>
          </div>
        ) : st?.db === 'ok' && (
          <>
            {stepBox(1, 'Siapkan basis data', <>
              <p className="hint" style={{ margin: 0 }}>Masukkan <b>sandi basis data Supabase</b> Anda (sandi yang Anda buat saat membuat proyek Supabase). Sandi ini hanya dipakai untuk memastikan yang melakukan setup adalah Anda.</p>
              <form style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }} onSubmit={async (e) => { e.preventDefault(); if (await post('/api/setup/init', { code })) load(); }}>
                <input className="inp" style={{ flex: '1 1 240px' }} type="password" autoComplete="off" aria-label="Sandi basis data" placeholder="Sandi basis data" value={code} onChange={(e) => setCode(e.target.value)} />
                <button className="b pri" disabled={busy || !code}>{busy ? 'Menyiapkan…' : 'Siapkan tabel'}</button>
              </form>
            </>)}

            {stepBox(2, 'Buat akun admin', <>
              <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await post('/api/setup/admin', { code, ...admin })) { setCreatedAdmin(true); load(); } }}>
                {!code && <div className="fld"><label htmlFor="sc">Sandi basis data</label><input id="sc" className="inp" type="password" value={code} onChange={(e) => setCode(e.target.value)} /></div>}
                <div className="row2">
                  <div className="fld"><label htmlFor="an">Nama</label><input id="an" className="inp" value={admin.name} onChange={(e) => setAdmin({ ...admin, name: e.target.value })} /></div>
                  <div className="fld"><label htmlFor="ae">Email</label><input id="ae" className="inp" type="email" autoComplete="username" value={admin.email} onChange={(e) => setAdmin({ ...admin, email: e.target.value })} /></div>
                </div>
                <div className="fld"><label htmlFor="ap">Sandi dashboard (minimal 10 karakter)</label><input id="ap" className="inp" type="password" autoComplete="new-password" value={admin.password} onChange={(e) => setAdmin({ ...admin, password: e.target.value })} /></div>
                <div><button className="b pri" disabled={busy}>{busy ? 'Membuat…' : 'Buat akun admin'}</button></div>
              </form>
            </>)}

            {stepBox(3, 'Impor data hadis', <>
              <p className="hint" style={{ margin: 0 }}>Memasukkan 17 kitab dari berkas data bawaan aplikasi (tanpa mengunduh dari internet) ke basis data. Butuh sekitar 1–3 menit; biarkan halaman ini terbuka.</p>
              <ImportPanel compact onDone={() => setImported(true)} />
            </>)}

            {(imported || (st.books && st.books.length >= 10)) && (
              <div className="panel stack">
                <h2 style={{ margin: 0 }}>Selesai</h2>
                {!st.ocr && <div className="msg warn">Fitur unggah screenshot belum aktif karena kunci OCR belum diisi. Tambahkan <code>GEMINI_API_KEY</code> (atau <code>ANTHROPIC_API_KEY</code>) di Vercel, lalu Redeploy. Pencarian dengan mengetik teks sudah bisa dipakai.</div>}
                <div style={{ display: 'flex', gap: 10 }}><a className="b pri" href="/">Buka situs</a><a className="b sec" href="/admin">Ke dashboard</a></div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
