// The `pinnedTools` preference (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Remembered"; blueprint FM13):
// reading it safely, the bar's order, defaults overridden and staying so, one list per mode, and its caps.
import { describe, expect, it } from 'vitest';
import {
  PINNED_TOOLS_MAX_IDS,
  PINNED_TOOLS_MAX_SCOPES,
  pinnedToolIds,
  readPinnedTools,
  setToolPinned,
  toolName,
} from './tool-pins';

describe('readPinnedTools', () => {
  it('reads nothing pinned from anything malformed', () => {
    for (const raw of [undefined, null, 3, 'x', [], [1]]) expect(readPinnedTools(raw)).toEqual({});
    expect(readPinnedTools({ all: 'x', draw: [] })).toEqual({});
  });

  it('keeps each mode’s ids, dropping what is not an id, repeats and the over-long', () => {
    expect(
      readPinnedTools({
        all: { on: ['a', 2, 'a', '', 'b', 'x'.repeat(65)], off: ['c'] },
        workshop: { on: ['t'] },
      }),
    ).toEqual({ all: { on: ['a', 'b'], off: ['c'] }, workshop: { on: ['t'], off: [] } });
  });

  it('caps the ids and the modes it keeps', () => {
    const many = Array.from({ length: 40 }, (_, i) => `t${i}`);
    expect(readPinnedTools({ all: { on: many } }).all!.on).toHaveLength(PINNED_TOOLS_MAX_IDS);
    const modes = Object.fromEntries(many.map((m) => [m, { on: ['a'] }]));
    expect(Object.keys(readPinnedTools(modes))).toHaveLength(PINNED_TOOLS_MAX_SCOPES);
  });
});

describe('pinnedToolIds', () => {
  it('shows the defaults with nothing stored', () => {
    expect(pinnedToolIds(undefined, ['timer', 'vote'])).toEqual(['timer', 'vote']);
  });

  it('puts the defaults first, then the tools pinned, in the order pinned', () => {
    expect(pinnedToolIds({ on: ['search', 'ask'], off: [] }, ['timer'])).toEqual([
      'timer',
      'search',
      'ask',
    ]);
  });

  it('leaves out a default unpinned, and moves one pinned again to the end', () => {
    expect(pinnedToolIds({ on: [], off: ['vote'] }, ['timer', 'vote'])).toEqual(['timer']);
    expect(pinnedToolIds({ on: ['timer'], off: [] }, ['timer', 'vote'])).toEqual(['vote', 'timer']);
  });
});

describe('setToolPinned', () => {
  it('pins to the end of the mode’s list', () => {
    let pins = setToolPinned({}, 'all', 'search', true, false);
    pins = setToolPinned(pins, 'all', 'ask', true, false);
    expect(pinnedToolIds(pins.all, [])).toEqual(['search', 'ask']);
  });

  it('unpins a tool, and keeps a default unpinned as one', () => {
    let pins = setToolPinned({}, 'all', 'search', true, false);
    pins = setToolPinned(pins, 'all', 'search', false, false);
    expect(pins.all).toEqual({ on: [], off: [] });
    pins = setToolPinned(pins, 'all', 'timer', false, true);
    expect(pins.all).toEqual({ on: [], off: ['timer'] });
    // The default stays overridden however the defaults come back.
    expect(pinnedToolIds(pins.all, ['timer', 'vote'])).toEqual(['vote']);
  });

  it('pins a default back, after the rest', () => {
    let pins = setToolPinned({}, 'workshop', 'timer', false, true);
    pins = setToolPinned(pins, 'workshop', 'timer', true, true);
    expect(pins.workshop).toEqual({ on: ['timer'], off: [] });
    expect(pinnedToolIds(pins.workshop, ['timer', 'vote'])).toEqual(['vote', 'timer']);
  });

  it('keeps each mode’s pins apart', () => {
    let pins = setToolPinned({}, 'diagram', 'search', true, false);
    pins = setToolPinned(pins, 'workshop', 'vote', false, true);
    expect(pins).toEqual({
      diagram: { on: ['search'], off: [] },
      workshop: { on: [], off: ['vote'] },
    });
  });

  it('drops the mode written longest ago past the cap', () => {
    let pins = {};
    for (let i = 0; i <= PINNED_TOOLS_MAX_SCOPES; i += 1)
      pins = setToolPinned(pins, `m${i}`, 'a', true, false);
    const modes = Object.keys(pins);
    expect(modes).toHaveLength(PINNED_TOOLS_MAX_SCOPES);
    expect(modes).not.toContain('m0');
    expect(modes.at(-1)).toBe(`m${PINNED_TOOLS_MAX_SCOPES}`);
  });
});

it('names a tool without the ellipsis that says it opens outside Tools', () => {
  expect(toolName('Search…')).toBe('Search');
  expect(toolName('Timer')).toBe('Timer');
});
