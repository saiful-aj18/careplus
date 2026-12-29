import { neon } from '@neondatabase/serverless';
import fs from 'node:fs';

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');
const sql = neon(url);
const ddl = fs.readFileSync(
  new URL('./schema.sql', import.meta.url).pathname,
  'utf8'
);
const stmts = ddl
  .split(/;\s*\n/)
  .map((s) => s.trim())
  .filter(Boolean);
for (const s of stmts) {
  await sql.query(s);
  console.log('OK:', s.slice(0, 70).replace(/\n/g, ' '));
}
console.log('DONE:', stmts.length, 'statements applied');
