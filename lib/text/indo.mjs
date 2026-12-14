// Pencarian lewat terjemahan Indonesia — dipakai bersama oleh skrip seed dan server.
// Spesifikasi: §6.5.

export const ID_STOP = new Set('yang dan di ke dari itu ini adalah akan dengan untuk pada kepada bagi telah sudah ia dia beliau kami kita saya aku engkau kamu kalian mereka pun tersebut oleh atau juga maka bahwa bahwasanya sesungguhnya apa apakah sebagai seperti para sang si nya lah kah tentang dalam sebuah seorang suatu sesuatu hal ada'.split(' '));

// variasi ejaan & padanan umum dalam terjemahan hadis
export const ID_SYN = {
  sholat: 'salat', shalat: 'salat', solat: 'salat', nasehat: 'nasihat', amalan: 'amal', perbuatan: 'amal', perbuat: 'amal',
  rasulullah: 'nabi', rasul: 'nabi', dzikir: 'zikir', puasa: 'shaum', saum: 'shaum', sodaqoh: 'sedekah', shadaqah: 'sedekah',
  murka: 'marah', perempuan: 'wanita', china: 'cina',
};

export function idStem(w) {
  if (ID_SYN[w]) return ID_SYN[w];
  let s = w.replace(/(lah|kah|pun)$/, '');
  if (s.length > 5) s = s.replace(/^(meng|meny|mem|men|me|ber|be|ter|per|pe|di|ke|se)(?=.{4,})/, '');
  if (s.length > 5) s = s.replace(/(nya|ku|mu)$/, '');
  if (s.length > 5) s = s.replace(/(kan|an|i)$/, '');
  return ID_SYN[s] || s;
}

function cleanWord(w) {
  return w.toLowerCase().replace(/[^a-z\-']/g, '').replace(/['\-]/g, '');
}

/** Token kueri pengguna: [{n: stem, w: indeks kata, orig}]. */
export function idQueryTokens(text) {
  const words = (text || '').split(/\s+/).filter(Boolean);
  const toks = [];
  words.forEach((w, i) => {
    const c = cleanWord(w);
    if (!c || c.length < 2 || ID_STOP.has(c)) return;
    toks.push({ n: idStem(c), w: i, orig: w.replace(/[^\p{L}\-']/gu, '') });
  });
  return toks;
}

/**
 * Token dokumen terjemahan. Nama perawi dalam [kurung siku] dilewati agar sanad tidak ikut
 * dicocokkan, tetapi indeks kata (w) tetap menunjuk ke kata asli untuk penyorotan.
 */
export function idDocTokens(text) {
  const words = (text || '').split(/\s+/).filter(Boolean);
  const toks = [];
  let depth = 0;
  words.forEach((w, i) => {
    const opens = (w.match(/\[/g) || []).length, closes = (w.match(/\]/g) || []).length;
    const inside = depth > 0 || opens > 0;
    depth = Math.max(0, depth + opens - closes);
    if (inside) return;
    const c = cleanWord(w);
    if (!c || c.length < 2 || ID_STOP.has(c)) return;
    toks.push({ n: idStem(c), w: i });
  });
  return { words, toks };
}

/** Bentuk yang disimpan di kolom text_id_norm (diindeks to_tsvector 'simple'). */
export function normalizeIndo(text) {
  return idDocTokens(text).toks.map((t) => t.n).join(' ');
}

/**
 * Skor satu terjemahan. idf: fungsi stem → bobot.
 * Skor = 0,7 × cakupan berbobot IDF + 0,3 × kedekatan.
 */
export function scoreIndo(uq, idf, textId) {
  const doc = idDocTokens(textId);
  const toks = doc.toks;
  if (!toks.length) return null;
  const total = uq.reduce((a, n) => a + idf(n), 0);
  const pos = {};
  toks.forEach((t, i) => { if (uq.includes(t.n)) (pos[t.n] = pos[t.n] || []).push(i); });
  const found = uq.filter((n) => pos[n]);
  if (!found.length) return null;
  const coverage = found.reduce((a, n) => a + idf(n), 0) / total;
  if (coverage < 0.45) return null;
  const ev = [];
  found.forEach((n) => pos[n].forEach((i) => ev.push([i, n])));
  ev.sort((a, b) => a[0] - b[0]);
  let best = [0, Infinity], have = 0, l = 0;
  const cnt = {};
  for (let r = 0; r < ev.length; r++) {
    if (!cnt[ev[r][1]]) have++;
    cnt[ev[r][1]] = (cnt[ev[r][1]] || 0) + 1;
    while (have === found.length) {
      if (ev[r][0] - ev[l][0] < best[1] - best[0]) best = [ev[l][0], ev[r][0]];
      cnt[ev[l][1]]--; if (!cnt[ev[l][1]]) have--; l++;
    }
  }
  const span = best[1] - best[0] + 1;
  const prox = Math.min(1, (found.length + 2) / span);
  const score = 0.7 * coverage + 0.3 * prox;
  return {
    score,
    wStart: toks[best[0]].w,
    wEnd: toks[best[1]].w,
    hitWords: [...new Set(toks.filter((t) => found.includes(t.n)).map((t) => t.w))],
    missing: uq.filter((n) => !pos[n]),
  };
}
