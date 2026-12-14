'use client';

import { useEffect, useState } from 'react';
import { api } from './api';

interface B { code: string; name: string; count: number; edited: number }
type St = 'idle' | 'run' | 'ok' | 'err';

/** Impor/perbarui kitab dari berkas data bawaan (data/hadith) satu per satu, dengan progres. */
export default function ImportPanel({ onDone, compact }: { onDone?: () => void; compact?: boolean }) {
  const [books, setBooks] = useState<B[]>([]);
  const [state, setState] = useState<Record<string, { st: St; msg?: string }>>({});
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState('');
  const load = () => api<{ books: B[] }>('/api/admin/import').then((d) => setBooks(d.books)).catch((e) => setDenied(e.message));
  useEffect(() => { load(); }, []);

  // impor per potongan (±1.000 hadis), tiap potongan dicoba ulang sampai 3 kali
  const runOne = async (code: string) => {
    let part = 0, parts = 1, rows = 0;
    while (part < parts) {
      setState((s) => ({ ...s, [code]: { st: 'run', msg: parts > 1 ? `bagian ${part + 1} dari ${parts}` : '' } }));
      let ok = false, lastErr = '';
      for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
        try {
          const r = await api<{ rows: number; parts: number }>('/api/admin/import', { method: 'POST', body: { book: code, part } });
          parts = r.parts; rows += r.rows; ok = true;
        } catch (e) {
          lastErr = (e as Error).message;
          if (attempt < 3) await new Promise((res) => setTimeout(res, 2000 * attempt));
        }
      }
      if (!ok) { setState((s) => ({ ...s, [code]: { st: 'err', msg: lastErr } })); return false; }
      part++;
    }
    setState((s) => ({ ...s, [code]: { st: 'ok', msg: `${rows.toLocaleString('id-ID')} hadis` } }));
    return true;
  };
  const runAll = async (onlyMissing: boolean) => {
    setBusy(true);
    for (const b of books) {
      if (onlyMissing && b.count > 0) continue;
      await runOne(b.code);
    }
    await load(); setBusy(false); onDone?.();
  };

  if (denied) return <p className="hint" style={{ margin: 0 }}>{denied}</p>;
  const done = books.filter((b) => b.count > 0 || state[b.code]?.st === 'ok').length;
  const missing = books.filter((b) => b.count === 0).length;
  return (
    <div className="stack">
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        {missing > 0
          ? <button className="b pri" disabled={busy || !books.length} onClick={() => runAll(true)}>{busy ? 'Mengimpor…' : `Impor ${missing === books.length ? 'semua' : missing} kitab`}</button>
          : <button className="b sec" disabled={busy} onClick={() => runAll(false)}>{busy ? 'Memperbarui…' : 'Impor ulang semua kitab'}</button>}
        <span className="hint">{done} dari {books.length || 10} kitab sudah masuk. {compact ? '' : 'Hadis yang sudah disunting tidak akan ditimpa.'}</span>
      </div>
      <div style={{ height: 8, borderRadius: 8, background: 'var(--line)', overflow: 'hidden' }} aria-hidden="true">
        <div style={{ height: '100%', width: `${books.length ? (done / books.length) * 100 : 0}%`, background: 'var(--primary)', transition: 'width .3s' }} />
      </div>
      <div className="tbl-wrap"><table className="t">
        <tbody>{books.map((b) => {
          const s = state[b.code];
          return (
            <tr key={b.code}>
              <td><b>{b.name}</b></td>
              <td className="hint">{s?.st === 'run' ? `Mengimpor… ${s.msg || ''}` : s?.st === 'ok' ? '✓ ' + s.msg : s?.st === 'err' ? '' : b.count ? `${b.count.toLocaleString('id-ID')} hadis${b.edited ? ` · ${b.edited} disunting` : ''}` : 'Belum diimpor'}
                {s?.st === 'err' && <span style={{ color: '#8A1F11' }}>{s.msg} — klik “Impor” untuk mengulang.</span>}</td>
              <td style={{ textAlign: 'right' }}><button className="b sec sm" disabled={busy || s?.st === 'run'} onClick={async () => { await runOne(b.code); load(); }}>{b.count ? 'Perbarui' : 'Impor'}</button></td>
            </tr>
          );
        })}</tbody>
      </table></div>
    </div>
  );
}
