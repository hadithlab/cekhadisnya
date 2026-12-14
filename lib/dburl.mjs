// Alamat basis data: DATABASE_URL, atau POSTGRES_URL (diisi otomatis oleh integrasi Supabase di Vercel).
// Parameter tambahan dari integrasi (mis. ?supa=…, ?workaround=…, ?pgbouncer=…) dibuang karena tidak dikenal driver.
export function resolveDbUrl() {
  const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
  if (!raw) return '';
  try {
    const u = new URL(raw);
    const ssl = u.searchParams.get('sslmode');
    for (const k of [...u.searchParams.keys()]) u.searchParams.delete(k);
    if (ssl) u.searchParams.set('sslmode', ssl);
    else if (/supabase\.(co|com)$/.test(u.hostname)) u.searchParams.set('sslmode', 'require');
    return u.toString();
  } catch {
    return raw;
  }
}

/** Sandi basis data dari alamat koneksi — dipakai sebagai "kode setup" di halaman /setup. */
export function dbPassword() {
  try { return decodeURIComponent(new URL(process.env.DATABASE_URL || process.env.POSTGRES_URL || '').password); } catch { return ''; }
}
