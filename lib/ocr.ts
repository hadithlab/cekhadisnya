// Membaca teks dari gambar dengan model vision. Pilih penyedia lewat OCR_PROVIDER=gemini|claude.

const PROMPT = `Transkripsikan teks hadis dalam gambar ini persis seperti tertulis.
- Jika ada teks Arab, tulis teks Arabnya saja, lengkap dengan harakat bila ada di gambar. Abaikan teks non-Arab (caption, nama akun, terjemahan).
- Jika tidak ada teks Arab sama sekali, tulis teks terjemahan hadisnya (bahasa Indonesia) persis seperti di gambar.
- Jangan menambah, membetulkan, atau menjelaskan apa pun. Keluarkan hanya teksnya.
- Jika gambar tidak memuat teks hadis, keluarkan: TIDAK_ADA_TEKS`;

export class OcrError extends Error { constructor(msg: string, public status = 502) { super(msg); } }

export function ocrProvider() {
  const p = (process.env.OCR_PROVIDER || '').toLowerCase();
  if (p === 'claude' && process.env.ANTHROPIC_API_KEY) return 'claude';
  if (p === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (!p && process.env.GEMINI_API_KEY) return 'gemini';
  if (!p && process.env.ANTHROPIC_API_KEY) return 'claude';
  return null;
}

export async function readImage(bytes: Buffer, mime: string): Promise<{ text: string; provider: string }> {
  const provider = ocrProvider();
  if (!provider) throw new OcrError('OCR belum dikonfigurasi di server. Ketik atau tempel teksnya secara manual.', 503);
  const b64 = bytes.toString('base64');
  const ctrl = AbortSignal.timeout(45_000);
  let text = '';
  if (provider === 'gemini') {
    const model = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
    const base = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com';
    // Menyalin teks tidak butuh penalaran: matikan "thinking" (bawaan Gemini 3.x = medium/high, penyebab utama lambat).
    const thinking = process.env.GEMINI_THINKING || 'minimal';
    const call = (withThinking: boolean) => fetch(`${base}/v1beta/models/${model}:generateContent`, {
      method: 'POST', signal: ctrl,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY! },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ inline_data: { mime_type: mime, data: b64 } }, { text: PROMPT }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 4096, ...(withThinking ? { thinkingConfig: { thinkingLevel: thinking } } : {}) },
      }),
    });
    let res = await call(thinking !== 'default');
    // model lama/lain yang tidak mengenal thinkingLevel: ulangi tanpa pengaturan itu
    if (res.status === 400 && thinking !== 'default') res = await call(false);
    if (!res.ok) throw new OcrError(`Layanan OCR (Gemini) menolak permintaan: ${res.status}`);
    const data = await res.json();
    text = (data.candidates?.[0]?.content?.parts || []).map((p: { text?: string }) => p.text || '').join('');
  } else {
    const model = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5';
    const res = await fetch(`${process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'}/v1/messages`, {
      method: 'POST', signal: ctrl,
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model, max_tokens: 2000, temperature: 0,
        messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mime, data: b64 } }, { type: 'text', text: PROMPT }] }],
      }),
    });
    if (!res.ok) throw new OcrError(`Layanan OCR (Claude) menolak permintaan: ${res.status}`);
    const data = await res.json();
    text = (data.content || []).map((p: { text?: string }) => p.text || '').join('');
  }
  text = text.replace(/```[a-z]*\n?|```/g, '').trim();
  if (!text || text.includes('TIDAK_ADA_TEKS')) throw new OcrError('Tidak ada teks hadis yang terbaca di gambar ini.', 422);
  return { text, provider };
}
