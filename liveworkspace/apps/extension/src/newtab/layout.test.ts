import { describe, expect, it } from 'vitest';
import type { ItemView } from '../shared/types';
import {
  canMove,
  columns,
  DEFAULT_LAYOUT,
  moveWidget,
  normaliseLayout,
  showWidget,
  switchColumn,
} from './layout';
import { sections } from './sections';

const item = (id: string, extra: Partial<ItemView> = {}): ItemView => ({
  id,
  app: 'livediagram',
  title: id,
  url: `https://x/${id}`,
  teamId: null,
  updatedAt: 1,
  summary: null,
  editor: null,
  call: null,
  ...extra,
});

describe('the new tab’s layout', () => {
  it('reads a stored layout safely, adding what it lacks in its default place', () => {
    expect(normaliseLayout(undefined)).toEqual(DEFAULT_LAYOUT);
    const read = normaliseLayout({
      backdrop: 'nope',
      greeting: false,
      widgets: [{ id: 'inbox', side: false, on: false }, { id: 'inbox' }, { id: 'odd' }],
    });
    expect(read.backdrop).toBe('workspace');
    expect(read.greeting).toBe(false);
    expect(read.make).toBe(true);
    expect(read.widgets.map((w) => w.id)).toEqual(['inbox', 'recent', 'live', 'due']);
    expect(read.widgets[0]).toEqual({ id: 'inbox', side: false, on: false });
  });

  it('moves widgets within a column and across, and hides them', () => {
    expect(columns(DEFAULT_LAYOUT)).toEqual({ main: ['recent'], side: ['live', 'due', 'inbox'] });
    expect(canMove(DEFAULT_LAYOUT, 'recent', -1)).toBe(false);
    expect(canMove(DEFAULT_LAYOUT, 'live', -1)).toBe(false);
    const down = moveWidget(DEFAULT_LAYOUT, 'live', 1);
    expect(columns(down).side).toEqual(['due', 'live', 'inbox']);
    const across = switchColumn(down, 'inbox');
    expect(columns(across)).toEqual({ main: ['recent', 'inbox'], side: ['due', 'live'] });
    expect(columns(showWidget(across, 'recent', false)).main).toEqual(['inbox']);
    expect(moveWidget(DEFAULT_LAYOUT, 'recent', 1)).toBe(DEFAULT_LAYOUT);
  });
});

describe('the new tab’s sections', () => {
  it('shows each item once: Continue, Pinned, Live Now, then Recent', () => {
    const s = sections({
      recent: [
        item('pinned'),
        item('a'),
        item('b'),
        item('c'),
        item('d'),
        item('e', { editor: 'Sam' }),
        item('f'),
      ],
      pins: [item('pinned')],
      live: [
        { itemId: 'a', app: 'livehuddle', title: 'a', people: 1, names: [], link: 'l' },
        { itemId: 'z', app: 'livehuddle', title: 'z', people: 2, names: ['Jo'], link: 'l2' },
      ],
    });
    expect(s.continued?.id).toBe('a');
    expect(s.runners.map((i) => i.id)).toEqual(['b', 'c', 'd']);
    expect(s.pins.map((i) => i.id)).toEqual(['pinned']);
    expect(s.live.map((r) => (r.kind === 'call' ? r.call.itemId : r.item.id))).toEqual(['z', 'e']);
    expect(s.recent.map((i) => i.id)).toEqual(['f']);
  });
});
