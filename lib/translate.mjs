// Terjemahan hadis Arab → Indonesia dengan Gemini. Dipakai oleh dashboard (/api/admin/translate) dan scripts/translate.mjs.
export const TRANSLATE_PROMPT = `Anda penerjemah hadis profesional dari bahasa Arab ke bahasa Indonesia.
Terjemahkan setiap hadis berikut SECARA UTUH (sanad dan matan), setia pada teks, dengan bahasa Indonesia baku yang lazim dipakai terjemahan kitab hadis di Indonesia:
- Sanad: "Telah menceritakan kepada kami [Nama] ...", "dari [Nama]", "telah mengabarkan kepada kami [Nama]". Tulis setiap nama perawi di dalam kurung siku [ ] dengan ejaan Indonesia (mis. [Abu Hurairah], [Sufyan bin 'Uyainah]).
- ﷺ / صلى الله عليه وسلم → "shallallahu 'alaihi wasallam"; رضي الله عنه → "radliallahu 'anhu".
- Sabda Nabi dan ucapan langsung diberi tanda kutip "...".
- Ayat Al-Qur'an diterjemahkan maknanya dan diberi keterangan (QS. Nama Surah: ayat) bila jelas.
- Komentar penyusun kitab (mis. "قال أبو حاتم", "لم يروه عن ... إلا ...") ikut diterjemahkan apa adanya.
- Jangan menambah penjelasan, catatan, atau derajat hadis. Jangan meringkas.
Kembalikan JSON: [{"no": <nomor>, "id": "<terjemahan>"}] untuk semua hadis, urutan sama.`;

export const MAX_BATCH_CHARS = 6000;
export const MAX_BATCH_ITEMS = 12;

/** Kelompokkan hadis [{no, ar}] menjadi beberapa permintaan (±6.000 huruf, ≤12 hadis). */
export function makeBatches(list) {
  const out = []; let cur = [], len = 0;
  for (const h of list) {
    const l = h.ar.length;
    if (cur.length && (len + l > MAX_BATCH_CHARS || cur.length >= MAX_BATCH_ITEMS)) { out.push(cur); cur = []; len = 0; }
    cur.push(h); len += l;
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * Terjemahkan satu kelompok [{no, ar}] → Map(no → terjemahan).
 * Galat 429/5xx dicoba ulang (retries kali) dengan jeda bertambah; galat lain langsung dilempar.
 */
export async function translateBatch(items, { key, model = 'gemini-3.6-flash', base = 'https://generativelanguage.googleapis.com', retries = 5, signal } = {}) {
  const body = {
    contents: [{ role: 'user', parts: [{ text: TRANSLATE_PROMPT + '\n\n' + JSON.stringify(items.map((h) => ({ no: h.no, ar: h.ar }))) }] }],
    generationConfig: {
      temperature: 0.2, maxOutputTokens: 32768, responseMimeType: 'application/json',
      responseSchema: { type: 'ARRAY', items: { type: 'OBJECT', properties: { no: { type: 'NUMBER' }, id: { type: 'STRING' } }, required: ['no', 'id'] } },
      thinkingConfig: { thinkingLevel: 'minimal' },
    },
  };
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
        method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body),
      });
      if (r.status === 429 || r.status >= 500) throw new Error(`Gemini sibuk (HTTP ${r.status})`);
      if (!r.ok) throw Object.assign(new Error(`Gemini menolak permintaan (HTTP ${r.status}): ${(await r.text()).slice(0, 200)}`), { fatal: true });
      const j = await r.json();
      const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      const arr = JSON.parse(text);
      return new Map(arr.filter((x) => x && x.id).map((x) => [Number(x.no), String(x.id).trim()]));
    } catch (e) {
      if (e.fatal || attempt > retries || signal?.aborted) throw e;
      await new Promise((res) => setTimeout(res, Math.min(30000, 1500 * 2 ** attempt)));
    }
  }
}
