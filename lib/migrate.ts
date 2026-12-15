import { sql } from './db';
import { SCHEMA_SQL } from './schema-sql.mjs';

// Pembaruan skema otomatis untuk basis data yang dibuat versi lama.
// Pertama hanya MEMERIKSA (cepat, tanpa kunci) apakah kolom-kolom baru sudah ada; db/schema.sql (aman diulang)
// baru dijalankan bila ada yang kurang — jadi ALTER TABLE tidak dijalankan di setiap server menyala.
const REQUIRED: [string, string][] = [['hadiths', 'id_machine'], ['hadiths', 'text_key'], ['hadiths', 'tsv_ar']];
let done: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!done) {
    done = (async () => {
      const rows = await sql<{ table_name: string; column_name: string }[]>`
        select table_name, column_name from information_schema.columns
        where table_schema = 'public' and table_name = 'hadiths'`;
      if (!rows.length) return;                              // basis data baru: biarkan /setup yang membuat
      const have = new Set(rows.map((r) => `${r.table_name}.${r.column_name}`));
      if (REQUIRED.every(([t, c]) => have.has(`${t}.${c}`))) return;
      // jangan menahan permintaan lain terlalu lama bila tabel sedang sibuk
      await sql.begin(async (tx) => {
        await tx.unsafe(`set local lock_timeout = '5s'`);
        await tx.unsafe(SCHEMA_SQL);
      });
    })().catch((e) => { done = null; console.error('ensureSchema', e); });
  }
  return done;
}
