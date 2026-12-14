// Membuat/memperbarui tabel. Jalankan: npm run db:schema
// (Alternatif tanpa komputer: buka /setup di situs yang sudah dideploy.)
import { connect } from './_db.mjs';
import { SCHEMA_SQL } from '../lib/schema-sql.mjs';

const sql = connect();
await sql.unsafe(SCHEMA_SQL);
console.log('Skema basis data siap.');
await sql.end();
