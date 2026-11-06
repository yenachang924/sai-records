import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { newDb } from 'pg-mem';

describe('database schema', () => {
  it('creates moderation, invitations, discussions and feedback tables', async () => {
    const database = newDb();
    const sql = readFileSync(resolve(process.cwd(), 'db/001_init.sql'), 'utf8');
    database.public.none(sql);
    const tables = database.public.many("select table_name from information_schema.tables where table_schema = 'public'").map((row) => row.table_name);
    expect(tables).toEqual(expect.arrayContaining(['questions', 'stories', 'replies', 'resources', 'invites', 'reports', 'feedback', 'rate_limits']));
  });
});
