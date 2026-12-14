import postgres from 'postgres';
import fs from 'node:fs';
import path from 'node:path';
import { resolveDbUrl } from '../lib/dburl.mjs';

// Muat .env sederhana (tanpa dependensi tambahan)
export function loadEnv() {
  for (const f of ['.env.local', '.env']) {
    const p = path.resolve(process.cwd(), f);
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && m[2] && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

export function connect() {
  loadEnv();
  const url = resolveDbUrl();
  if (!url) { console.error('DATABASE_URL belum diisi. Salin .env.example menjadi .env lalu isi.'); process.exit(1); }
  return postgres(url, { prepare: false, max: 4, onnotice: () => {} });
}
