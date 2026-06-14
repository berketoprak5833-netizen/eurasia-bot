import { describe, expect, it } from 'vitest';

import { hasRequiredNetworkRole } from '../src/security/permissions.js';

describe('network permissions', () => {
  it('honors the configured hierarchy', () => {
    expect(hasRequiredNetworkRole('GLOBAL_ADMIN', 'MODERATOR')).toBe(true);
    expect(hasRequiredNetworkRole('HELPER', 'MODERATOR')).toBe(false);
    expect(hasRequiredNetworkRole(undefined, 'HELPER')).toBe(false);
  });
});
