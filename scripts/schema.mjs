// Membuat/memperbarui tabel. Jalankan: npm run db:schema
import fs from 'node:fs';
import { connect } from './_db.mjs';

const sql = connect();
const ddl = fs.readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
await sql.unsafe(ddl);
console.log('Skema basis data siap.');
await sql.end();
