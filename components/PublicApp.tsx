'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PublicHadith } from '@/lib/hadith';
import ShareHadith from './ShareHadith';

// ---------- Tipe ----------
type Label = 'cocok' | 'mirip' | 'lemah';
type Result = PublicHadith & { score: number; label: Label; wStart: number; wEnd: number; missing: string[]; variants: string[]; hitWords?: number[] };
type Lang = 'ar' | 'id';
type View = 'home' | 'read' | 'results' | 'empty' | 'detail' | 'about' | 'books' | 'history';
interface BookInfo { code: string; name: string; short: string; name_ar: string; total: number; translation_enabled: boolean }
interface DetailState { h: PublicHadith; r?: Result; prev?: string | null; next?: string | null }

const EXAMPLES = [
  { label: 'Hadis niat', text: 'إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى' },
  { label: 'Agama itu nasihat', text: 'الدِّينُ النَّصِيحَةُ، قُلْنَا: لِمَنْ؟ قَالَ: لِلَّهِ وَلِكِتَابِهِ وَلِرَسُولِهِ وَلِأَئِمَّةِ الْمُسْلِمِينَ وَعَامَّتِهِمْ. رواه مسلم' },
  { label: 'Meninggalkan yang sia-sia', text: 'مِنْ حُسْنِ إِسْلَامِ الْمَرْءِ تَرْكُهُ مَا لَا يَعْنِيهِ' },
  { label: 'Indonesia: amal tergantung niat', text: 'amal tergantung niat' },
  { label: 'Indonesia: jangan marah', text: 'janganlah kamu marah' },
];
const TITLES: Record<View, string> = { home: 'cekhadisnya', read: 'Periksa teks', results: 'Hasil', empty: 'Hasil', detail: 'Detail hadis', about: 'Tentang', books: 'Kitab', history: 'Riwayat' };
const TABS: { v: View; label: string; icon: keyof typeof I }[] = [
  { v: 'home', label: 'Cari', icon: 'search' }, { v: 'books', label: 'Kitab', icon: 'books' }, { v: 'history', label: 'Riwayat', icon: 'clock' }, { v: 'about', label: 'Tentang', icon: 'info' },
];
const TAB_OF: Record<View, View> = { home: 'home', read: 'home', results: 'home', empty: 'home', detail: 'home', about: 'about', books: 'books', history: 'history' };
const PASTEL = ['bg1', 'bg2', 'bg3', 'bg4', 'bg5'];
// kitab penting yang belum ada di dataset awal; otomatis hilang dari daftar bila sudah ditambahkan lewat dashboard
const NOT_COVERED = [
  { key: 'hakim', label: 'al-Mustadrak al-Hakim' }, { key: 'ibnhibban', label: 'Shahih Ibnu Hibban' }, { key: 'ibnkhuzaimah', label: 'Shahih Ibnu Khuzaimah' },
  { key: 'baihaqi', label: 'Sunan al-Baihaqi' }, { key: 'thabarani', label: "al-Mu'jam al-Kabir ath-Thabarani" },
];
interface Recent { q: string; at: number; n: number }
const isArabic = (s: string) => (s.match(/[؀-ۿ]/g) || []).length >= (s.match(/[A-Za-z]/g) || []).length;

// ---------- Ikon ----------
const I = {
  share: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" /><path d="m16 6-4-4-4 4" /><path d="M12 2v13" /></svg>,
  back: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>,
  home: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m3 11 9-7 9 7" /><path d="M5 10v10h14V10" /></svg>,
  copy: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></svg>,
  logo: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F7F3EA" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h11v15H6a2 2 0 0 0-2 2z" /><path d="M4 20a2 2 0 0 0 2 2h11" /><circle cx="11.5" cy="10" r="3" /><path d="m13.7 12.2 2 2" /></svg>,
  image: <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1F4D3A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="9" cy="9" r="2" /><path d="m21 15-4.5-4.5L7 20" /></svg>,
  upload: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 16V4" /><path d="m6 10 6-6 6 6" /><path d="M4 20h16" /></svg>,
  camera: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  crop: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M18 22V8a2 2 0 0 0-2-2H2" /></svg>,
  search: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  ok: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>,
  info: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8h.01" /><path d="M11 12h1v5h1" /></svg>,
  warn: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /></svg>,
  books: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" /><path d="M8 7h7" /><path d="M8 11h5" /></svg>,
  clock: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  arrow: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>,
  sparkle: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></svg>,
  type: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7V5h16v2" /><path d="M12 5v14" /><path d="M9 19h6" /></svg>,
  book: <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#7A5C2B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z" /><path d="M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z" /></svg>,
};

// ---------- Bantuan tampilan ----------
function words(s: string | null | undefined) { return (s || '').split(/\s+/).filter(Boolean); }

function ArSnippet({ r }: { r: Result }) {
  const w = words(r.textAr);
  if (r.wStart < 0) return <>{w.slice(0, 18).join(' ')} …</>;
  const from = Math.max(0, r.wStart - 7), to = Math.min(w.length, r.wEnd + 7);
  return <>{from > 0 && '… '}{w.slice(from, r.wStart).join(' ')} <mark>{w.slice(r.wStart, r.wEnd + 1).join(' ')}</mark> {w.slice(r.wEnd + 1, to).join(' ')}{to < w.length && ' …'}</>;
}

function IdWords({ text, hits, from = 0, to }: { text: string; hits: Set<number>; from?: number; to?: number }) {
  const w = words(text);
  const end = to ?? w.length;
  const out: React.ReactNode[] = [];
  for (let i = from; i < end; i++) out.push(hits.has(i) ? <mark key={i}>{w[i]}</mark> : w[i], ' ');
  return <>{out}</>;
}

function IdSnippet({ r }: { r: Result }) {
  const w = words(r.textId);
  const from = Math.max(0, r.wStart - 10), to = Math.min(w.length, r.wEnd + 12, r.wStart + 45);
  return <>{from > 0 && '… '}<IdWords text={r.textId || ''} hits={new Set(r.hitWords || [])} from={from} to={to} />{to < w.length && '…'}</>;
}

function matnStart(textAr: string, n: number) {
  const w = words(textAr), qi = w.findIndex((x) => /["«“]/.test(x));
  const s = qi >= 0 ? qi : Math.max(0, w.length - n);
  return w.slice(s, s + n).join(' ').replace(/["«“]/g, '').trim() + (s + n < w.length ? ' …' : '');
}

function gradeShort(h: PublicHadith) {
  if (h.grades.length) return `${h.grades[0].grade} — ${h.grades[0].name}${h.grades.length > 1 ? ' +' + (h.grades.length - 1) : ''}`;
  return h.isSahih ? 'Derajat: tidak tercantum (kitab Sahih)' : 'Derajat: tidak tercantum';
}

async function downscale(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const max = 1600, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.85));
  } catch { return file; }
}

// ---------- Komponen utama ----------
// jumlah koleksi saat ini; dipakai sebelum daftar kitab selesai dimuat
const BOOK_COUNT = 20;

export default function PublicApp({ scope }: { scope?: string } = {}) {
  // scope = kode kitab: aplikasi berjalan sebagai halaman khusus satu kitab (/kitab/<kode>)
  const base = scope ? `/kitab/${scope}` : '/';
  const link = (book: string, no: string | number) => `${base}?h=${book}:${no}`;
  const [view, setView] = useState<View>('home');
  const [books, setBooks] = useState<BookInfo[]>([]);
  const [ocrReady, setOcrReady] = useState(true);
  const [homeText, setHomeText] = useState('');
  const [text, setText] = useState('');
  const [strip, setStrip] = useState(true);
  const [image, setImage] = useState<{ url: string; blob: Blob } | null>(null);
  const [ocr, setOcr] = useState<{ state: 'idle' | 'reading' | 'done' | 'error'; msg?: string }>({ state: 'idle' });
  const [cropping, setCropping] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [lang, setLang] = useState<Lang>('ar');
  const [results, setResults] = useState<Result[]>([]);
  const [filter, setFilter] = useState('all');
  const [showWeak, setShowWeak] = useState(false);
  const [limit, setLimit] = useState(6);
  const [detail, setDetail] = useState<DetailState | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [isTouch, setIsTouch] = useState(false);
  const [recent, setRecent] = useState<Recent[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const toastT = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((m: string) => {
    setToastMsg(m);
    if (toastT.current) clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToastMsg(''), 2600);
  }, []);

  // navigasi yang ikut tombol kembali peramban
  const go = useCallback((v: View, url?: string) => {
    setView(v);
    window.history.pushState({ view: v }, '', url ?? (v === 'detail' ? window.location.href : base));
    window.scrollTo(0, 0);
  }, [base]);

  useEffect(() => {
    setIsTouch(window.matchMedia('(pointer: coarse)').matches);
    try { setRecent(JSON.parse(localStorage.getItem('ih_recent') || '[]')); } catch { /* penyimpanan tidak tersedia */ }
    // daftar kitab: tampilkan salinan terakhir dulu (instan), lalu perbarui dari server
    try { const c = JSON.parse(localStorage.getItem('ih_books') || 'null'); if (c?.books?.length) { setBooks(c.books); setOcrReady(!!c.ocr); } } catch { /* abaikan */ }
    fetch('/api/books').then((r) => r.json()).then((d) => {
      if (!d.books?.length) return;
      setBooks(d.books); setOcrReady(!!d.ocr);
      try { localStorage.setItem('ih_books', JSON.stringify({ books: d.books, ocr: !!d.ocr })); } catch { /* abaikan */ }
    }).catch(() => {});
    window.history.replaceState({ view: 'home' }, '', window.location.href);
    const onPop = (e: PopStateEvent) => setView((e.state?.view as View) || 'home');
    window.addEventListener('popstate', onPop);
    const lihat = new URLSearchParams(window.location.search).get('lihat') as View | null;
    if (lihat && ['books', 'history', 'about'].includes(lihat)) { setView(lihat); window.history.replaceState({ view: lihat }, '', '/'); }
    const h = new URLSearchParams(window.location.search).get('h');
    if (h && /^[a-z0-9_-]+:\d+(\.\d+)?$/.test(h)) {
      const [b, n] = h.split(':');
      openByNumber(b, n, false).then((ok) => { if (ok) { setView('detail'); window.history.replaceState({ view: 'detail' }, '', window.location.href); } });
    }
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Unggah & OCR ----------
  const runOcr = useCallback(async (blob: Blob) => {
    setOcr({ state: 'reading' }); setText('');
    try {
      const fd = new FormData();
      fd.append('image', new File([blob], 'gambar.jpg', { type: blob.type || 'image/jpeg' }));
      const res = await fetch('/api/ocr', { method: 'POST', body: fd });
      const d = await res.json();
      if (!res.ok) { setOcr({ state: 'error', msg: d.error || 'Gagal membaca gambar.' }); return; }
      setText(d.text); setOcr({ state: 'done' });
    } catch { setOcr({ state: 'error', msg: 'Koneksi terputus saat membaca gambar. Coba lagi.' }); }
  }, []);

  const handleFile = useCallback(async (file?: File | null) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) { toast('Format harus JPG, PNG, atau WebP'); return; }
    if (file.size > 15 * 1024 * 1024) { toast('Gambar terlalu besar'); return; }
    const blob = await downscale(file);
    if (blob.size > 5 * 1024 * 1024) { toast('Gambar lebih dari 5 MB'); return; }
    if (image) URL.revokeObjectURL(image.url);
    setImage({ url: URL.createObjectURL(blob), blob });
    setCropping(false);
    go('read');
    if (ocrReady) runOcr(blob);
    else setOcr({ state: 'error', msg: 'Pembacaan gambar belum diaktifkan di server ini. Ketik atau tempel teks hadisnya di kotak di bawah.' });
  }, [go, image, ocrReady, runOcr, toast]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (view !== 'home') return;
      const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
      if (item) { e.preventDefault(); handleFile(item.getAsFile()); }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [view, handleFile]);

  const openBookTab = (code: string) => { window.open(`/kitab/${code}`, '_blank', 'noopener'); };
  const scopeBook = scope ? books.find((b) => b.code === scope) : undefined;
  useEffect(() => { if (scopeBook) document.title = `${scopeBook.name} — cekhadisnya`; }, [scopeBook]);
  // nomor → buka hadis; selain itu → cari teks Arab/Indonesia di kitab ini
  const scopedSubmit = (raw: string) => {
    const q = raw.trim();
    if (!q) { toast('Isi nomor hadis, teks Arab, atau terjemahan'); return; }
    const num = q.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    if (scope && /^\d+(\.\d+)?$/.test(num)) { openByNumber(scope, num, true, true); return; }
    setText(q); setImage(null); setOcr({ state: 'idle' }); runSearch(q);
  };

  const openText = (t: string) => { setImage(null); setOcr({ state: 'idle' }); setText(t); go('read'); };

  // ---------- Pencarian ----------
  const runSearch = useCallback(async (raw: string) => {
    const q = raw.trim();
    if (!q) { toast('Teks masih kosong'); return; }
    setSearching(true);
    try {
      const res = await fetch('/api/search', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: q, strip, ...(scope ? { books: [scope] } : {}) }) });
      const d = await res.json();
      if (!res.ok) { toast(d.error || 'Pencarian gagal'); return; }
      setQuery(q); setLang(d.lang); setResults(d.results || []);
      setFilter('all'); setShowWeak(false); setLimit(6);
      const strong = (d.results || []).filter((r: Result) => r.label !== 'lemah');
      setRecent((cur) => {
        const next = [{ q, at: Date.now(), n: strong.length }, ...cur.filter((x) => x.q !== q)].slice(0, 30);
        try { localStorage.setItem('ih_recent', JSON.stringify(next)); } catch { /* abaikan */ }
        return next;
      });
      go(strong.length ? 'results' : 'empty');
    } catch { toast('Koneksi terputus. Coba lagi.'); }
    finally { setSearching(false); }
  }, [go, strip, toast, scope]);

  const visible = useMemo(() => results.filter((r) => showWeak || r.label !== 'lemah'), [results, showWeak]);
  const byBook = useMemo(() => {
    const m: Record<string, number> = {};
    visible.forEach((r) => { m[r.book] = (m[r.book] || 0) + 1; });
    return m;
  }, [visible]);
  const bookOrder = useMemo(() => {
    const order = books.map((b) => b.code);
    return (c: string) => { const i = order.indexOf(c); return i < 0 ? 999 : i; };
  }, [books]);
  const list = useMemo(() => visible.filter((r) => filter === 'all' || r.book === filter)
    .sort((a, b) => Number(b.label === 'cocok') - Number(a.label === 'cocok') || bookOrder(a.book) - bookOrder(b.book) || b.score - a.score), [visible, filter, bookOrder]);
  const resultBooks = Object.keys(byBook).sort((a, b) => bookOrder(a) - bookOrder(b));

  // ---------- Detail ----------
  async function openByNumber(book: string, no: string, push = true, display = false) {
    try {
      const res = await fetch(`/api/hadith/${book}/${no}${display ? '?nomor=tampil' : ''}`);
      if (!res.ok) { toast('Hadis tidak ditemukan'); return false; }
      const d = await res.json();
      setDetail({ h: d.hadith, prev: d.prev, next: d.next });
      if (push) go('detail', link(book, d.hadith.hadithNo));
      else window.scrollTo(0, 0);
      return true;
    } catch { toast('Koneksi terputus'); return false; }
  }
  const openDetail = (r: Result) => {
    setDetail({ h: r, r });
    go('detail', link(r.book, r.hadithNo));
    fetch(`/api/hadith/${r.book}/${r.hadithNo}`).then((x) => x.json()).then((d) => setDetail((cur) => cur && cur.h.id === r.id ? { ...cur, prev: d.prev, next: d.next } : cur)).catch(() => {});
  };

  const copy = async (s: string, msg = 'Rujukan disalin') => {
    try { await navigator.clipboard.writeText(s); toast(msg); } catch { toast(s); }
  };

  const back = () => window.history.back();
  const home = () => { setView('home'); window.history.pushState({ view: 'home' }, '', base); window.scrollTo(0, 0); };

  // hanya dihitung setelah daftar kitab termuat, agar tidak sempat menampilkan kitab yang sebenarnya sudah ada
  const notCovered = books.length ? NOT_COVERED.filter((n) => !books.some((b) => b.code.includes(n.key) || b.name.toLowerCase().includes(n.key))) : [];
  const qIsLatin = query && !isArabic(query);
  const textIsLatin = !!text.trim() && !isArabic(text);

  // ---------- Render ----------
  const tab = TAB_OF[view];
  const isTop = view === 'home' || view === 'books' || view === 'history' || view === 'about';
  const pickFile = () => fileRef.current?.click();
  const goTab = (v: View) => { if (scope && v !== 'home') { window.location.href = `/?lihat=${v}`; return; } if (v === 'home') home(); else go(v); };
  return (
    <div className="app">
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr" tabIndex={-1} aria-hidden="true" onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }} />
      <header className="bar">
        <div className="bar-in wrap">
          {!isTop && <button className="iconbtn" aria-label="Kembali" onClick={back} style={{ marginLeft: -10 }}>{I.back}</button>}
          <div className="bar-title">
            {view === 'home' && <small>{scope ? 'Cari di kitab' : 'Assalamu\'alaikum'}</small>}
            {view === 'home' ? (scope ? <b>{scopeBook?.short || scopeBook?.name || 'Kitab'}</b> : <b className="wordmark"><span>cek</span>hadisnya</b>) : <b>{TITLES[view]}</b>}
          </div>
          <span className="spacer" />
          <nav className="topnav" aria-label="Menu utama">
            {TABS.map((t) => <button key={t.v} aria-current={tab === t.v ? 'page' : undefined} onClick={() => goTab(t.v)}>{t.label}</button>)}
          </nav>
          <button className="iconbtn" aria-label="Coba contoh pencarian" onClick={() => openText(EXAMPLES[Math.floor(Math.random() * 3)].text)}>{I.sparkle}</button>
          <button className="logo-btn" aria-label="cekhadisnya — beranda" onClick={() => { if (scope) window.location.href = '/'; else goTab('home'); }}><img src="/brand/logo-mark.svg" alt="" width={38} height={38} /></button>
        </div>
      </header>

      <main className="wrap">
        {view === 'home' && scope && (
          <section className="view" data-view="home">
            <div className="v-hero">
              <form className="hero" onSubmit={(e) => { e.preventDefault(); scopedSubmit(homeText); }}>
                <p className="ar-kicker">{scopeBook?.name_ar || ''}</p>
                <h2>{scopeBook?.name || 'Memuat kitab…'}</h2>
                <p>{scopeBook ? `${scopeBook.total.toLocaleString('id-ID')} hadis. ` : ''}Ketik nomor hadis untuk langsung membukanya, atau teks Arab maupun terjemahan Indonesia untuk mencari hanya di kitab ini.</p>
                <div className="sbar">
                  <label className="sbox">
                    {I.search}
                    <input aria-label="Nomor atau teks hadis" className={homeText.trim() && isArabic(homeText) ? 'isar' : ''} dir={homeText.trim() && isArabic(homeText) ? 'rtl' : 'ltr'}
                      placeholder="1 / إنما الأعمال… / niat" value={homeText} onChange={(e) => setHomeText(e.target.value)} autoFocus />
                    <button className="go" aria-label="Cari" disabled={searching}>{searching ? <span className="spinner" /> : I.arrow}</button>
                  </label>
                  <button type="button" className="sq" aria-label="Unggah screenshot" onClick={pickFile}>{I.camera}</button>
                </div>
              </form>
            </div>
            <div className="card scope-tips">
              <b>Tiga cara mencari</b>
              <ul>
                <li><strong>Nomor</strong>, mis. <code>1</code>, langsung membuka hadisnya.{scope === 'muslim' ? ' Gunakan nomor Fu\'ad \'Abd al-Baqi (mis. 1907).' : ''}</li>
                <li><strong>Teks Arab</strong>, berharakat atau tidak, sepotong matan pun cukup.</li>
                <li><strong>Terjemahan Indonesia</strong>, mis. <em>niat</em> atau <em>puasa Ramadan</em>.</li>
              </ul>
              <a className="linkbtn" href="/">← Cari di semua kitab</a>
            </div>
          </section>
        )}

        {view === 'home' && !scope && (
          <section className="view" data-view="home">
            <div className="v-hero">
              <form className="hero" onSubmit={(e) => { e.preventDefault(); if (!homeText.trim()) { toast('Isi teks Arab atau terjemahan Indonesia dulu'); return; } setText(homeText); setImage(null); setOcr({ state: 'idle' }); runSearch(homeText); }}>
                <p className="ar-kicker">تَخْرِيجُ الحَدِيثِ</p>
                <h2>Hadis ini ada di kitab apa? {I.sparkle}</h2>
                <p>Unggah screenshot, atau ketik teks Arab maupun terjemahannya. Kami cari di {books.length || BOOK_COUNT} koleksi hadis.</p>
                <div className="sbar">
                  <label className="sbox">
                    {I.search}
                    <input aria-label="Teks hadis" className={homeText.trim() && isArabic(homeText) ? 'isar' : ''} dir={homeText.trim() && isArabic(homeText) ? 'rtl' : 'ltr'}
                      placeholder="إنما الأعمال… / amal tergantung niat" value={homeText} onChange={(e) => setHomeText(e.target.value)} />
                    <button className="go" aria-label="Cari" disabled={searching}>{searching ? <span className="spinner" /> : I.arrow}</button>
                  </label>
                  <button type="button" className="sq" aria-label="Unggah screenshot" onClick={pickFile}>{I.camera}</button>
                </div>
              </form>
            </div>

            <div className="v-duo">
              <div className="duo">
                <DropTile onFile={handleFile} onClick={pickFile} isTouch={isTouch} />
                <button className="tile bg2" onClick={() => openText('')}>
                  <span className="ic">{I.type}</span>
                  <b>Ketik atau tempel teks</b>
                  <span>Arab berharakat atau tanpa harakat, atau terjemahan Indonesia</span>
                  <span className="arrow">{I.arrow}</span>
                </button>
              </div>
            </div>

            <div className="v-ex" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="sec-h"><h2>Coba contoh</h2></div>
              <div className="chips scroll">
                {EXAMPLES.map((x, i) => <button key={x.label} className="chip" onClick={() => openText(x.text)}>{i < 3 ? '٭' : 'Aa'} {x.label}</button>)}
              </div>
            </div>

            <div className="v-books" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="sec-h"><h2>Koleksi yang dicari</h2><button onClick={() => go('books')}>Lihat semua →</button></div>
              <BookGrid books={books} onPick={openBookTab} />
              {notCovered.length > 0 && <p className="xs" style={{ margin: 0 }}>{notCovered.slice(0, 2).map((n) => n.label).join(', ')}, dan kitab lain belum tercakup.</p>}
            </div>
          </section>
        )}

        {view === 'read' && (
          <section className={'view' + (image ? '' : ' noimg')} data-view="read">
            <nav className="steps" aria-label="Langkah">
              <span className="st on"><b>✓</b>{image ? 'Unggah' : 'Teks'}</span><i className="on" />
              <span className="st on"><b>2</b>Periksa</span><i />
              <span className="st"><b>3</b>Hasil</span>
            </nav>
            {image && (
              <div id="imgWrap" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {cropping ? (
                  <Cropper src={image.url} onCancel={() => setCropping(false)} onApply={(blob) => {
                    URL.revokeObjectURL(image.url);
                    setImage({ url: URL.createObjectURL(blob), blob }); setCropping(false);
                    if (ocrReady) runOcr(blob);
                  }} />
                ) : (
                  <>
                    <div className="imgbox">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image.url} alt="Screenshot yang diunggah" />
                      {ocr.state === 'reading' && <div className="scan" />}
                    </div>
                    <div className="row">
                      <button className="btn ghost grow" onClick={() => setCropping(true)} disabled={ocr.state === 'reading'}>{I.crop}Pangkas</button>
                      <button className="btn ghost grow" onClick={pickFile}>Ganti gambar</button>
                    </div>
                  </>
                )}
              </div>
            )}
            <div className="formcol">
              {ocr.state === 'reading' && <div className="notice info"><span className="spinner dark" /><span>Membaca teks dari gambar…</span></div>}
              {ocr.state === 'done' && <div className="notice ok">{I.ok}<span><strong>Teks terbaca.</strong> Periksa dulu sebelum mencari — huruf mirip seperti ح ج خ atau ب ت ث kadang tertukar.</span></div>}
              {ocr.state === 'error' && <div className="notice err">{I.warn}<span>{ocr.msg}</span></div>}
              <div className="card editor">
                <label htmlFor="ocrText" className="top">Teks yang akan dicari <span style={{ fontWeight: 500, color: 'var(--muted2)' }}>bisa diedit</span></label>
                <textarea id="ocrText" className={'arin' + (textIsLatin || !text.trim() ? ' latin' : '')} dir={textIsLatin || !text.trim() ? 'ltr' : 'rtl'} rows={5}
                  placeholder={ocr.state === 'reading' ? 'Sedang membaca teks…' : 'Tempel teks Arab, atau ketik terjemahan Indonesia…'} value={text} onChange={(e) => setText(e.target.value)} />
                {!textIsLatin && (
                  <label className="check"><input type="checkbox" checked={strip} onChange={(e) => setStrip(e.target.checked)} />Abaikan keterangan «رواه ...» dan nomor saat mencari</label>
                )}
              </div>
              <button className="btn primary" disabled={ocr.state === 'reading' || searching} onClick={() => runSearch(text)}>
                {searching ? <span className="spinner" /> : I.search}{scope ? `Cari di ${scopeBook?.short || 'kitab ini'}` : `Cari di ${books.length || BOOK_COUNT} kitab`}
              </button>
              {image && <p className="xs" style={{ margin: 0, textAlign: 'center' }}>Gambar Anda tidak disimpan di server.</p>}
            </div>
          </section>
        )}

        {view === 'results' && (
          <section className="view" data-view="results">
            <div className="card query">
              <p className={'ar' + (qIsLatin ? ' qlatin' : '')}>{query}</p>
              <button className="linkbtn" onClick={() => { setText(query); go('read'); }}>Ubah</button>
            </div>
            <div className="side">
              <div className="summary">
                <h1>Ditemukan <em>{visible.length} riwayat</em> di {resultBooks.length} kitab</h1>
                <div className="chips" role="group" aria-label="Saring per kitab">
                  {[{ id: 'all', label: 'Semua', n: visible.length }, ...resultBooks.map((k) => ({ id: k, label: books.find((b) => b.code === k)?.short || k, n: byBook[k] }))].map((c) => (
                    <button key={c.id} className="chip" aria-pressed={filter === c.id} onClick={() => { setFilter(c.id); setLimit(6); }}>{c.label} <span className="n">{c.n}</span></button>
                  ))}
                </div>
              </div>
            </div>
            <div className="listcol">
              {lang === 'id' && (
                <div className="notice info">{I.info}<span><strong>Dicari lewat terjemahan Indonesia.</strong> Hasil didasarkan pada kata-kata terjemahan, bukan lafaz Arab. Untuk takhrij yang tepat, gunakan teks Arab. Terjemahan belum tersedia untuk semua kitab dan semua hadis.</span></div>
              )}
              <div id="resList" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {list.slice(0, limit).map((r) => <ResultCard key={r.id} r={r} lang={lang} onCopy={() => copy(r.citation)} onOpen={() => openDetail(r)} />)}
              </div>
              {list.length > limit && <button className="btn outline" onClick={() => setLimit(limit + 6)}>Tampilkan {list.length - limit} riwayat lainnya</button>}
              <p className="xs" style={{ margin: 0, textAlign: 'center' }}>Nomor utama mengikuti penomoran Arab (untuk Muslim: Fu&apos;ad &apos;Abd al-Baqi). Derajat ditampilkan apa adanya dari dataset.</p>
            </div>
          </section>
        )}

        {view === 'empty' && (
          <section className="view" data-view="empty">
            <div className="card query"><p className={'ar' + (qIsLatin ? ' qlatin' : '')}>{query}</p><button className="linkbtn" onClick={() => { setText(query); go('read'); }}>Ubah</button></div>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center', padding: '26px 20px' }}>
              <div className="empty-ic">{I.book}</div>
              <h1 style={{ fontSize: 22, lineHeight: 1.3 }}>{scope ? `Belum ditemukan di ${scopeBook?.short || 'kitab ini'}` : `Belum ditemukan di ${books.length || BOOK_COUNT} kitab ini`}</h1>
              <p className="lead" style={{ maxWidth: 440 }}><strong style={{ color: 'var(--ink)' }}>Ini tidak berarti hadisnya palsu.</strong> Bisa jadi teks ini ada di kitab yang belum tercakup, atau diriwayatkan dengan redaksi yang jauh berbeda.</p>
            </div>
            <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Coba langkah ini</h2>
              <ol className="tips">
                <li>Pendekkan teks ke inti matan, buang sanad dan kalimat pengantar.</li>
                <li>Periksa huruf yang mungkin salah baca, misalnya ح/ج/خ.</li>
                <li>{lang === 'id' ? 'Coba cari dengan teks Arabnya — terjemahan tiap kitab berbeda redaksinya.' : 'Lihat kandidat lemah (di bawah 60%) untuk redaksi yang mirip.'}</li>
              </ol>
            </div>
            <div style={{ display: scope ? 'none' : 'flex', flexDirection: 'column', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Belum tercakup di cekhadisnya</h2>
              <div className="chips">{notCovered.map((m) => <span key={m.key} className="dash">{m.label}</span>)}<span className="dash">dan lainnya</span></div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button className="btn primary" onClick={() => { setText(query); go('read'); }}>Ubah teks lalu cari lagi</button>
              <button className="btn outline" onClick={() => { if (!results.length) { toast('Tidak ada kandidat lemah untuk teks ini'); return; } setShowWeak(true); go('results'); }}>Tampilkan kandidat lemah</button>
            </div>
          </section>
        )}

        {view === 'detail' && detail && <Detail d={detail} lang={lang} results={results} onCopy={copy} onToast={toast} onOpen={openDetail} onNav={(no) => openByNumber(detail.h.book, no, false).then(() => window.history.replaceState({ view: 'detail' }, '', link(detail.h.book, no)))} />}
        {view === 'detail' && !detail && <div className="loading-row"><span className="spinner dark" />Memuat hadis…</div>}

        {view === 'books' && (
          <section className="view" data-view="books">
            <p className="lead">Pilih kitab untuk membukanya di tab baru. Di sana Anda bisa membuka hadis lewat nomor, atau mencari teks Arab maupun terjemahan khusus di kitab itu.</p>
            <BookGrid books={books} onPick={openBookTab} />
          </section>
        )}

        {view === 'history' && (
          <section className="view" data-view="history">
            <p className="lead">Pencarian terakhir di perangkat ini. Tidak dikirim ke mana pun.</p>
            {!recent.length ? (
              <div className="card" style={{ padding: 24, textAlign: 'center' }}><p className="lead">Belum ada pencarian.</p></div>
            ) : (
              <div className="card" style={{ overflow: 'hidden' }}>
                {recent.map((r) => (
                  <button key={r.at} className="hist" onClick={() => { setText(r.q); runSearch(r.q); }}>
                    <span className={'t' + (isArabic(r.q) ? ' isar' : '')}>{r.q}</span>
                    <span className="xs" style={{ flex: 'none' }}>{r.n} riwayat</span>
                    <span style={{ color: 'var(--primary)' }}>{I.arrow}</span>
                  </button>
                ))}
              </div>
            )}
            {recent.length > 0 && <button className="btn ghost" onClick={() => { setRecent([]); try { localStorage.removeItem('ih_recent'); } catch { /* abaikan */ } }}>Hapus riwayat</button>}
          </section>
        )}

        {view === 'about' && (
          <section className="view" data-view="about">
            <div className="hero">
              <h2>Takhrij awal, dalam hitungan detik</h2>
              <p style={{ marginBottom: 0 }}>cekhadisnya memberi tahu di kitab mana sebuah teks hadis tercatat, lengkap dengan nomor, bab, dan derajat dari para muhaqqiq bila tersedia.</p>
            </div>
            <div className="notice warn">{I.warn}<span><strong>Bukan takhrij lengkap.</strong> Cakupan hanya {books.length || BOOK_COUNT} koleksi di bawah ini. &quot;Tidak ditemukan&quot; tidak sama dengan &quot;palsu&quot;.</span></div>
            <div className="card" style={{ overflow: 'hidden' }}>
              {books.map((b) => <div key={b.code} className="hist" style={{ cursor: 'default' }}><span className="t">{b.name}</span><b style={{ color: 'var(--primary)' }}>{b.total.toLocaleString('id-ID')}</b></div>)}
            </div>
            <p className="xs" style={{ margin: 0 }}>Data: <a href="https://github.com/fawazahmed0/hadith-api" target="_blank" rel="noopener noreferrer">fawazahmed0/hadith-api</a> (Unlicense), Maktabah Syamilah (Musnad Ahmad ed. ar-Risalah dan Shahih Ibnu Hibban dengan catatan Syu&apos;aib al-Arna&apos;uth; Sunan ad-Darimi ed. Husain Salim Asad; Shahih Ibnu Khuzaimah ed. al-A&apos;zhami; al-Mu&apos;jam al-Awsath), terjemahan pelengkap dari <a href="https://github.com/gadingnst/hadith-api" target="_blank" rel="noopener noreferrer">gadingnst/hadith-api</a> (MIT), dan <a href="https://github.com/AhmedBaset/hadith-json" target="_blank" rel="noopener noreferrer">AhmedBaset/hadith-json</a> (sunnah.com; al-Adab al-Mufrad, asy-Syama&apos;il, Riyadhus Shalihin, Bulughul Maram, Misykat), dengan perbaikan oleh tim editor. Pencarian lewat terjemahan Indonesia hanya mencakup terjemahan yang tersedia dan sudah diperiksa.</p>
          </section>
        )}
      </main>
      <footer className="footer">cekhadisnya · alat bantu takhrij awal. Selalu periksa rujukan ke kitab aslinya.</footer>
      <nav className="tabbar" aria-label="Menu utama">
        <div className="tabbar-in">
          {TABS.map((t) => (
            <button key={t.v} className="tab" aria-current={tab === t.v ? 'page' : undefined} onClick={() => goTab(t.v)}>{I[t.icon]}{t.label}</button>
          ))}
        </div>
      </nav>
      <div className={'toast' + (toastMsg ? ' on' : '')} role="status" aria-live="polite">{toastMsg}</div>
    </div>
  );
}

// ---------- Subkomponen ----------
function DropTile({ onFile, onClick, isTouch }: { onFile: (f?: File | null) => void; onClick: () => void; isTouch: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <button type="button" className={'tile bg1' + (over ? ' over' : '')} onClick={onClick}
      onDragEnter={(e) => { e.preventDefault(); setOver(true); }} onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => { e.preventDefault(); setOver(false); }}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files[0]); }}>
      <span className="ic">{I.image}</span>
      <b>Unggah screenshot</b>
      <span>{isTouch ? 'Dari galeri atau kamera · JPG, PNG, WebP' : 'Klik, seret ke sini, atau Ctrl+V · maks. 5 MB'}</span>
      <span className="arrow">{I.arrow}</span>
    </button>
  );
}

function BookGrid({ books, picked, onPick }: { books: BookInfo[]; picked?: string; onPick: (code: string) => void }) {
  return (
    <div className="bgrid">
      {books.map((b, i) => (
        <button key={b.code} className="bcard" aria-pressed={picked === b.code} onClick={() => onPick(b.code)}>
          <span className={'art ' + PASTEL[i % PASTEL.length]}>{b.name_ar}</span>
          <span className="body">
            <span className="kick">{b.total.toLocaleString('id-ID')} hadis</span>
            <b>{b.name}</b>
            <span className="go">{I.arrow}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Cropper({ src, onApply, onCancel }: { src: string; onApply: (b: Blob) => void; onCancel: () => void }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const pos = (e: React.PointerEvent) => {
    const b = imgRef.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(b.width, e.clientX - b.left)), y: Math.max(0, Math.min(b.height, e.clientY - b.top)) };
  };
  const apply = () => {
    const img = imgRef.current;
    if (!img || !rect || rect.w < 10 || rect.h < 10) return;
    const k = img.naturalWidth / img.clientWidth;
    const c = document.createElement('canvas');
    c.width = Math.round(rect.w * k); c.height = Math.round(rect.h * k);
    c.getContext('2d')!.drawImage(img, rect.x * k, rect.y * k, c.width, c.height, 0, 0, c.width, c.height);
    c.toBlob((b) => b && onApply(b), 'image/jpeg', 0.92);
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="notice info">{I.crop}<span>Seret di atas gambar untuk menandai bagian teks hadisnya saja.</span></div>
      <div style={{ textAlign: 'center' }}>
        <div className="cropwrap"
          onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); const p = pos(e); start.current = p; setRect({ ...p, w: 0, h: 0 }); }}
          onPointerMove={(e) => { if (!start.current) return; const p = pos(e), s = start.current; setRect({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) }); }}
          onPointerUp={() => { start.current = null; }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={imgRef} src={src} alt="Gambar yang akan dipangkas" draggable={false} />
          {rect && rect.w > 2 && <div className="cropsel" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} />}
        </div>
      </div>
      <div className="row">
        <button className="btn ghost grow" onClick={onCancel}>Batal</button>
        <button className="btn primary grow" style={{ height: 44, fontSize: 14 }} disabled={!rect || rect.w < 10 || rect.h < 10} onClick={apply}>Pangkas & baca ulang</button>
      </div>
    </div>
  );
}

function ResultCard({ r, lang, onCopy, onOpen }: { r: Result; lang: Lang; onCopy: () => void; onOpen: () => void }) {
  const lbl = (lang === 'id' ? { cocok: 'Sangat relevan', mirip: 'Relevan', lemah: 'Lemah' } : { cocok: 'Cocok', mirip: 'Mirip', lemah: 'Lemah' })[r.label];
  let diff: React.ReactNode = null;
  if (lang === 'id') {
    if (r.missing.length) diff = <p className="diff">Kata kunci yang tidak ada di terjemahan riwayat ini: <strong>{r.missing.join(', ')}</strong>.</p>;
  } else if (r.label !== 'cocok' && (r.missing.length || r.variants.length)) {
    diff = (
      <p className="diff">Redaksi berbeda —{' '}
        {r.missing.length > 0 && <>kata dari teks Anda yang tidak ada di riwayat ini: <span className="ar">{r.missing.join(' · ')}</span></>}
        {r.missing.length > 0 && r.variants.length > 0 && '; '}
        {r.variants.length > 0 && <>bentuk berbeda: <span className="ar">{r.variants.join(' · ')}</span></>}.
      </p>
    );
  }
  return (
    <article className="card res">
      <div className="head">
        <div className="meta">
          <span className="kick">{r.bookName}</span>
          <strong>No. {r.no}{r.section ? ' · ' + r.section : ''}</strong>
          {r.altNo && <span className="xs">{r.altNo}</span>}
        </div>
        <span className={'badge ' + r.label}>{lbl} · {Math.round(r.score * 100)}%</span>
      </div>
      {lang === 'id'
        ? <><p className="idsnip"><IdSnippet r={r} /></p><p className="ar arline">{matnStart(r.textAr, 12)}</p></>
        : <p className="ar snip"><ArSnippet r={r} /></p>}
      {diff}
      <div className="foot">
        <span className="xs">{gradeShort(r)}</span>
        <div className="row" style={{ gap: 8 }}>
          <button className="copybtn" aria-label="Salin rujukan" onClick={onCopy}>{I.copy}</button>
          <button className="detbtn" aria-label={`Lihat detail ${r.bookShort} ${r.no}`} onClick={onOpen}>{I.arrow}</button>
        </div>
      </div>
    </article>
  );
}

function Detail({ d, lang, results, onCopy, onToast, onOpen, onNav }: {
  d: DetailState; lang: Lang; results: Result[]; onCopy: (s: string, m?: string) => void; onToast: (m: string) => void; onOpen: (r: Result) => void; onNav: (no: string) => void;
}) {
  const { h, r } = d;
  const [sharing, setSharing] = useState(false);
  const w = words(h.textAr);
  const arMark = !!r && lang === 'ar' && r.wStart >= 0;
  const qi = w.findIndex((x) => /["«“]/.test(x));
  // satu <mark> untuk setiap rentang kata yang cocok, agar sorotan tidak terputus per kata
  const renderWords = (from: number, to: number) => {
    const out: React.ReactNode[] = [];
    let buf: string[] = [], inHitRun = false;
    const flush = (key: number) => {
      if (!buf.length) return;
      out.push(inHitRun ? <mark key={key}>{buf.join(' ')}</mark> : buf.join(' '), ' ');
      buf = [];
    };
    for (let i = from; i < to; i++) {
      const hit = arMark && i >= r!.wStart && i <= r!.wEnd;
      if (hit !== inHitRun) { flush(i); inHitRun = hit; }
      buf.push(w[i]);
    }
    flush(to);
    return out;
  };
  const others = results.filter((x) => x.id !== h.id && x.label !== 'lemah').slice(0, 12);
  const idHits = new Set(r && lang === 'id' ? r.hitWords || [] : []);
  return (
    <section className="view" data-view="detail">
      {sharing && <ShareHadith h={h} onClose={() => setSharing(false)} onToast={onToast} />}
      <div id="detail" style={{ display: 'contents' }}>
        <div className="dmain">
          <div className="dhero">
            <span className="arname">{h.bookAr}</span>
            <div className="k">{h.bookName}</div>
            <div className="no"><small>No.</small>{h.no}</div>
            <div className="s">{h.section || '—'}</div>
            <div className="pillrow">
              {!!h.sectionNo && <span className="pill">Kitab ke-{h.sectionNo}{h.inSectionNo != null ? `, hadis ke-${h.inSectionNo}` : ''}</span>}
              {h.altNo && <span className="pill">{h.altNo}</span>}
              {r && <span className="pill">{lang === 'id' ? 'Relevansi' : 'Kecocokan'} {Math.round(r.score * 100)}%</span>}
            </div>
            <button className="dshare" onClick={() => setSharing(true)} aria-label="Bagikan hadis ini sebagai gambar">{I.share}Bagikan sebagai gambar</button>
          </div>
          <div className="card" style={{ padding: '18px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="label">Teks Arab</span>
            <p className="ar fulltext">
              {qi > 0 ? <>{renderWords(0, qi)}<span className="matn">{renderWords(qi, w.length)}</span></> : <span className="matn">{renderWords(0, w.length)}</span>}
            </p>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }} className="xs">
              {(arMark || idHits.size > 0) && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 4, background: 'var(--hl)' }} />{arMark ? 'cocok dengan teks Anda' : 'kata kunci Anda ditandai di terjemahan'}</span>}
              {qi > 0 && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ width: 12, height: 12, borderRadius: 4, background: '#A3ABA5' }} />sanad</span>}
            </div>
          </div>
          <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="label">Terjemahan</span>
            {h.textId
              ? <><p style={{ margin: 0, fontSize: 15, lineHeight: 1.75, color: 'var(--ink2)' }}><IdWords text={h.textId} hits={idHits} /></p>
                {h.textIdMachine && <p className="xs mt-note">Terjemahan mesin (AI), belum diperiksa editor. Rujuk teks Arab untuk ketepatan makna.</p>}</>
              : <p className="xs" style={{ margin: 0 }}>Terjemahan untuk hadis ini belum tersedia atau belum diperiksa.</p>}
          </div>
          <nav className="navpair" aria-label="Hadis sebelum dan sesudah">
            <button disabled={!d.prev} onClick={() => d.prev && onNav(d.prev)}>← Sebelumnya</button>
            <button disabled={!d.next} onClick={() => d.next && onNav(d.next)}>Berikutnya →</button>
          </nav>
        </div>
        <div className="dside">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="sec-h"><h2>Derajat hadis</h2></div>
            {h.grades.length
              ? <div className="gtiles">{h.grades.map((g, i) => <div key={i} className={'gtile ' + PASTEL[i % PASTEL.length]}><b>{g.grade}</b><span>{g.name}</span></div>)}</div>
              : <div className="card" style={{ padding: 16 }}><p className="xs" style={{ margin: 0 }}>{h.isSahih ? 'Dataset tidak mencantumkan derajat untuk kitab Sahih.' : 'Derajat tidak tercantum di dataset.'}</p></div>}
          </div>
          <div className="refbox">
            <span className="label">Rujukan</span>
            <p>{h.citation}</p>
            <div className="row">
              <button className="btn primary grow" style={{ height: 46, fontSize: 14 }} onClick={() => onCopy(h.citation)}>{I.copy}Salin rujukan</button>
              <button className="btn ghost" aria-label="Salin tautan halaman ini" onClick={() => onCopy(window.location.origin + `/?h=${h.book}:${h.hadithNo}`, 'Tautan disalin')}>Tautan</button>
            </div>
            <button className="btn ghost" style={{ height: 46, fontSize: 14, width: '100%', marginTop: 8 }} onClick={() => setSharing(true)}>{I.share}Bagikan sebagai gambar</button>
          </div>
          {others.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="sec-h"><h2>Juga ditemukan di</h2></div>
              <div className="tagrow">{others.map((x) => <button key={x.id} className="chip" onClick={() => onOpen(x)}>{x.bookShort} {x.no}</button>)}</div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
