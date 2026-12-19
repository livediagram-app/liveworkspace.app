import { describe, expect, it } from 'vitest';
import { ICON_DND_MIME, PALETTE_DND_MIME } from '@/lib/dnd-mime';
import type { PaletteTileDef } from './palette-tile-defs';
import { QUICK_PICK_STARTERS, quickPickIds } from '@/lib/quick-pick';
import { paletteCategoriesFor } from './palette-layouts';
import { quickPickable, tileForDrag, tileForPending } from './quick-pick-use';

// Which tile is being used, for Quick Pick (docs/specs/007-editor/toolbar-layout.md "Quick Pick").

const def = (id: string, action: PaletteTileDef['action'], extra: Partial<PaletteTileDef> = {}) =>
  ({
    id,
    label: id,
    description: '',
    section: 'shapes',
    icon: null,
    action,
    ...extra,
  }) as PaletteTileDef;

const SQUARE = def('shapes:square', { type: 'shape', kind: 'square' });
const POLL = def('session:poll', { type: 'shape', kind: 'session-button', session: 'vote' });
const STICKY = def('tools:sticky', { type: 'sticky' });
const PEN = def('tools:shape-pen', { type: 'shape-pen' });
const OPENER = def('open:aws', { type: 'open', category: 'icons' });
const CARD = def('tools:card', { type: 'shape', kind: 'card' }, { variants: [SQUARE] });
const IMAGE = def('tools:image', { type: 'image' }, { needsImage: true });
const ICON = def('icon:star', { type: 'icon', iconId: 'star' });

describe('quickPickable', () => {
  it('takes each placing tile once, in order, leaving out openers, presets and an image without uploads', () => {
    const cats = [
      { tiles: [SQUARE, OPENER, CARD] },
      { tiles: [SQUARE, STICKY, IMAGE] },
      { tiles: null },
    ];
    expect(quickPickable(cats, false).map((t) => t.id)).toEqual(['shapes:square', 'tools:sticky']);
    expect(quickPickable(cats, true).map((t) => t.id)).toEqual([
      'shapes:square',
      'tools:sticky',
      'tools:image',
    ]);
  });
});

describe('tileForPending', () => {
  it('finds the tile that lights for what is armed, and none for nothing', () => {
    const tiles = [SQUARE, POLL, STICKY, PEN];
    expect(tileForPending(tiles, null)).toBeNull();
    expect(tileForPending(tiles, { type: 'shape', kind: 'square' })).toBe(SQUARE);
    expect(tileForPending(tiles, { type: 'shape', kind: 'session-button', session: 'vote' })).toBe(
      POLL,
    );
    expect(tileForPending(tiles, { type: 'freehand', variant: 'shape-pen' })).toBe(PEN);
    expect(tileForPending(tiles, { type: 'text' })).toBeNull();
  });
});

describe('tileForDrag', () => {
  const carrying = (mime: string, value: string) => ({
    getData: (t: string) => (t === mime ? value : ''),
  });

  it('reads back the tile a drag carries, its choice included', () => {
    const tiles = [SQUARE, POLL, STICKY, PEN, ICON];
    expect(tileForDrag(tiles, carrying(PALETTE_DND_MIME, 'square'))).toBe(SQUARE);
    expect(tileForDrag(tiles, carrying(PALETTE_DND_MIME, 'session-button|vote'))).toBe(POLL);
    expect(tileForDrag(tiles, carrying(PALETTE_DND_MIME, 'sticky'))).toBe(STICKY);
    expect(tileForDrag(tiles, carrying(ICON_DND_MIME, 'star'))).toBe(ICON);
  });

  it('finds nothing for a drag that carries no tile, or no drag at all', () => {
    expect(tileForDrag([SQUARE], carrying(PALETTE_DND_MIME, 'cloud'))).toBeNull();
    expect(tileForDrag([SQUARE], null)).toBeNull();
  });
});

// Work Tracker 1977: the Arrow and the Line moved from Draw to Shapes' Basic. Quick Pick still holds each once.
describe('Quick Pick over the real palettes', () => {
  it.each(['diagram', 'workshop'] as const)(
    'offers the Arrow and the Line once each in %s',
    (mode) => {
      const ids = quickPickable(paletteCategoriesFor(mode), true).map((t) => t.id);
      for (const id of ['tools:arrow', 'tools:line'])
        expect(
          ids.filter((x) => x === id),
          id,
        ).toHaveLength(1);
      const slots = quickPickIds(['tools:arrow'], QUICK_PICK_STARTERS[mode], new Set(ids));
      expect(slots.filter((x) => x === 'tools:arrow')).toHaveLength(1);
    },
  );
});
