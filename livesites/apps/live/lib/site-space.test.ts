// Where a listed design belongs to the reader (docs/specs/013-workspace/explorer-structure.md#offline-designs).

import { describe, expect, it } from 'vitest';
import { isInThisBrowser } from './site-space';

describe('isInThisBrowser', () => {
  it('recognises a site saved only in this browser', () => {
    expect(isInThisBrowser({ ownerId: 'offline' })).toBe(true);
  });

  it('rejects a cloud design', () => {
    expect(isInThisBrowser({ ownerId: 'user_1' })).toBe(false);
  });
});
