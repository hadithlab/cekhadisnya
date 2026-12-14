// Membuat (atau mengatur ulang sandi) akun admin dashboard.
// Pakai: npm run admin:create -- email@contoh.id "Nama Lengkap" sandi-minimal-10-karakter
import { scryptSync, randomBytes } from 'node:crypto';
import { connect } from './_db.mjs';

const [email, name, password] = process.argv.slice(2);
if (!email || !name || !password || password.length < 10) {
  console.error('Pakai: npm run admin:create -- email@contoh.id "Nama Lengkap" sandi-minimal-10-karakter');
  process.exit(1);
}
const salt = randomBytes(16);
const hash = `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex')}`;
const sql = connect();
await sql`
  insert into users (email, name, role, password_hash) values (${email.toLowerCase()}, ${name}, 'admin', ${hash})
  on conflict (email) do update set name = excluded.name, role = 'admin', password_hash = excluded.password_hash, active = true`;
console.log(`Akun admin ${email} siap. Masuk di /admin/masuk`);
await sql.end();
