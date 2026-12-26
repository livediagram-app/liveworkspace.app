import { describe, expect, it } from 'vitest';
import { presetSetup, type Item } from '@liveplanner/items';
import { createShape, type Tab } from '@liveplanner/project';
import { renderTabToSvg } from './export-tab';

// docs/specs/026-plan/plan-board.md "Hide writing": the export is the canvas the person making it sees.
const card = (id: string): Item => {
  const by = { id, name: id, color: '#112233' };
  return {
    id,
    type: 'task',
    key: 1,
    rank: id,
    fields: { title: `${id} wrote`, status: 'todo' },
    rev: 1,
    createdAt: 0,
    updatedAt: 0,
    createdBy: by,
    updatedBy: by,
  };
};

describe('an SVG export of a board that hides writing', () => {
  it("shows the exporter's cards and no one else's", () => {
    const board = {
      ...createShape('plan-board', 0, 0),
      planBoard: { ...presetSetup('kanban'), hideWriting: true },
    };
    const tab = { id: 't', name: 'Retro', elements: [board] } as unknown as Tab;
    const items = new Map([card('me'), card('them')].map((i) => [i.id, i] as const));
    const svg = renderTabToSvg(tab, { items, viewerId: 'me' });
    expect(svg).toContain('me wrote');
    expect(svg).not.toContain('them wrote');
  });
});
