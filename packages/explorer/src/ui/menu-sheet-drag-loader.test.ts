import { describe, expect, it, vi } from 'vitest';
import { loadMenuSheetDrag } from './menu-sheet-drag-loader';

// A chunk that can't be fetched never rejects: the sheet carries on without it (one-explorer.md "The New menu's rows").
vi.mock('./MenuSheetDrag', () => {
  throw new Error('chunk failed to load');
});

describe('loadMenuSheetDrag', () => {
  it('answers null when the chunk fails', async () => {
    await expect(loadMenuSheetDrag()).resolves.toBeNull();
  });
});
