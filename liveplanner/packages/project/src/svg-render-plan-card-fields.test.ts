import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, presetSetup, type Item, type ItemTypeDef } from '@liveplanner/items';
import { renderElementsToSvg, svgBoxed } from './svg-render';
import { createShape } from './shape-factory';
import { planPalette } from './plan-palette';
import { planCardFace } from './svg-render-plan-card';
import type { BoxedElement, Tab } from './index';

// docs/specs/026-plan/plan-board.md "Both elements everywhere": an exported card face carries the fields the live
// face does (its type's Display alone), whatever field list an older board stored, and the priority as signal bars.

const card = (fields: Item['fields'], extra: Partial<Item> = {}): Item => ({
  id: 'a',
  type: 'task',
  key: 1,
  rank: 'i',
  fields,
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: { id: 'p', name: 'Sam', color: '#2563eb' },
  updatedBy: { id: 'p', name: 'Sam', color: '#2563eb' },
  ...extra,
});

// A Task offering Attachments too, so its Detailed Display places every field the card holds.
const base = ITEM_TYPES.find((t) => t.id === 'task')!;
const task: ItemTypeDef = {
  ...base,
  fields: [...new Set([...base.fields, 'attachments'])],
};
const types = [task, ...ITEM_TYPES.filter((t) => t.id !== 'task')];

const picture = (id: string) => ({ id, name: `${id}.png`, size: 10, type: 'image/png' });

// A card with a value for every field its type's Detailed Display places.
const everything = card({
  title: 'Ship the launch',
  status: 'todo',
  description: 'Write the notes',
  priority: 'high',
  labels: ['Launch'],
  due: '2026-12-24',
  estimate: 5,
  checklist: [
    { id: 'c1', text: 'One', done: true },
    { id: 'c2', text: 'Two', done: false },
    { id: 'c3', text: 'Three', done: false },
  ],
  attachments: [picture('p1'), picture('p2')],
  assignee: { id: 'q', name: 'Ada Lovelace', color: '#16a34a' },
});

// A board that stored an older, shorter field list: labels, checklist, comments and the assignee only.
const olderBoard = (height = 900): BoxedElement => ({
  ...createShape('plan-board', 0, 0),
  width: 1400,
  height,
  planBoard: {
    ...presetSetup('kanban'),
    cardFields: ['labels', 'checklist', 'comments', 'assignee'],
  },
});

// What every face field draws, each checked on its own.
function expectEveryField(svg: string) {
  expect(svg).toContain('Write the notes');
  expect(svg).toContain('Due ');
  expect(svg).toContain('Est 5');
  expect(svg).toContain('✓ 1/3');
  expect(svg).toContain('Launch');
  expect(svg).toContain('>AL<');
  // Two pictures: the image glyph and the count.
  expect(svg).toMatch(/<g transform="translate\([^)]*\) scale\(0\.46\)"[^>]*><rect x="3" y="3"/);
  expect(svg).toContain('>2</text>');
  // The priority as signal bars, the third lit for High, with its name in the header; no dot.
  expect(svg.match(/width="3" height="(4|7|10)" rx="1" fill="#ea580c"/g)).toHaveLength(3);
  expect(svg).not.toContain('fill-opacity="0.22"');
  expect(svg).toContain('>High</text>');
  expect(svg).not.toMatch(/<circle [^>]*r="4" fill="#ea580c"/);
}

describe('an exported card face', () => {
  it('carries every field the live face does on a board that stored an older field list', () => {
    const items = new Map([['a', everything]]);
    expectEveryField(svgBoxed(olderBoard(), { items, itemTypes: types }));
  });

  it('draws the same in a Dashboard slot’s picture of the board, through the one renderer', () => {
    const items = new Map([['a', everything]]);
    const tab: Tab = { id: 't', name: 'Board', kind: 'board', elements: [olderBoard(600)] };
    expectEveryField(renderElementsToSvg(tab, { items, itemTypes: types }));
  });

  it('dims the unlit bars of a lower priority, and names it only in the header', () => {
    const palette = planPalette('light');
    const low = planCardFace(card({ title: 'Tidy', priority: 'low' }), 0, 0, 260, { palette }).svg;
    expect(low.match(/fill="#64748b" fill-opacity="0\.22"/g)).toHaveLength(2);
    expect(low).toContain('>Low</text>');
    const minimal = planCardFace(card({ title: 'Tidy', priority: 'low' }), 0, 0, 260, {
      palette,
      size: 'minimal',
      types: [
        {
          id: 'task',
          label: 'Task',
          color: '#2563eb',
          glyph: 'check',
          fields: ['priority'],
          display: { minimal: { lead: ['priority'] } },
        } as never,
      ],
    }).svg;
    expect(minimal.match(/width="3" height="(4|7|10)"/g)).toHaveLength(3);
    expect(minimal).not.toContain('>Low</text>');
  });

  it('draws no pictures bit for a card without any', () => {
    const palette = planPalette('light');
    const none = planCardFace(card({ title: 'Plain' }), 0, 0, 260, { palette }).svg;
    expect(none).not.toContain('scale(0.46)');
  });

  it('still narrows to a caller’s own field list when given one', () => {
    const palette = planPalette('light');
    const face = planCardFace(everything, 0, 0, 300, { palette, boardFields: ['labels'] }).svg;
    expect(face).toContain('Launch');
    expect(face).not.toContain('Est 5');
    expect(face).not.toContain('>High</text>');
  });
});
