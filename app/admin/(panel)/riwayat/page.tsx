'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, fmtDate, ACTION_LABEL, FIELD_LABEL, fieldValue } from '@/components/admin/api';

interface Rev { id: string; action: string; created_at: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; hadith_id: string; user_name: string | null; short_name: string; hadith_no: string }

export default function History() {
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Rev[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { setItems(null); api<{ items: Rev[] }>('/api/admin/revisions?page=' + page).then((d) => setItems(d.items)).catch((e) => setErr(e.message)); }, [page]);
  return (
    <>
      <h1>Riwayat perubahan</h1>
      <p className="adm-sub">Semua suntingan tercatat. Untuk mengembalikan perubahan, buka hadisnya lalu pilih revisi di panel kanan.</p>
      {err && <div className="msg err">{err}</div>}
      <div className="panel">
        {!items ? <p className="empty-s">Memuat…</p> : !items.length ? <p className="empty-s">Belum ada perubahan.</p> : items.map((r) => (
          <div className="rev" key={r.id}>
            <div className="rev-h">
              <span><Link href={'/admin/hadis/' + r.hadith_id}><b>{r.short_name} {r.hadith_no}</b></Link> · {ACTION_LABEL[r.action] || r.action} oleh {r.user_name || '—'}</span>
              <span className="hint">{fmtDate(r.created_at)}</span>
            </div>
            {r.after && (
              <details>
                <summary>{Object.keys(r.after).map((k) => FIELD_LABEL[k] || k).join(', ')}</summary>
                <div className="diffbox">
                  {Object.keys(r.after).map((k) => (
                    <div key={k}><div className="k">{FIELD_LABEL[k] || k}</div>
                      {r.before && <div className="old" dir={k === 'text_ar' ? 'rtl' : undefined}>{fieldValue(k, r.before[k])}</div>}
                      <div className="new" dir={k === 'text_ar' ? 'rtl' : undefined}>{fieldValue(k, r.after![k])}</div></div>
                  ))}
                </div>
              </details>
            )}
          </div>
        ))}
      </div>
      <div className="pager">
        <button className="b sec sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Lebih baru</button>
        <button className="b sec sm" disabled={!items || items.length < 50} onClick={() => setPage(page + 1)}>Lebih lama →</button>
      </div>
    </>
  );
}
