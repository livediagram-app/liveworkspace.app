// @vitest-environment jsdom
// Publish Roadmap's preview (docs/specs/026-plan/public-roadmap.md "The dialog"): the page built from the editor's own
// cards with the public route's allowlist, a few cards a column with the whole count, rebuilt only when what changes
// the page changes, and the chosen columns empty without an editor.
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { RoadmapBoard, RoadmapSettings } from '@liveplanner/api-schema';
import { ITEM_TYPES, presetSetup, type Item } from '@liveplanner/items';
import { EditorContext } from '@/app/project/[id]/EditorContext';
import { ROADMAP_PREVIEW_CARDS, useRoadmapPreview } from './use-roadmap-preview';

const setup = presetSetup('kanban');
const BOARD: RoadmapBoard = {
  id: 'b1',
  title: 'Product',
  tabId: 't1',
  tabName: 'Board',
  columns: setup.columns.map((c) => ({ status: c.status, name: c.name, color: null })),
  types: [{ id: 'task', name: 'Task', glyph: 'task', color: '#000' }],
  publishable: true,
};
const first = setup.columns[0]!.status;
const SETTINGS: RoadmapSettings = {
  title: 'Product',
  columns: [first],
  types: ['task'],
  fields: ['description'],
  voting: true,
  formCode: null,
};

const PERSON = { id: 'p-secret', name: 'Secret', color: '#123456' };
let n = 0;
const card = (fields: Item['fields']): Item => {
  n += 1;
  return {
    id: `c${n}`,
    type: 'task',
    key: n,
    rank: `a${String(n).padStart(3, '0')}`,
    fields: { status: first, ...fields },
    rev: 1,
    createdAt: 1,
    updatedAt: 1,
    createdBy: PERSON,
    updatedBy: PERSON,
  };
};
const cards = Array.from({ length: 7 }, (_, i) =>
  card({ title: `Card ${i}`, description: 'Shown', assignee: PERSON }),
);

function editor(items: readonly Item[]) {
  const value = {
    tabs: [
      {
        id: 't1',
        name: 'Board',
        elements: [{ id: 'b1', type: 'shape', shape: 'plan-board', planBoard: setup }],
      },
    ],
    plan: { context: { items: new Map(items.map((i) => [i.id, i])), types: ITEM_TYPES } },
  };
  return ({ children }: { children: ReactNode }) => (
    <EditorContext.Provider value={value as never}>{children}</EditorContext.Provider>
  );
}

describe('useRoadmapPreview', () => {
  it('builds the page from the board’s cards: the allowlist, a few cards a column, the whole count', () => {
    const { result } = renderHook(() => useRoadmapPreview(BOARD, SETTINGS), {
      wrapper: editor(cards),
    });
    const [column] = result.current!.columns;
    expect(column!.count).toBe(7);
    expect(column!.cards).toHaveLength(ROADMAP_PREVIEW_CARDS);
    expect(column!.cards[0]).toMatchObject({
      id: cards[0]!.id,
      title: 'Card 0',
      votes: 0,
      voted: false,
    });
    // The chosen field is on the card; nothing outside the allowlist is (the public route's own builder).
    expect(JSON.stringify(column!.cards[0])).toContain('Shown');
    expect(JSON.stringify(column!.cards[0])).not.toContain('createdBy');
    expect(result.current!.look).not.toBeNull();
  });

  it('keeps the page while only the title changes, and rebuilds it for a new field', () => {
    const { result, rerender } = renderHook(({ s }) => useRoadmapPreview(BOARD, s), {
      wrapper: editor(cards),
      initialProps: { s: SETTINGS },
    });
    const before = result.current;
    rerender({ s: { ...SETTINGS, title: 'Another', columns: [...SETTINGS.columns] } });
    expect(result.current).toBe(before);
    rerender({ s: { ...SETTINGS, fields: ['description', 'number'] } });
    expect(result.current).not.toBe(before);
    expect(result.current!.columns[0]!.cards[0]!.number).toBe(cards[0]!.key);
  });

  it('draws the chosen columns empty with no editor, and nothing without a board', () => {
    const { result } = renderHook(() => useRoadmapPreview(BOARD, SETTINGS));
    expect(result.current).toEqual({
      look: null,
      columns: [
        {
          name: setup.columns[0]!.name,
          color: setup.columns[0]!.color ?? null,
          count: 0,
          cards: [],
        },
      ],
    });
    expect(renderHook(() => useRoadmapPreview(null, SETTINGS)).result.current).toBeNull();
  });

  it('draws the columns empty while the board is on no tab', () => {
    const { result } = renderHook(
      () => useRoadmapPreview({ ...BOARD, id: 'elsewhere' }, SETTINGS),
      { wrapper: editor(cards) },
    );
    expect(result.current!.look).toBeNull();
    expect(result.current!.columns[0]!.count).toBe(0);
  });
});
