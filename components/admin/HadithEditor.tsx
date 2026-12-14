'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, fmtDate, STATUS_LABEL, ACTION_LABEL, FIELD_LABEL, fieldValue } from './api';

interface Grade { name: string; grade: string }
interface Form {
  book: string; hadith_no: string; arabic_no: string; section_no: string; in_section_no: string;
  text_ar: string; text_id: string; id_checked: boolean; grades: Grade[]; notes: string;
  status: 'imported' | 'edited' | 'verified'; hidden: boolean;
}
interface Revision { id: string; action: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null; created_at: string; user_name: string | null }
interface Section { section_no: number; name: string }
interface Book { code: string; name_id: string; translation_enabled: boolean }

const COMMON_GRADERS = ['Shuaib Al Arnaut', 'Zubair Ali Zai', 'Muhyiddin Abdul Hamid', 'Ahmad Muhammad Shakir'];
const EMPTY: Form = { book: '', hadith_no: '', arabic_no: '', section_no: '', in_section_no: '', text_ar: '', text_id: '', id_checked: false, grades: [], notes: '', status: 'edited', hidden: false };

function toForm(h: Record<string, unknown>): Form {
  const s = (v: unknown) => (v == null ? '' : String(v));
  return {
    book: s(h.book), hadith_no: s(h.hadith_no).replace(/\.0+$/, ''), arabic_no: s(h.arabic_no), section_no: s(h.section_no), in_section_no: s(h.in_section_no),
    text_ar: s(h.text_ar), text_id: s(h.text_id), id_checked: !!h.id_checked, grades: Array.isArray(h.grades) ? (h.grades as Grade[]) : [],
    notes: s(h.notes), status: (h.status as Form['status']) || 'imported', hidden: !!h.hidden,
  };
}

function payload(f: Form) {
  return {
    hadith_no: f.hadith_no, arabic_no: f.arabic_no || null, section_no: f.section_no === '' ? null : Number(f.section_no),
    in_section_no: f.in_section_no === '' ? null : Number(f.in_section_no), text_ar: f.text_ar, text_id: f.text_id || null,
    id_checked: f.id_checked, grades: f.grades.filter((g) => g.name.trim() || g.grade.trim()), notes: f.notes || null, status: f.status, hidden: f.hidden,
  };
}

export default function HadithEditor({ id, initialBook }: { id?: string; initialBook?: string }) {
  const isNew = !id;
  const [form, setForm] = useState<Form>({ ...EMPTY, book: initialBook || '' });
  const [orig, setOrig] = useState<Form | null>(null);
  const [meta, setMeta] = useState<{ book_name?: string; short_name?: string; translation_enabled?: boolean; id_machine?: boolean; updated_at?: string; updated_by_name?: string }>({});
  const [sections, setSections] = useState<Section[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err' | 'warn'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!isNew);

  const load = useCallback(async () => {
    if (!id) return;
    const d = await api<{ hadith: Record<string, unknown>; sections: Section[]; revisions: Revision[] }>(`/api/admin/hadiths/${id}`);
    const f = toForm(d.hadith);
    setForm(f); setOrig(f); setSections(d.sections); setRevisions(d.revisions);
    setMeta({ book_name: d.hadith.book_name as string, short_name: d.hadith.short_name as string, translation_enabled: d.hadith.translation_enabled as boolean, id_machine: !!d.hadith.id_machine, updated_at: d.hadith.updated_at as string, updated_by_name: d.hadith.updated_by_name as string });
    setLoading(false);
  }, [id]);

  useEffect(() => { load().catch((e) => { setMsg({ kind: 'err', text: e.message }); setLoading(false); }); }, [load]);
  useEffect(() => { api<{ books: Book[] }>('/api/admin/books').then((d) => setBooks(d.books)).catch(() => {}); }, []);
  useEffect(() => {
    if (!isNew || !form.book) return;
    api<{ sections: { section_no: number; name_en: string; name_id: string | null }[] }>(`/api/admin/books/${form.book}/sections`)
      .then((d) => setSections(d.sections.map((s) => ({ section_no: s.section_no, name: s.name_id || s.name_en })))).catch(() => {});
  }, [isNew, form.book]);

  const dirty = useMemo(() => (isNew ? !!(form.text_ar || form.hadith_no) : !!orig && JSON.stringify(payload(form)) !== JSON.stringify(payload(orig))), [form, orig, isNew]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const translationOff = isNew ? books.find((b) => b.code === form.book)?.translation_enabled === false : meta.translation_enabled === false;

  const save = useCallback(async () => {
    setSaving(true); setMsg(null);
    try {
      if (isNew) {
        if (!form.book) throw new Error('Pilih kitab dulu.');
        const d = await api<{ id: string }>('/api/admin/hadiths', { method: 'POST', body: { ...payload(form), book: form.book } });
        window.location.href = `/admin/hadis/${d.id}?baru=1`;
        return;
      }
      const d = await api<{ unchanged?: boolean }>(`/api/admin/hadiths/${id}`, { method: 'PUT', body: { ...payload(form), expected_updated_at: meta.updated_at } });
      await load();
      setMsg({ kind: 'ok', text: d.unchanged ? 'Tidak ada perubahan.' : 'Perubahan tersimpan. Pencarian di situs langsung memakai teks baru.' });
    } catch (e) { setMsg({ kind: 'err', text: (e as Error).message }); }
    finally { setSaving(false); }
  }, [form, id, isNew, load, meta.updated_at]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (dirty && !saving) save(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [dirty, saving, save]);

  useEffect(() => { if (new URLSearchParams(location.search).get('baru')) setMsg({ kind: 'ok', text: 'Hadis baru tersimpan.' }); }, []);

  const revert = async (r: Revision) => {
    if (dirty && !confirm('Ada perubahan yang belum disimpan dan akan hilang. Lanjutkan?')) return;
    if (!confirm('Kembalikan kolom yang diubah revisi ini ke nilai sebelumnya?')) return;
    try { await api(`/api/admin/hadiths/${id}/revert`, { method: 'POST', body: { revisionId: r.id } }); await load(); setMsg({ kind: 'ok', text: 'Revisi dikembalikan.' }); }
    catch (e) { setMsg({ kind: 'err', text: (e as Error).message }); }
  };

  if (loading) return <p className="adm-sub">Memuat…</p>;
  if (!isNew && !orig) return <div className="msg err">{msg?.text || 'Hadis tidak ditemukan.'}</div>;

  return (
    <>
      <p className="hint" style={{ margin: '0 0 6px' }}><Link href={'/admin/hadis' + (form.book ? '?book=' + form.book : '')}>← Data hadis</Link></p>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div>
          <h1>{isNew ? 'Tambah hadis' : `${meta.short_name} ${orig?.hadith_no}`}</h1>
          <p className="adm-sub">{isNew ? 'Untuk hadis yang belum ada di dataset, atau kitab tambahan.' : <>{meta.book_name} · terakhir diubah {fmtDate(meta.updated_at || null)}{meta.updated_by_name ? ' oleh ' + meta.updated_by_name : ''}</>}</p>
        </div>
        {!isNew && <a className="b sec" href={`/?h=${orig!.book}:${orig!.hadith_no}`} target="_blank" rel="noopener">Lihat di situs ↗</a>}
      </div>

      <div className="edit-grid">
        <div className="stack">
          {msg && <div className={'msg ' + msg.kind} role="status">{msg.text}</div>}
          <div className="panel stack">
            <div className="row2">
              {isNew && (
                <div className="fld"><label htmlFor="bk">Kitab</label>
                  <select id="bk" className="sel" value={form.book} onChange={(e) => set('book', e.target.value)}>
                    <option value="">Pilih kitab…</option>{books.map((b) => <option key={b.code} value={b.code}>{b.name_id}</option>)}
                  </select></div>
              )}
              <div className="fld"><label htmlFor="no">Nomor hadis</label><input id="no" className="inp" inputMode="decimal" value={form.hadith_no} onChange={(e) => set('hadith_no', e.target.value)} /></div>
              <div className="fld"><label htmlFor="ano">Nomor Arab</label><input id="ano" className="inp" inputMode="decimal" value={form.arabic_no} onChange={(e) => set('arabic_no', e.target.value)} placeholder="mis. 1907.01" /></div>
              <div className="fld"><label htmlFor="sec">Bab</label>
                <select id="sec" className="sel" value={form.section_no} onChange={(e) => set('section_no', e.target.value)}>
                  <option value="">—</option>
                  {sections.map((s) => <option key={s.section_no} value={s.section_no}>{s.section_no}. {s.name}</option>)}
                  {form.section_no && !sections.some((s) => String(s.section_no) === form.section_no) && <option value={form.section_no}>{form.section_no}</option>}
                </select></div>
              <div className="fld"><label htmlFor="isn">No. dalam bab</label><input id="isn" className="inp" inputMode="numeric" value={form.in_section_no} onChange={(e) => set('in_section_no', e.target.value)} /></div>
            </div>
            <p className="hint" style={{ margin: 0 }}>Nomor Arab adalah nomor yang biasa dikutip orang (untuk Sahih Muslim: penomoran Fu&apos;ad &apos;Abd al-Baqi). Situs menampilkannya sebagai nomor utama bila berbeda dari nomor hadis.</p>
          </div>

          <div className="panel stack">
            <div className="fld">
              <label htmlFor="ar">Teks Arab (berharakat, termasuk sanad)</label>
              <textarea id="ar" className="ta ar" rows={8} value={form.text_ar} onChange={(e) => set('text_ar', e.target.value)} />
              <span className="hint">Bentuk tanpa harakat untuk pencarian dibuat otomatis saat disimpan. Pisahkan sanad dan matan dengan tanda kutip (&quot;…&quot;) agar situs bisa membedakannya.</span>
            </div>
            <div className="fld">
              <label htmlFor="id">Terjemahan Indonesia</label>
              <textarea id="id" className="ta" rows={6} value={form.text_id} onChange={(e) => set('text_id', e.target.value)} />
              <span className="hint">Tulis nama perawi di dalam [kurung siku] agar tidak ikut dicocokkan saat orang mencari dengan bahasa Indonesia.</span>
            </div>
            {meta.id_machine && !form.id_checked && <div className="hint" style={{ color: '#7A5B12', marginBottom: 6 }}>Terjemahan ini dibuat mesin (AI). Periksa terhadap teks Arab, perbaiki bila perlu, lalu centang di bawah.</div>}
            <label className="chk"><input type="checkbox" checked={form.id_checked} onChange={(e) => set('id_checked', e.target.checked)} />Terjemahan ini sudah saya periksa kecocokannya dengan teks Arab</label>
            {translationOff && <div className="msg warn">Terjemahan kitab ini sedang dinonaktifkan di situs karena banyak yang tidak selaras dengan nomornya. Terjemahan hadis ini baru akan tampil dan bisa dicari setelah kotak di atas dicentang.</div>}
          </div>

          <div className="panel stack">
            <span className="lbl">Derajat menurut muhaqqiq</span>
            {form.grades.map((g, i) => (
              <div className="grade-row" key={i}>
                <input className="inp" aria-label="Nama muhaqqiq" placeholder="Nama muhaqqiq" list="graders" value={g.name} onChange={(e) => set('grades', form.grades.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <input className="inp" aria-label="Derajat" placeholder="mis. Sahih, Hasan, Da'if" value={g.grade} onChange={(e) => set('grades', form.grades.map((x, j) => (j === i ? { ...x, grade: e.target.value } : x)))} />
                <button type="button" className="b sec sm" style={{ height: 40, justifyContent: 'center' }} aria-label="Hapus baris" onClick={() => set('grades', form.grades.filter((_, j) => j !== i))}>×</button>
              </div>
            ))}
            <datalist id="graders">{COMMON_GRADERS.map((n) => <option key={n} value={n} />)}</datalist>
            <div><button type="button" className="b sec sm" onClick={() => set('grades', [...form.grades, { name: '', grade: '' }])}>+ Tambah derajat</button></div>
          </div>

          <div className="panel stack">
            <div className="fld"><label htmlFor="nt">Catatan editor (tidak tampil di situs)</label><textarea id="nt" className="ta" rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="mis. teks dicocokkan dengan cetakan Dar Thauq an-Najah" /></div>
          </div>

          <div className="savebar">
            <button className="b pri" disabled={saving || !dirty} onClick={save}>{saving ? 'Menyimpan…' : isNew ? 'Simpan hadis baru' : 'Simpan perubahan'}</button>
            {!isNew && dirty && <button className="b sec" onClick={() => orig && setForm(orig)}>Batalkan perubahan</button>}
            {dirty ? <span className="dirty">Ada perubahan yang belum disimpan · Ctrl+S untuk menyimpan</span> : !isNew && <span className="hint">Semua perubahan sudah tersimpan.</span>}
          </div>
        </div>

        <div className="edit-side">
          <div className="panel stack">
            <span className="lbl">Status data</span>
            <div className="seg" role="group" aria-label="Status">
              {(isNew ? ['edited', 'verified'] : ['imported', 'edited', 'verified']).map((s) => (
                <button key={s} type="button" aria-pressed={form.status === s} onClick={() => set('status', s as Form['status'])}>{STATUS_LABEL[s]}</button>
              ))}
            </div>
            <span className="hint"><b>Terverifikasi</b> berarti teks, nomor, dan derajat sudah dicocokkan dengan kitab cetak. Hadis yang statusnya bukan &quot;Impor&quot; tidak akan ditimpa saat data diimpor ulang.</span>
            <label className="chk"><input type="checkbox" checked={form.hidden} onChange={(e) => set('hidden', e.target.checked)} />Sembunyikan dari situs</label>
            <span className="hint">Untuk entri ganda atau rusak. Data tetap tersimpan dan bisa ditampilkan lagi.</span>
          </div>
          {!isNew && (
            <div className="panel">
              <span className="lbl">Riwayat perubahan</span>
              {!revisions.length && <p className="hint">Belum pernah diubah sejak diimpor.</p>}
              {revisions.map((r) => (
                <div className="rev" key={r.id}>
                  <div className="rev-h"><b>{ACTION_LABEL[r.action] || r.action}</b><span className="hint">{fmtDate(r.created_at)}</span></div>
                  <span className="hint">oleh {r.user_name || '—'} · {Object.keys(r.after || {}).map((k) => FIELD_LABEL[k] || k).join(', ')}</span>
                  {r.after && (
                    <details>
                      <summary>Lihat perubahan</summary>
                      <div className="diffbox">
                        {Object.keys(r.after).map((k) => (
                          <div key={k}>
                            <div className="k">{FIELD_LABEL[k] || k}</div>
                            {r.before && <div className="old" dir={k === 'text_ar' ? 'rtl' : undefined}>{fieldValue(k, r.before[k])}</div>}
                            <div className="new" dir={k === 'text_ar' ? 'rtl' : undefined}>{fieldValue(k, r.after![k])}</div>
                          </div>
                        ))}
                        {r.before && r.action !== 'create' && <button className="b sec sm" style={{ alignSelf: 'flex-start' }} onClick={() => revert(r)}>Kembalikan ke sebelum perubahan ini</button>}
                      </div>
                    </details>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
