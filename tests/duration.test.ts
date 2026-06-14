import { describe, expect, it } from 'vitest';

import { parseDuration } from '../src/utils/duration.js';

describe('parseDuration', () => {
  it('parses supported units', () => {
    expect(parseDuration('30m')).toBe(1_800_000);
    expect(parseDuration('2h')).toBe(7_200_000);
    expect(parseDuration('1d')).toBe(86_400_000);
  });

  it('rejects invalid values', () => {
    expect(() => parseDuration('soon')).toThrow(/Duration/);
    expect(() => parseDuration('0m')).toThrow(/positive/);
  });
});
