import { describe, expect, it } from 'vitest';
import { presetSetup, type Item } from '@liveplanner/items';
import { svgBoxed } from './svg-render';
import { planBoardFitHeight } from './svg-render-plan';
import { createShape } from './shape-factory';
import type { BoxedElement } from './index';

// docs/specs/026-plan/board-layouts.md "Everything else in Rows": an image of a Rows board draws its sections of rows.
const by = { id: 'p', name: 'P', color: '#000000' };
const item = (id: string, key: number, status: string): Item => ({
  id,
  type: 'task',
  key,
  rank: `a${key}`,
  fields: { title: `Card ${key}`, status, ...(key === 2 ? { due: '2026-12-30' } : {}) },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: by,
  updatedBy: by,
});

const board = (over: Record<string, unknown> = {}) =>
  ({
    ...createShape('plan-board', 0, 0),
    height: 420,
    planBoard: { ...presetSetup('kanban'), layout: 'rows', ...over },
  }) as BoxedElement & { type: 'shape' };

describe('a Rows board image', () => {
  it('draws each section with its rows, a done row ticked, and fits every row', () => {
    const items = new Map(
      Array.from({ length: 14 }, (_, i) => {
        const id = `c${i}`;
        return [id, item(id, i + 1, i === 0 ? 'done' : 'todo')] as const;
      }),
    );
    const svg = svgBoxed(board(), { items });
    expect(svg).toContain('To Do');
    expect(svg).toContain('Card 2');
    expect(svg).toContain('2026-12-30');
    expect(svg).toMatch(/\+\d+ more/);
    const fit = planBoardFitHeight(board(), items, 'light');
    expect(fit).toBeGreaterThan(420);
    expect(svgBoxed({ ...board(), height: fit }, { items })).not.toMatch(/\+\d+ more/);
  });

  it('leaves the tick circles out when they are off, and draws an empty board', () => {
    const items = new Map([['a', item('a', 1, 'todo')]]);
    const on = svgBoxed(board(), { items });
    const off = svgBoxed(board({ rows: { ticks: false } }), { items });
    expect((on.match(/<circle/g) ?? []).length).toBeGreaterThan(
      (off.match(/<circle/g) ?? []).length,
    );
    expect(svgBoxed(board(), { items: new Map() })).toContain('Backlog');
    expect(planBoardFitHeight(board(), new Map(), 'light')).toBe(420);
  });

  it('draws a field-sectioned board by its sections', () => {
    const a = {
      ...item('a', 1, 'todo'),
      fields: {
        title: 'Mine',
        status: 'todo',
        assignee: { id: 'u', name: 'Sam', color: '#7c3aed' },
      },
    };
    const svg = svgBoxed(board({ rows: { sectionBy: 'assignee' } }), {
      items: new Map([['a', a]]),
    });
    expect(svg).toContain('Sam');
    expect(svg).toContain('Mine');
  });
});
