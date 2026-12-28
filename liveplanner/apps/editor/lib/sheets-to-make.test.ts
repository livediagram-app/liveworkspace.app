// @vitest-environment jsdom
// Sheets a closing page leaves to make (docs/specs/029-sheets/sheet-store.md "A sheet not made yet").
import { describe, expect, it, vi } from 'vitest';
import type { SheetJson } from '@liveplanner/sheets';
import { placeNewSheet, seedCopied, stashSheetSeeds, takePlacedSheet } from './sheet-seeds';

const sheet = (id: string, cells = 0): SheetJson => ({
  id,
  tabId: 't1',
  title: id,
  layout: { rows: [], cols: [] },
  cells: Array.from({ length: cells }, (_, i) => ({ r: `r${i}`, c: 'c1', i: { n: i } })),
  rev: 0,
  createdAt: 0,
  updatedAt: 0,
  updatedBy: { id: 'me', name: 'Me', color: '#000000' },
});

describe('a page that goes before a sheet is made', () => {
  const key = 'liveplanner:sheets-to-make';
  const next = async () => {
    window.dispatchEvent(new Event('pagehide'));
    vi.resetModules();
    return import('./sheet-seeds');
  };

  it('leaves what it was placed with to the next page, taken once', async () => {
    localStorage.clear();
    const { sheetId } = placeNewSheet({ title: 'Responses', blank: true });
    const later = await next();
    expect(later.takePlacedSheet(sheetId)).toEqual({ title: 'Responses', blank: true });
    expect(later.takePlacedSheet(sheetId)).toBeNull();
    expect(localStorage.getItem(key)).toBeNull();
    takePlacedSheet(sheetId);
  });

  it('leaves a pasted sheet’s cells until its copy is made', async () => {
    localStorage.clear();
    stashSheetSeeds([sheet('pasted', 3)], { keepTitle: true });
    const later = await next();
    expect(later.sheetSeed('pasted')).toEqual(sheet('pasted', 3));
    expect(later.seedKeepsTitle('pasted')).toBe(true);
    later.seedCopied('pasted');
    expect(localStorage.getItem(key)).toBeNull();
    seedCopied('pasted');
  });

  it('keeps nothing once they are made, and forgets one no tab asked for in a week', async () => {
    localStorage.clear();
    const { sheetId } = placeNewSheet({ blank: true });
    takePlacedSheet(sheetId);
    window.dispatchEvent(new Event('pagehide'));
    expect(localStorage.getItem(key)).toBeNull();
    const old = Date.now() - 8 * 24 * 60 * 60 * 1000;
    localStorage.setItem(key, JSON.stringify({ s1: { at: old, value: { blank: true } } }));
    expect(takePlacedSheet('s1')).toBeNull();
  });
});
