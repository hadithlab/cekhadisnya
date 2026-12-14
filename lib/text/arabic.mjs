// Normalisasi dan pencocokan teks Arab — dipakai bersama oleh skrip seed dan server.
// Spesifikasi: §6.1–6.3.

const HARAKAT = /[ؐ-ًؚ-ٰٟۖ-ۭـ​-‏‪-‮﻿]/g;

export function normalizeWord(w) {
  return w
    .replace(/ﷺ/g, ' صلى الله عليه وسلم ')
    .replace(HARAKAT, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/[^ء-ي\s]/g, '');
}

export function normalizeArabic(s) {
  return normalizeWord(s || '').replace(/\s+/g, ' ').trim();
}

/** Buang ekor takhrij seperti «رواه البخاري», «أخرجه مسلم», «متفق عليه», dan nomor dalam kurung. */
export function stripTakhrij(s) {
  return (s || '')
    .replace(/[([]\s*[0-9٠-٩\s:،,\-/]+[)\]]/g, ' ')
    .replace(/(رَ?وَ?اهُ?|رواه|أَ?خْ?رَ?جَ?هُ?|أخرجه|اخرجه|مُ?تَّ?فَ?قٌ? عَ?لَ?يْ?هِ?|متفق عليه)[\s\S]*$/u, ' ')
    .trim();
}

/** Pecah teks asli menjadi kata; setiap token menyimpan bentuk normal (n) dan indeks kata aslinya (w). */
export function tokenizeArabic(text) {
  const words = (text || '').split(/\s+/).filter(Boolean);
  const toks = [];
  words.forEach((w, i) => {
    const n = normalizeWord(w).replace(/\s+/g, ' ').trim();
    if (!n) return;
    n.split(' ').forEach((part) => toks.push({ n: part, w: i }));
  });
  return { words, toks };
}

export function trigrams(s) {
  const set = new Set();
  s.split(' ').forEach((w) => {
    const p = '  ' + w + ' ';
    for (let i = 0; i < p.length - 2; i++) set.add(p.slice(i, i + 3));
  });
  return set;
}

/** Kunci kata longgar: buang awalan و/ف, ب/ل/ك, ال dan akhiran ات/ه/ي. */
export function looseKey(t) {
  const k = t.replace(/^[وف]/, '').replace(/^[بلك]?(ال)?/, '').replace(/(ات|ه|ي)$/, '');
  return k.length >= 2 ? k : t;
}

/** LCS kata berbobot: sama persis = 1, sama setelah awalan/akhiran dibuang = 0,8. */
export function lcsAlign(q, h) {
  const qk = q.map(looseKey), hk = h.map(looseKey);
  const w = (i, j) => (q[i] === h[j] ? 1 : qk[i] === hk[j] ? 0.8 : 0);
  const m = q.length, n = h.length;
  const dp = Array.from({ length: m + 1 }, () => new Float32Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      const s = w(i, j);
      dp[i][j] = Math.max(s ? dp[i + 1][j + 1] + s : 0, dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    const s = w(i, j);
    if (s && Math.abs(dp[i][j] - (dp[i + 1][j + 1] + s)) < 1e-4) { pairs.push([i, j, s]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

/** Ambil gugus pasangan paling rapat (jarak antar-token hadis ≤ 4). */
export function bestCluster(pairs) {
  if (!pairs.length) return [];
  let best = [], cur = [pairs[0]];
  for (let k = 1; k < pairs.length; k++) {
    if (pairs[k][1] - pairs[k - 1][1] <= 4) cur.push(pairs[k]);
    else { if (cur.length > best.length) best = cur; cur = [pairs[k]]; }
  }
  return cur.length > best.length ? cur : best;
}

export function prepareArabicQuery(raw, { strip = true } = {}) {
  const cleaned = strip ? stripTakhrij(raw) : raw;
  const qNorm = normalizeArabic(cleaned);
  const qToks = qNorm ? qNorm.split(' ') : [];
  return { qNorm, qToks, qTri: trigrams(qNorm) };
}

/** Skor satu hadis terhadap kueri. Mengembalikan null bila terlalu jauh. */
export function scoreArabic(query, textAr) {
  const { qToks, qTri } = query;
  if (!qToks.length) return null;
  const tk = tokenizeArabic(textAr);
  const hNorm = tk.toks.map((t) => t.n).join(' ');
  const hTri = trigrams(hNorm);
  let hit = 0;
  qTri.forEach((g) => { if (hTri.has(g)) hit++; });
  const ws = qTri.size ? hit / qTri.size : 0;
  if (ws < 0.35) return null;
  const pairs = lcsAlign(qToks, tk.toks.map((t) => t.n));
  const cl = bestCluster(pairs);
  const coverage = cl.reduce((a, p) => a + p[2], 0) / qToks.length;
  const score = 0.7 * coverage + 0.3 * ws;
  const matchedQ = new Set(cl.map((p) => p[0]));
  return {
    score,
    wStart: cl.length ? tk.toks[cl[0][1]].w : -1,
    wEnd: cl.length ? tk.toks[cl[cl.length - 1][1]].w : -1,
    missing: qToks.filter((_, i) => !matchedQ.has(i)),
    variants: cl.filter((p) => p[2] < 1).map((p) => qToks[p[0]]),
  };
}

export function isArabicText(s) {
  const ar = (s.match(/[؀-ۿ]/g) || []).length;
  const lat = (s.match(/[A-Za-z]/g) || []).length;
  return ar >= lat;
}

/** Kunci kata untuk indeks kata (kolom text_key): setiap kata dinormalisasi lalu dipotong awalan/akhirannya. */
export function arabicKeys(norm) {
  return (norm || '').split(' ').filter(Boolean).map(looseKey).join(' ');
}
