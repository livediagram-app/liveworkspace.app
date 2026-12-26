import { describe, expect, it } from 'vitest';
import { dayLabel, presetSetup, type Item } from '@liveplanner/items';
import { svgBoxed } from './svg-render';
import { createShape } from './shape-factory';
import type { BoxedElement } from './index';

// docs/specs/026-plan/plan-board.md "Hide writing": a picture of the board is face-down as its canvas is.
const card = (id: string, author: string): Item => {
  const by = { id: author, name: author, color: author === 'me' ? '#112233' : '#abcdef' };
  return {
    id,
    type: 'task',
    key: id === 'a' ? 71 : 72,
    rank: id,
    fields: { title: `${author} wrote`, status: 'todo', due: '2026-12-30' },
    rev: 1,
    createdAt: 0,
    updatedAt: 0,
    createdBy: by,
    updatedBy: by,
  };
};
const items = new Map([card('a', 'me'), card('b', 'them')].map((i) => [i.id, i] as const));
const draw = (layout: 'columns' | 'rows', hideWriting: boolean, viewerId?: string) =>
  svgBoxed(
    {
      ...createShape('plan-board', 0, 0),
      height: 900,
      planBoard: { ...presetSetup('kanban'), layout, hideWriting },
    } as BoxedElement & { type: 'shape' },
    { items, viewerId },
  );
const count = (svg: string, of: string) => svg.split(of).length - 1;

describe.each([
  ['columns', 'Hidden until reveal'],
  ['rows', 'Hidden card'],
] as const)('a %s board that hides writing', (layout, words) => {
  it("draws everyone else's cards face-down, and the viewer's own as they are", () => {
    const svg = draw(layout, true, 'me');
    expect(svg).toContain('me wrote');
    expect(svg).not.toContain('them wrote');
    expect([count(svg, words), count(svg, dayLabel('2026-12-30'))]).toEqual([1, 1]);
  });

  it('draws every card face-down in a picture made for nobody in particular', () => {
    const svg = draw(layout, true);
    expect(svg).not.toContain('wrote');
    expect(count(svg, words)).toBe(2);
  });

  it('draws every card once it is revealed', () => {
    const svg = draw(layout, false, 'me');
    expect([count(svg, 'wrote'), count(svg, words)]).toEqual([2, 0]);
  });
});
