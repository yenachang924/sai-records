import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextRequest } from 'next/server';
import { newDb } from 'pg-mem';
import { describe, expect, it } from 'vitest';
import { createRepository } from '../repository';
import { clientLimitKey } from '../http';

describe('durable anonymous limits', () => {
  it('accepts the Vercel supplied IP only on Vercel and never exposes it in the key', () => {
    process.env.RATE_LIMIT_SECRET = 'test-rate-limit-secret';
    const request = new NextRequest('http://localhost/api/feedback', { headers: { 'x-forwarded-for': '203.0.113.4' } });
    process.env.VERCEL = '1';
    const vercelKey = clientLimitKey(request, 'feedback');
    expect(vercelKey).not.toContain('203.0.113.4');
    delete process.env.VERCEL;
    expect(clientLimitKey(request, 'feedback')).not.toBe(vercelKey);
  });

  it('limits a client across requests and deletes expired buckets', async () => {
    const database = newDb();
    database.public.none(readFileSync(resolve(process.cwd(), 'db/001_init.sql'), 'utf8'));
    const { Pool } = database.adapters.createPg();
    const pool = new Pool();
    const repo = createRepository((sql, values) => pool.query(sql, values));
    await repo.consumeRateLimit('client-key', 2, 60_000, 1_000);
    await repo.consumeRateLimit('client-key', 2, 60_000, 1_000);
    await expect(repo.consumeRateLimit('client-key', 2, 60_000, 1_000)).rejects.toMatchObject({ status: 429 });
    await repo.consumeRateLimit('new-key', 2, 60_000, 70_000);
    const rows = database.public.many('SELECT key_hash FROM rate_limits');
    expect(rows).toHaveLength(1);
  });
});
