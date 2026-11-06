import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required to run migrations.');

const client = new pg.Client({ connectionString });
try {
  await client.connect();
  const sql = await readFile(resolve(import.meta.dirname, '001_init.sql'), 'utf8');
  await client.query(sql);
  process.stdout.write('Database schema is ready.\n');
} finally {
  await client.end();
}
