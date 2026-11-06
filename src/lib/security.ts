import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ADMIN_SESSION_MS = 24 * 60 * 60 * 1000;

export function createSecret(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSecret(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function secretsMatch(value: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashSecret(value), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createAdminSession(key: string, issuedAt = Date.now()): string {
  const expiresAt = String(issuedAt + ADMIN_SESSION_MS);
  const signature = createHmac('sha256', key).update(expiresAt).digest('base64url');
  return `${expiresAt}.${signature}`;
}

export function verifyAdminSession(session: string | undefined, key: string, now = Date.now()): boolean {
  if (!session) return false;
  const [expiresAt, signature, extra] = session.split('.');
  if (extra || !expiresAt || !signature || !/^\d+$/.test(expiresAt) || Number(expiresAt) <= now) return false;
  const expected = createHmac('sha256', key).update(expiresAt).digest('base64url');
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}
