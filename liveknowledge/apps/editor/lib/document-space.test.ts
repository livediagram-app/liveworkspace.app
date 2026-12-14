// Where a listed document belongs to the reader (docs/specs/013-workspace/explorer-structure.md#offline).

import { describe, expect, it } from 'vitest';
import { isInThisBrowser } from './document-space';

describe('isInThisBrowser', () => {
  it('recognises a document saved only in this browser', () => {
    expect(isInThisBrowser({ ownerId: 'offline' })).toBe(true);
  });

  it('rejects a cloud document', () => {
    expect(isInThisBrowser({ ownerId: 'user_1' })).toBe(false);
  });
});
