import { describe, expect, it } from 'vitest';
import { createSecret, hashSecret, secretsMatch, createAdminSession, verifyAdminSession } from '../security';

describe('anonymous credentials', () => {
  it('stores only a hash and checks a supplied secret', () => {
    const secret = createSecret();
    expect(secret).not.toBe(hashSecret(secret));
    expect(secretsMatch(secret, hashSecret(secret))).toBe(true);
    expect(secretsMatch('wrong', hashSecret(secret))).toBe(false);
  });

  it('rejects forged and expired admin sessions', () => {
    const session = createAdminSession('session-key', 1000);
    expect(verifyAdminSession(session, 'session-key', 1001)).toBe(true);
    expect(verifyAdminSession(session, 'wrong-key', 1001)).toBe(false);
    expect(verifyAdminSession(session, 'session-key', 1000 + 24 * 60 * 60 * 1000 + 1)).toBe(false);
  });
});
