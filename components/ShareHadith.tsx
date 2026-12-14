'use client';

// Bagikan hadis sebagai gambar: feed 4:5 (1080×1350) atau story Instagram (1080×1920), beberapa template.
// Digambar di <canvas> di peramban pengguna — tidak ada yang dikirim ke server.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PublicHadith } from '@/lib/hadith';

type Format = 'feed' | 'story';
type Content = 'both' | 'ar' | 'id';
type TemplateId = 'sage' | 'krem' | 'malam' | 'minimal';

const SIZES: Record<Format, { w: number; h: number; label: string }> = {
  feed: { w: 1080, h: 1350, label: 'Feed 4:5' },
  story: { w: 1080, h: 1920, label: 'Story 9:16' },
};

interface Theme {
  label: string;
  swatch: string[];
  bg: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  card?: { fill: string; radius: number; shadow?: string };
  ar: string; id: string; meta: string; accent: string; brand: string;
  brandOnBg: string;
  logoInverse?: boolean;
}

const AR_FONT = '"Uthmanic Hafs", Amiri, "Noto Naskh Arabic", serif';
const UI_FONT = '"Plus Jakarta Sans", system-ui, sans-serif';

function star8(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  // bintang delapan sudut (dua persegi diputar) — motif geometri Islam sederhana
  c.save(); c.translate(x, y);
  for (const rot of [0, Math.PI / 4]) {
    c.save(); c.rotate(rot); c.strokeRect(-r / Math.SQRT2, -r / Math.SQRT2, (2 * r) / Math.SQRT2, (2 * r) / Math.SQRT2); c.restore();
  }
  c.restore();
}

const THEMES: Record<TemplateId, Theme> = {
  sage: {
    label: 'Hijau Sage', swatch: ['#7BA17D', '#46704D', '#FFFFFF'],
    bg: (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#7BA17D'); g.addColorStop(1, '#46704D');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 70;
      c.beginPath(); c.arc(w - 40, h - 60, 300, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.06)'; c.beginPath(); c.arc(120, 140, 190, 0, Math.PI * 2); c.fill();
    },
    card: { fill: '#FFFFFF', radius: 44, shadow: 'rgba(0,0,0,.18)' },
    ar: '#1F2A22', id: '#4A5A4D', meta: '#5E6B60', accent: '#4D7854', brand: '#1F2A22', brandOnBg: '#FFFFFF', logoInverse: false,
  },
  krem: {
    label: 'Krem Klasik', swatch: ['#F6F0E1', '#4D7854', '#B08D3C'],
    bg: (c, w, h) => {
      c.fillStyle = '#F6F0E1'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#4D7854'; c.lineWidth = 4; c.strokeRect(40, 40, w - 80, h - 80);
      c.lineWidth = 1.5; c.strokeRect(56, 56, w - 112, h - 112);
      c.strokeStyle = '#B08D3C'; c.lineWidth = 2;
      for (const [x, y] of [[56, 56], [w - 56, 56], [56, h - 56], [w - 56, h - 56]]) star8(c, x, y, 26);
    },
    ar: '#1F3A28', id: '#4A4A40', meta: '#6B6656', accent: '#4D7854', brand: '#1F3A28', brandOnBg: '#1F3A28',
  },
  malam: {
    label: 'Malam Emas', swatch: ['#10291E', '#1C4433', '#D9B65D'],
    bg: (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#10291E'); g.addColorStop(1, '#1C4433');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(217,182,93,.10)'; c.lineWidth = 1.5;
      for (let y = 0; y < h + 120; y += 120) for (let x = (y / 120) % 2 ? 60 : 0; x < w + 120; x += 120) star8(c, x, y, 34);
    },
    ar: '#FFFFFF', id: '#D5E2D8', meta: '#BFCDC3', accent: '#D9B65D', brand: '#FFFFFF', brandOnBg: '#FFFFFF', logoInverse: true,
  },
  minimal: {
    label: 'Putih Bersih', swatch: ['#FFFFFF', '#E9EEE7', '#4D7854'],
    bg: (c, w, h) => {
      c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#EEF3EC'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14);
    },
    ar: '#16201A', id: '#44514A', meta: '#6A766E', accent: '#4D7854', brand: '#16201A', brandOnBg: '#16201A',
  },
};

// simbol penghormatan yang tidak didukung fon Utsmani di kanvas → ditulis lengkap
const HONORIFICS: [RegExp, string][] = [
  [/\uFDFA/g, 'صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ'], [/\uFDFF/g, 'عَزَّ وَجَلَّ'], [/\uFD41/g, 'رَضِيَ اللهُ عَنْهُ'],
  [/\uFD42/g, 'رَضِيَ اللهُ عَنْهَا'], [/\uFD43/g, 'رَضِيَ اللهُ عَنْهُمْ'], [/\uFD44/g, 'رَضِيَ اللهُ عَنْهُمَا'],
  [/\uFD47/g, 'عَلَيْهِ السَّلَامُ'], [/\uFDFB/g, 'جَلَّ جَلَالُهُ'], [/\uFDFE/g, 'سُبْحَانَهُ وَتَعَالَى'],
];
const expandHonorifics = (t: string) => HONORIFICS.reduce((a, [re, v]) => a.replace(re, ' ' + v + ' '), t).replace(/\s+/g, ' ').trim();

// ---------- teks: matan saja (perkiraan) ----------
const trimQuotes = (t: string) => t.replace(/^[\s"«“':،]+/, '').replace(/[\s"»”']+$/, '').trim();
export function matnAr(t: string) { return trimQuotes(matnAr0(t)); }
// ambil isi kutipan pertama (sabda Nabi) bila kutipannya ditutup; bila tidak, dari kutipan sampai akhir
function quoted(t: string, open: RegExp, closeChars: string) {
  const q = t.search(open);
  if (q < 0) return null;
  const rest = t.slice(q + 1);
  const end = [...closeChars].map((ch) => rest.indexOf(ch)).filter((i) => i > 25).sort((a, b) => a - b)[0];
  return end != null ? rest.slice(0, end) : rest;
}
function matnAr0(t: string) {
  const q = t.search(/["«“]/);
  if (q > 20) return quoted(t, /["«“]/, '"»”') || t.slice(q);
  const m = t.match(/(قَالَ رَسُولُ اللَّ?هِ|أَنَّ رَسُولَ اللَّ?هِ|أَنَّ النَّبِيَّ|قال رسول الله|أن رسول الله|أن النبي)/);
  if (m && m.index! > 20) return t.slice(m.index).trim();
  return t;
}
export function matnId(t: string) { return trimQuotes(matnId0(t)); }
function matnId0(t: string) {
  const s = t.replace(/\[([^\]]+)\]/g, '$1');
  // utamakan kutipan setelah «bersabda» (kutipan pertama sering milik ucapan sahabat yang menceritakan)
  const bs = s.search(/bersabda/i);
  if (bs > 0) {
    const after = s.slice(bs);
    const qq = quoted(after, /["“]/, '"”');
    if (qq && qq.trim().length > 25) return qq.trim();
  }
  const q = s.search(/["“]/);
  if (q > 20) return (quoted(s, /["“]/, '"”') || s.slice(q)).trim();
  const m = s.match(/(Rasulullah[^.]{0,60}?bersabda|Nabi[^.]{0,60}?bersabda|bersabda)/);
  if (m && m.index! > 20) return s.slice(m.index).replace(/^bersabda[:;,]?\s*/, '').trim();
  return s;
}

// ---------- pembungkus baris ----------
function wrap(c: CanvasRenderingContext2D, words: string[], maxW: number) {
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

interface Block { lines: string[]; size: number; lh: number }
function fitBlock(c: CanvasRenderingContext2D, text: string, font: (s: number) => string, maxW: number, maxH: number, sizes: number[], lhK: number): Block {
  const words = text.split(/\s+/).filter(Boolean);
  for (const s of sizes) {
    c.font = font(s);
    const lines = wrap(c, words, maxW);
    if (lines.length * s * lhK <= maxH) return { lines, size: s, lh: s * lhK };
  }
  // tetap terlalu panjang: potong kata dari belakang dengan «…»
  const s = sizes[sizes.length - 1];
  c.font = font(s);
  const maxLines = Math.max(1, Math.floor(maxH / (s * lhK)));
  let lo = 1, hi = words.length, best = 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (wrap(c, [...words.slice(0, mid), '…'], maxW).length <= maxLines) { best = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return { lines: wrap(c, [...words.slice(0, best), '…'], maxW), size: s, lh: s * lhK };
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

let logoImg: HTMLImageElement | null = null;
function loadLogo() {
  if (logoImg) return Promise.resolve(logoImg);
  return new Promise<HTMLImageElement>((res) => {
    const im = new Image(); im.onload = () => { logoImg = im; res(im); }; im.onerror = () => res(im); im.src = '/brand/logo-mark.svg';
  });
}

export interface ShareOptions { format: Format; template: TemplateId; content: Content; matnOnly: boolean }

export async function renderShare(canvas: HTMLCanvasElement, h: PublicHadith, o: ShareOptions) {
  const { w, h: H } = SIZES[o.format];
  canvas.width = w; canvas.height = H;
  const c = canvas.getContext('2d')!;
  const t = THEMES[o.template];
  await Promise.all([document.fonts.load(`48px ${AR_FONT}`, 'بسم'), document.fonts.load(`700 40px ${UI_FONT}`), document.fonts.load(`500 40px ${UI_FONT}`)]).catch(() => {});
  const logo = await loadLogo();

  t.bg(c, w, H);

  // zona aman story Instagram: hindari ±220 px atas dan ±260 px bawah
  const top = o.format === 'story' ? 230 : 96;
  const bottom = H - (o.format === 'story' ? 270 : 128);
  const padX = 92;

  // ---- merek di atas
  const brandY = top;
  c.drawImage(logo, padX, brandY, 64, 64);
  c.font = `800 38px ${UI_FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.direction = 'ltr';
  c.fillStyle = t.brandOnBg;
  c.globalAlpha = 0.85; c.fillText('cek', padX + 84, brandY + 33); const cekW = c.measureText('cek').width;
  c.globalAlpha = 1; c.fillText('hadisnya', padX + 84 + cekW, brandY + 33);

  // ---- kartu/area isi
  const cardX = o.template === 'sage' ? 60 : 0;
  const cardTop = brandY + 110;
  const cardBottom = bottom - (o.template === 'sage' ? 0 : 0);
  if (t.card) {
    c.save(); if (t.card.shadow) { c.shadowColor = t.card.shadow; c.shadowBlur = 40; c.shadowOffsetY = 12; }
    roundRect(c, cardX, cardTop, w - cardX * 2, cardBottom - cardTop, t.card.radius); c.fillStyle = t.card.fill; c.fill(); c.restore();
  }
  const innerX = t.card ? cardX + 56 : padX;
  const innerW = w - innerX * 2;
  let y = cardTop + (t.card ? 60 : 30);

  // judul kitab
  c.textAlign = 'center'; c.direction = 'rtl'; c.fillStyle = t.accent;
  c.font = `44px ${AR_FONT}`; c.textBaseline = 'alphabetic';
  c.fillText(h.bookAr, w / 2, y + 40);
  c.direction = 'ltr'; c.font = `700 26px ${UI_FONT}`; c.fillStyle = t.meta;
  c.fillText(`${h.bookName.toUpperCase()} · NO. ${h.no}`, w / 2, y + 88);
  y += 128;
  // garis pemisah kecil
  c.fillStyle = t.accent; c.fillRect(w / 2 - 40, y, 80, 4); y += 40;

  // ---- footer: rujukan + derajat
  const footerLines: { text: string; font: string; color: string }[] = [];
  const grade = h.grades[0];
  c.font = `600 26px ${UI_FONT}`;
  const citeLines = wrap(c, h.citation.split(' '), innerW);
  for (const l of citeLines.slice(0, 2)) footerLines.push({ text: l, font: `600 26px ${UI_FONT}`, color: t.meta });
  if (grade) footerLines.push({ text: `Derajat: ${grade.grade} (${grade.name})`, font: `500 24px ${UI_FONT}, ${AR_FONT}`, color: t.meta });
  const footerH = footerLines.length * 38 + 30;
  const contentBottom = cardBottom - (t.card ? 48 : 20) - footerH;

  // ---- isi
  const ar = expandHonorifics(o.matnOnly ? matnAr(h.textAr) : h.textAr);
  const idRaw = h.textId ? (o.matnOnly ? matnId(h.textId) : h.textId.replace(/\[([^\]]+)\]/g, '$1')) : '';
  const showAr = o.content !== 'id' || !idRaw;
  const showId = o.content !== 'ar' && !!idRaw;
  const avail = contentBottom - y;
  const story = o.format === 'story';
  let arBlock: Block | null = null, idBlock: Block | null = null;
  // ukuran huruf Arab & terjemahan diperkecil bersama-sama sampai muat; story mendapat ukuran awal lebih besar
  const arMax = story ? (showId ? 78 : 92) : (showId ? 64 : 76);
  const idMax = story ? (showAr ? 42 : 54) : (showAr ? 34 : 46);
  const gap = showAr && showId ? 40 : 0;
  const tryFit = (k: number) => {
    const a = showAr ? fitBlock(c, ar, (sz) => `${sz}px ${AR_FONT}`, innerW, 1e9, [Math.round(arMax * k)], 1.85) : null;
    const d = showId ? fitBlock(c, idRaw, (sz) => `500 ${sz}px ${UI_FONT}`, innerW, 1e9, [Math.max(20, Math.round(idMax * k))], 1.5) : null;
    const hgt = (a ? a.lines.length * a.lh : 0) + (d ? d.lines.length * d.lh : 0) + gap;
    return { a, d, hgt };
  };
  let fit = null as ReturnType<typeof tryFit> | null;
  for (let k = 1; k >= 0.6; k -= 0.04) { const f = tryFit(k); if (f.hgt <= avail) { fit = f; break; } }
  if (fit) { arBlock = fit.a; idBlock = fit.d; }
  else {
    // tetap terlalu panjang: bagi ruang lalu potong dengan «…»
    const k = 0.6;
    if (showAr && showId) {
      arBlock = fitBlock(c, ar, (sz) => `${sz}px ${AR_FONT}`, innerW, avail * 0.55, [Math.round(arMax * k)], 1.85);
      idBlock = fitBlock(c, idRaw, (sz) => `500 ${sz}px ${UI_FONT}`, innerW, avail - arBlock.lines.length * arBlock.lh - gap, [Math.max(20, Math.round(idMax * k))], 1.5);
    } else if (showAr) arBlock = fitBlock(c, ar, (sz) => `${sz}px ${AR_FONT}`, innerW, avail, [Math.round(arMax * k)], 1.85);
    else idBlock = fitBlock(c, idRaw, (sz) => `500 ${sz}px ${UI_FONT}`, innerW, avail, [Math.max(20, Math.round(idMax * k))], 1.5);
  }
  // pusatkan isi secara vertikal di ruang yang tersedia
  const total = (arBlock ? arBlock.lines.length * arBlock.lh : 0) + (idBlock ? idBlock.lines.length * idBlock.lh : 0) + (arBlock && idBlock ? gap : 0);
  y += Math.max(0, (avail - total) / 2);
  if (arBlock) {
    c.direction = 'rtl'; c.textAlign = 'center'; c.fillStyle = t.ar; c.font = `${arBlock.size}px ${AR_FONT}`;
    for (const l of arBlock.lines) { y += arBlock.lh; c.fillText(l, w / 2, y - arBlock.lh * 0.32); }
  }
  if (arBlock && idBlock) y += gap;
  if (idBlock) {
    c.direction = 'ltr'; c.textAlign = 'center'; c.fillStyle = t.id; c.font = `500 ${idBlock.size}px ${UI_FONT}`;
    for (const l of idBlock.lines) { y += idBlock.lh; c.fillText(l, w / 2, y - idBlock.lh * 0.28); }
  }

  // ---- footer
  let fy = cardBottom - (t.card ? 48 : 20) - footerH + 30;
  c.fillStyle = t.accent; c.globalAlpha = 0.35; c.fillRect(innerX, fy - 22, innerW, 2); c.globalAlpha = 1;
  c.textAlign = 'center';
  for (const f of footerLines) { c.font = f.font; c.fillStyle = f.color; c.direction = 'ltr'; c.fillText(f.text, w / 2, fy + 18); fy += 38; }

  // ---- alamat situs di bawah
  c.font = `600 26px ${UI_FONT}`; c.fillStyle = t.brandOnBg; c.globalAlpha = 0.8; c.textAlign = 'center'; c.direction = 'ltr';
  c.fillText(window.location.host, w / 2, bottom + (story ? 70 : 62)); c.globalAlpha = 1;
}

export default function ShareHadith({ h, onClose, onToast }: { h: PublicHadith; onClose: () => void; onToast: (m: string) => void }) {
  const canHasMatn = useMemo(() => matnAr(h.textAr) !== h.textAr, [h.textAr]);
  const [o, setO] = useState<ShareOptions>({ format: 'feed', template: 'sage', content: h.textId ? 'both' : 'ar', matnOnly: canHasMatn });
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let alive = true;
    const cv = canvas.current || (canvas.current = document.createElement('canvas'));
    renderShare(cv, h, o).then(() => { if (alive) setPreview(cv.toDataURL('image/jpeg', 0.85)); });
    return () => { alive = false; };
  }, [h, o]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const fileName = `cekhadisnya-${h.book}-${String(h.no).replace(/[^\w.-]/g, '')}-${o.format === 'story' ? 'story' : '4x5'}.png`;
  const getBlob = () => new Promise<Blob>((res) => canvas.current!.toBlob((b) => res(b!), 'image/png'));

  async function share() {
    setBusy(true);
    try {
      const blob = await getBlob();
      const file = new File([blob], fileName, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: h.citation, text: `${h.citation}\n${window.location.origin}/?h=${h.book}:${h.hadithNo}` });
      } else {
        download(blob); onToast('Perangkat ini belum mendukung berbagi langsung — gambar diunduh');
      }
    } catch { /* dibatalkan pengguna */ } finally { setBusy(false); }
  }
  function download(blob?: Blob) {
    const go = (b: Blob) => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
    if (blob) go(blob); else getBlob().then((b) => { go(b); onToast('Gambar diunduh'); });
  }

  const opt = <K extends keyof ShareOptions>(k: K, v: ShareOptions[K]) => setO((p) => ({ ...p, [k]: v }));
  return (
    <div className="share-back" role="dialog" aria-modal="true" aria-label="Bagikan hadis" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="share-sheet">
        <div className="share-head">
          <h2>Bagikan hadis</h2>
          <button className="share-x" aria-label="Tutup" onClick={onClose}>×</button>
        </div>
        <div className="share-body">
          <div className={'share-prev ' + o.format}>
            {preview ? <img src={preview} alt="Pratinjau gambar yang akan dibagikan" /> : <div className="share-wait">Menyiapkan…</div>}
          </div>
          <div className="share-opts">
            <div className="share-group">
              <span className="label">Ukuran</span>
              <div className="seg">
                {(Object.keys(SIZES) as Format[]).map((f) => (
                  <button key={f} className={o.format === f ? 'on' : ''} onClick={() => opt('format', f)}>{SIZES[f].label}</button>
                ))}
              </div>
            </div>
            <div className="share-group">
              <span className="label">Template</span>
              <div className="tpl-grid">
                {(Object.keys(THEMES) as TemplateId[]).map((id) => (
                  <button key={id} className={'tpl' + (o.template === id ? ' on' : '')} onClick={() => opt('template', id)}>
                    <span className="sw">{THEMES[id].swatch.map((s) => <i key={s} style={{ background: s }} />)}</span>
                    {THEMES[id].label}
                  </button>
                ))}
              </div>
            </div>
            <div className="share-group">
              <span className="label">Isi</span>
              <div className="seg">
                <button className={o.content === 'both' ? 'on' : ''} disabled={!h.textId} onClick={() => opt('content', 'both')}>Arab + terjemahan</button>
                <button className={o.content === 'ar' ? 'on' : ''} onClick={() => opt('content', 'ar')}>Arab</button>
                <button className={o.content === 'id' ? 'on' : ''} disabled={!h.textId} onClick={() => opt('content', 'id')}>Terjemahan</button>
              </div>
              {canHasMatn && (
                <label className="chk"><input type="checkbox" checked={o.matnOnly} onChange={(e) => opt('matnOnly', e.target.checked)} /> Matan saja (sanad dipotong otomatis — periksa pratinjau)</label>
              )}
              <p className="xs" style={{ margin: 0 }}>Teks yang terlalu panjang dipendekkan dengan «…». Rujukan lengkap selalu dicantumkan.</p>
            </div>
            <div className="share-actions">
              <button className="btn primary grow" disabled={busy || !preview} onClick={share}>Bagikan</button>
              <button className="btn ghost" disabled={!preview} onClick={() => download()}>Unduh PNG</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
