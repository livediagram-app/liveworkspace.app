import { describe, expect, it } from 'vitest';
import { dayLabel, presetSetup, type Item } from '@liveplanner/items';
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
    expect(svg).toContain(dayLabel('2026-12-30'));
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

  // plan-board.md "All Cards" and "Done columns": the other boards name its rows and say which cards are done.
  it('names an All Cards board’s rows from the plan, empty ones too, and strikes its done cards', () => {
    const el = {
      ...board(),
      planBoard: { ...presetSetup('all-cards'), layout: 'rows' },
    } as BoxedElement & { type: 'shape' };
    const items = new Map([
      ['a', item('a', 1, 'x1')],
      ['b', item('b', 3, 'x2')],
    ]);
    const statusNames = new Map([
      ['x1', 'Brewing'],
      ['x2', 'Served'],
      ['x3', 'Sent Back'],
    ]);
    const svg = svgBoxed(el, { items, statusNames, itemsDone: (s) => s === 'x2' });
    for (const name of statusNames.values()) expect(svg).toContain(name);
    const lines = (s: string) => (s.match(/<line/g) ?? []).length;
    expect(lines(svg)).toBe(lines(svgBoxed(el, { items, statusNames })) + 1);
  });

  // As on screen: a section over its WIP limit counts in the warning colour, and the foot is never drawn past.
  it('warns of a section over its limit, and draws nothing below the board', () => {
    const setup = presetSetup('kanban');
    const columns = setup.columns.map((c) => (c.status === 'todo' ? { ...c, wipLimit: 1 } : c));
    const items = new Map(['a', 'b', 'c'].map((id, i) => [id, item(id, i + 1, 'todo')]));
    expect(svgBoxed(board({ columns }), { items })).toMatch(/#b45309[^>]*>3 \/ 1</);
    // Tall enough for To Do's bar and none of its rows.
    for (let height = 90; height < 260; height += 5) {
      const svg = svgBoxed({ ...board({ columns }), height }, { items });
      const ys = [...svg.matchAll(/<text[^>]* y="([\d.]+)"/g)].map((m) => Number(m[1]));
      expect(Math.max(...ys), `${height} px`).toBeLessThanOrEqual(height);
    }
  });

  it('leaves out a due date the card’s type no longer has', () => {
    const note = { ...item('b', 2, 'todo'), type: 'note' };
    const svg = svgBoxed(board({ addTypes: undefined }), { items: new Map([['b', note]]) });
    expect(svg).toContain('Card 2');
    expect(svg).not.toContain(dayLabel('2026-12-30'));
    expect(svg).not.toContain('2026-12-30');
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
