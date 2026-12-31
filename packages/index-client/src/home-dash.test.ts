// Home's layout (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Pins and Home's layout"): the four
// movable widgets always somewhere, the widgets a person added each at most once and within their kind's limit.
import { describe, expect, it } from 'vitest';
import {
  addedCounts,
  addedWidgetOf,
  HOME_LAYOUT_DEFAULT,
  isHomeLayout,
  homeLayoutToSave,
  keepTopWidgets,
  normaliseHomeLayout,
  pinnedOnHome,
  type HomeLayout,
} from './home-dash';

describe('addedWidgetOf', () => {
  it('reads My Cards, a folder and a knowledgebase, and nothing else', () => {
    expect(addedWidgetOf('pinned')).toEqual({ kind: 'pinned', target: null });
    expect(addedWidgetOf('cards')).toEqual({ kind: 'cards', target: null });
    expect(addedWidgetOf('folder:f_1-a')).toEqual({ kind: 'folder', target: 'f_1-a' });
    expect(addedWidgetOf('knowledge:kb1')).toEqual({ kind: 'knowledge', target: 'kb1' });
    for (const no of ['recent', 'folder:', 'folder:a b', 'note:x', `folder:${'x'.repeat(60)}`])
      expect(addedWidgetOf(no), no).toBeNull();
  });
});

describe('normaliseHomeLayout', () => {
  it('keeps added widgets where they are, drops repeats and those past a limit, and adds a missing core one', () => {
    const out = normaliseHomeLayout({
      main: [
        'recent',
        'cards',
        'cards',
        'folder:a',
        'folder:b',
        'folder:c',
        'folder:d',
        'folder:e',
      ],
      side: ['knowledge:k', 'live', 'used', 'nope'],
    });
    expect(out).toEqual({
      main: ['continue', 'recent', 'cards', 'folder:a', 'folder:b', 'folder:c', 'folder:d'],
      side: ['pinned', 'knowledge:k', 'live', 'used', 'inbox'],
    });
    expect(addedCounts(out)).toEqual({
      continue: 1,
      pinned: 1,
      cards: 1,
      folder: 4,
      knowledge: 1,
      changed: 0,
      links: 0,
      trash: 0,
      activity: 0,
      waiting: 0,
      due: 0,
      calls: 0,
      forms: 0,
      automations: 0,
    });
    expect(normaliseHomeLayout(null)).toEqual(HOME_LAYOUT_DEFAULT);
  });

  it('opens a layout saved before Continue and Pinned were widgets with both on top, nothing else moved', () => {
    expect(
      normaliseHomeLayout({ main: [], side: ['recent', 'cards', 'inbox', 'live', 'used'] }),
    ).toEqual({
      main: ['continue'],
      side: ['pinned', 'recent', 'cards', 'inbox', 'live', 'used'],
    });
  });

  it('leaves one that was moved where it is and one that was removed off, however often it is read', () => {
    const kept = { main: ['recent', 'pinned'], side: ['inbox', 'live', 'used'], off: ['continue'] };
    expect(normaliseHomeLayout(kept)).toEqual(kept);
    expect(normaliseHomeLayout(normaliseHomeLayout(kept))).toEqual(kept);
    // Said to be off yet in a column: the column wins.
    expect(normaliseHomeLayout({ ...kept, off: ['continue', 'pinned'] })).toEqual(kept);
  });
});

describe('Continue and Pinned, sent and kept', () => {
  const others: HomeLayout = { main: ['recent'], side: ['inbox', 'live', 'used'] };

  it('always says which are off, so a save from a client that knows them is told from one that does not', () => {
    expect(homeLayoutToSave(HOME_LAYOUT_DEFAULT)).toEqual({ ...HOME_LAYOUT_DEFAULT, off: [] });
    expect(homeLayoutToSave(others).off).toEqual(['continue', 'pinned']);
    // Put back since: a stale `off` in hand never outlives it.
    expect(homeLayoutToSave({ ...HOME_LAYOUT_DEFAULT, off: ['pinned'] }).off).toEqual([]);
  });

  it('keeps each where the stored layout has it when an older client saves, and a removed one removed', () => {
    const stored: HomeLayout = {
      main: ['recent', 'continue'],
      side: ['inbox', 'live', 'pinned', 'used'],
    };
    expect(keepTopWidgets({ main: ['recent', 'used'], side: ['live', 'inbox'] }, stored)).toEqual({
      main: ['recent', 'continue', 'used'],
      side: ['live', 'inbox', 'pinned'],
    });
    expect(keepTopWidgets(others, { ...others, off: ['continue', 'pinned'] })).toEqual(others);
    expect(keepTopWidgets(others, null)).toEqual(HOME_LAYOUT_DEFAULT);
  });

  it('knows whether Pinned is on Home', () => {
    expect(pinnedOnHome(null)).toBe(true);
    expect(pinnedOnHome(others)).toBe(false);
  });
});

describe('isHomeLayout', () => {
  const core = ['inbox', 'live', 'used'];
  it('takes the core four with added widgets, and refuses repeats, limits and strangers', () => {
    expect(isHomeLayout(HOME_LAYOUT_DEFAULT)).toBe(true);
    expect(isHomeLayout({ main: ['recent', 'cards', 'knowledge:k'], side: core })).toBe(true);
    expect(isHomeLayout({ main: ['recent', 'cards'], side: ['inbox', 'live'] })).toBe(false);
    expect(isHomeLayout({ main: ['recent', 'folder:a', 'folder:a'], side: core })).toBe(false);
    expect(
      isHomeLayout({
        main: ['recent', 'knowledge:a', 'knowledge:b', 'knowledge:c', 'knowledge:d', 'knowledge:e'],
        side: core,
      }),
    ).toBe(false);
    expect(isHomeLayout({ main: ['recent', 'x:y'], side: core })).toBe(false);
    // Continue and Pinned: each once, in a column or off, never both, and nothing else is ever off.
    const off = (list: unknown, main: string[] = []) =>
      isHomeLayout({ main: ['recent', ...main], side: core, off: list });
    expect(off(['continue', 'pinned'])).toBe(true);
    expect(off([], ['pinned'])).toBe(true);
    expect(off(['pinned'], ['pinned'])).toBe(false);
    expect(off([], ['pinned', 'pinned'])).toBe(false);
    expect(off(['pinned', 'pinned'])).toBe(false);
    expect(off(['recent'])).toBe(false);
    expect(off('pinned')).toBe(false);
  });
});
