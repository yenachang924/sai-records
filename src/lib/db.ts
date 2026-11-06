import { Pool } from 'pg';
import { createRepository } from './repository';

declare global {
  // eslint-disable-next-line no-var
  var techFomoPool: Pool | undefined;
}

export function getRepository() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not configured');
  const pool = globalThis.techFomoPool ?? new Pool({ connectionString, max: 5 });
  globalThis.techFomoPool = pool;
  return createRepository((sql, values) => pool.query(sql, values));
}
