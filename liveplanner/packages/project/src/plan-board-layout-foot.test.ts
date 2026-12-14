import { describe, expect, it } from 'vitest';
import { presetSetup, type Item } from '@liveplanner/items';
import { PLAN_LANE_HEAD_H, planBoardLayout } from './plan-board-layout';
import { planCardFace } from './svg-render-plan-card';
import { planPalette } from './plan-palette';
import { createShape } from './shape-factory';
import type { BoxedElement } from './index';

// docs/specs/026-plan/plan-board.md "Both elements everywhere": nothing an exported board draws runs over anything
// else, a lane's name and a column's "+n more" line among them, and a face's bits keep the card's right inset.

const card = (id: string, key: number, fields: Item['fields']): Item => ({
  id,
  type: 'task',
  key,
  rank: `a${String(key).padStart(3, '0')}`,
  fields,
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: { id: 'p', name: 'Sam', color: '#2563eb' },
  updatedBy: { id: 'p', name: 'Sam', color: '#2563eb' },
});

describe('an exported swimlane board short of room', () => {
  it('keeps every lane name clear of the columns’ "+n more" lines', () => {
    // Three people with many cards each: the board cannot hold every lane.
    const people = ['Priya Nair', 'Sam Lee', 'Ada Moss'].map((name, i) => ({
      id: `p${i}`,
      name,
      color: '#16a34a',
    }));
    const items = new Map<string, Item>();
    let key = 0;
    for (const who of people)
      for (let k = 0; k < 4; k++) {
        key += 1;
        items.set(
          `c${key}`,
          card(`c${key}`, key, { title: `Card ${key}`, status: 'todo', assignee: who }),
        );
      }
    for (const height of [260, 300, 340, 380, 420]) {
      const board = {
        ...createShape('plan-board', 0, 0),
        height,
        planBoard: { ...presetSetup('kanban'), swimlaneBy: 'assignee' },
      } as BoxedElement;
      const layout = planBoardLayout(board, items)!;
      const hidden = layout.columns.some((c) => c.hidden > 0);
      expect(hidden, `${height}`).toBe(true);
      const col = layout.columns[0]!;
      const moreTop = col.y + col.height - 10 - 12;
      for (const lane of layout.lanes)
        expect(lane.y + PLAN_LANE_HEAD_H, `${height}: ${lane.label}`).toBeLessThanOrEqual(
          moreTop + 2,
        );
      // Every card is placed or counted.
      const counted = layout.columns.reduce((n, c) => n + c.cards.length + c.hidden, 0);
      expect(counted).toBe(items.size);
      // No card sits in the foot's room.
      for (const c of layout.columns)
        for (const slot of c.cards) expect(slot.y + slot.height).toBeLessThanOrEqual(moreTop + 2);
    }
  });
});

describe('a priority’s name on an exported face', () => {
  it('ends at the card’s right inset whatever the word', () => {
    const palette = planPalette('light');
    const ends = ['low', 'medium', 'high', 'urgent'].map((priority) => {
      const svg = planCardFace(card('a', 1, { title: 'T', priority }), 0, 0, 260, { palette }).svg;
      const m = svg.match(
        /<text x="([\d.]+)"[^>]*text-anchor="end"[^>]*>(Low|Medium|High|Urgent)<\/text>/,
      );
      expect(m, priority).not.toBeNull();
      return Number(m![1]);
    });
    expect(new Set(ends).size).toBe(1);
    expect(ends[0]).toBe(260 - 12);
  });
});
