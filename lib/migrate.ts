import { sql } from './db';
import { SCHEMA_SQL } from './schema-sql.mjs';

// Pembaruan skema otomatis: db/schema.sql aman dijalankan berulang (CREATE … IF NOT EXISTS, ADD COLUMN IF NOT EXISTS),
// jadi basis data yang dibuat versi lama otomatis mendapat kolom/indeks baru tanpa perlu membuka /setup lagi.
// Dijalankan sekali per proses server; bila gagal (mis. tabel belum ada), dicoba lagi pada permintaan berikutnya.
let done: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!done) {
    done = (async () => {
      const [t] = await sql<{ ok: boolean }[]>`select to_regclass('public.hadiths') is not null as ok`;
      if (!t?.ok) throw new Error('belum ada tabel');        // basis data baru: biarkan /setup yang membuat
      await sql.unsafe(SCHEMA_SQL);
    })().catch((e) => { done = null; if (!/belum ada tabel/.test(String(e?.message))) console.error('ensureSchema', e); });
  }
  return done;
}
