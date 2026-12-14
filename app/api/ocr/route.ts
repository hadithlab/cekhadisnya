import { readImage, OcrError } from '@/lib/ocr';
import { rateLimit } from '@/lib/ratelimit';
import { json, fail, clientIp } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export async function POST(req: Request) {
  let form: FormData;
  try { form = await req.formData(); } catch { return fail('Kirim gambar sebagai form-data (field "image").'); }
  const file = form.get('image');
  if (!(file instanceof File)) return fail('Gambar tidak ditemukan.');
  if (!TYPES.includes(file.type)) return fail('Format harus JPG, PNG, atau WebP.');
  if (file.size > 5 * 1024 * 1024) return fail('Gambar lebih dari 5 MB.', 413);
  if (!(await rateLimit('ocr:' + clientIp(req), Number(process.env.RATE_OCR_PER_HOUR || 20), 3600)))
    return fail('Batas pembacaan gambar per jam sudah tercapai. Coba lagi nanti, atau ketik teksnya.', 429);
  const t0 = Date.now();
  try {
    // Gambar hanya diproses di memori dan tidak disimpan.
    const { text, provider } = await readImage(Buffer.from(await file.arrayBuffer()), file.type);
    return json({ text, provider, ms: Date.now() - t0 });
  } catch (e) {
    if (e instanceof OcrError) return fail(e.message, e.status);
    console.error('OCR error', e);
    return fail('Gagal membaca gambar. Coba lagi, atau ketik teksnya.', 502);
  }
}
