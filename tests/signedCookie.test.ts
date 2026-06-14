import { describe, expect, it } from 'vitest';

import { signValue, verifySignedValue } from '../src/security/signedCookie.js';

describe('signed cookies', () => {
  it('verifies valid signed values', () => {
    const signed = signValue('session-id', 'a-secret-with-enough-length');
    expect(verifySignedValue(signed, 'a-secret-with-enough-length')).toBe('session-id');
  });

  it('rejects tampered values', () => {
    const signed = signValue('session-id', 'a-secret-with-enough-length');
    expect(verifySignedValue(`${signed}x`, 'a-secret-with-enough-length')).toBeUndefined();
  });
});
