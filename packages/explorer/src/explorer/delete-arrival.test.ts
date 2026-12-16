import { describe, expect, it } from 'vitest';
import { arrivalKeyOf, folderFallbackOf } from './delete-arrival';

// undo-not-confirm.md "Where the open item's delete lands" (Work Tracker 1896): the place a missing folder gives way to.
describe('a delete’s arrival', () => {
  it('falls back from a folder to its space’s Files root', () => {
    expect(folderFallbackOf({ kind: 'folder', id: 'f' })).toEqual({ kind: 'all' });
    expect(folderFallbackOf({ kind: 'team', id: 't', folderId: 'f' })).toEqual({
      kind: 'team',
      id: 't',
      tab: 'files',
    });
  });

  it('has no fallback for a view that is no folder', () => {
    expect(folderFallbackOf({ kind: 'all' })).toBeNull();
    expect(folderFallbackOf({ kind: 'team', id: 't', tab: 'files' })).toBeNull();
  });

  it('keys the arrival by the place, whatever its lens', () => {
    expect(arrivalKeyOf({ kind: 'folder', id: 'f', q: 'made-by:ai' })).toBe(
      arrivalKeyOf({ kind: 'folder', id: 'f' }),
    );
  });
});
