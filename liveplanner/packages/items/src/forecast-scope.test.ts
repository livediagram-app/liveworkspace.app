import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  forecastBoards,
  forecastProjects,
  forecastScope,
  type ForecastBoard,
} from './forecast-scope';
import { ITEM_TYPES } from './item-types';
import type { Item } from './item';
import type { PlanBoardSetup } from './board';
import type { StatusPhase } from './plan-views';
import { ALI, item } from './test-items';

// docs/specs/026-plan/forecast.md "What it forecasts"; blueprint forecast.md F1.

const setup = (extra: Partial<PlanBoardSetup> = {}): PlanBoardSetup =>
  ({
    title: 'Sprint',
    columns: [
      { id: 'c1', name: 'To Do', status: 'todo' },
      { id: 'c2', name: 'Doing', status: 'doing' },
      { id: 'c3', name: 'Done', status: 'done', done: true },
    ],
    ...extra,
  }) as PlanBoardSetup;
const phases = new Map<string, StatusPhase>([
  ['todo', 'todo'],
  ['doing', 'doing'],
  ['done', 'done'],
]);

const project = item({ title: 'Launch', status: 'doing' }, { type: 'project' });
const cards = [
  project,
  item({ title: 'A', status: 'todo', parent: project.id, assignee: ALI }),
  item({ title: 'B', status: 'doing', parent: project.id }),
  item({ title: 'C', status: 'done', parent: project.id }),
  item({ title: 'D', status: 'todo' }, { type: 'bug' }),
  item({ title: 'E', status: 'todo', archived: true }),
  item({ title: 'F', status: 'trash', parent: project.id }),
  item({ title: 'G', status: 'elsewhere' }),
];
const items = new Map<string, Item>(cards.map((c) => [c.id, c]));
const boards: ForecastBoard[] = [{ elementId: 'b1', setup: setup() }];
const base = { boards, items, types: ITEM_TYPES, phases };

describe('forecast scope', () => {
  it("counts a board's open cards: not done, not archived or trashed, in its columns", () => {
    const s = forecastScope({ ...base, scope: 'board', board: 'b1' });
    // Launch (doing), A, B and D open; C done; E archived, F trashed, G off the board.
    expect(s.open).toBe(4);
    expect(s.total).toBe(5);
    expect([...s.types].sort()).toEqual(['bug', 'project', 'task']);
    expect(s.missing).toBeNull();
  });

  it('keeps to the types a board shows', () => {
    const s = forecastScope({
      ...base,
      boards: [{ elementId: 'b1', setup: setup({ addTypes: ['project'] }) }],
      scope: 'board',
      board: 'b1',
    });
    expect(s).toMatchObject({ open: 1, total: 1 });
    expect([...s.types]).toEqual(['project']);
  });

  it("narrows to the board's filter: words, a type, a person, field chips", () => {
    expect(
      forecastScope({ ...base, scope: 'filter', board: 'b1', quick: { type: 'bug' } }).open,
    ).toBe(1);
    expect(
      forecastScope({ ...base, scope: 'filter', board: 'b1', quick: { person: ALI.id } }).open,
    ).toBe(1);
    expect(
      forecastScope({ ...base, scope: 'filter', board: 'b1', quick: { text: 'b' } }).open,
    ).toBe(1);
    const chips = forecastScope({
      ...base,
      scope: 'filter',
      board: 'b1',
      quick: { filters: [{ by: 'status', key: 's:todo' }] },
    });
    expect(chips.open).toBe(2);
    // No filter: the whole board.
    expect(forecastScope({ ...base, scope: 'filter', board: 'b1' }).open).toBe(4);
  });

  it("counts a card's open children by status phase", () => {
    const s = forecastScope({ ...base, scope: 'project', project: project.id });
    expect(s).toMatchObject({ open: 2, total: 3, missing: null });
    expect([...s.types]).toEqual(['task']);
  });

  it('says when its board or card is gone', () => {
    expect(forecastScope({ ...base, scope: 'board', board: 'gone' }).missing).toBe('board');
    expect(forecastScope({ ...base, scope: 'project', project: 'gone' }).missing).toBe('project');
    expect(forecastScope({ ...base, scope: 'project' }).missing).toBe('project');
  });

  it('offers every board but All Cards and Archive boards, and cards with live children, Projects first', () => {
    const all = [
      ...boards,
      { elementId: 'b2', setup: setup({ allCards: true }) },
      { elementId: 'b3', setup: setup({ archive: true }) },
    ];
    expect(forecastBoards(all).map((b) => b.elementId)).toEqual(['b1']);
    expect(forecastScope({ ...base, boards: all, scope: 'board', board: 'b2' }).open).toBe(0);
    expect(forecastProjects(items, ITEM_TYPES).map((c) => c.id)).toEqual([project.id]);
    // A second project, made later, and a trashed one: by number, the trashed one left out.
    const later = item({ title: 'Later', status: 'todo' }, { type: 'project' });
    const gone = item({ title: 'Gone', status: 'trash' }, { type: 'project' });
    const more = new Map(items);
    for (const c of [
      later,
      gone,
      item({ title: 'H', status: 'todo', parent: later.id }),
      item({ title: 'I', status: 'todo', parent: gone.id }),
    ])
      more.set(c.id, c);
    expect(forecastProjects(more, ITEM_TYPES).map((c) => c.id)).toEqual([project.id, later.id]);
  });

  it('reads a 2,000 card plan in a few milliseconds', () => {
    const many = new Map<string, Item>();
    for (let i = 0; i < 2_000; i++) {
      const c = item({ title: `Card ${i}`, status: i % 3 ? 'todo' : 'done', parent: project.id });
      many.set(c.id, c);
    }
    many.set(project.id, project);
    const ms = cpuMsOf(() => {
      forecastScope({
        ...base,
        items: many,
        scope: 'filter',
        board: 'b1',
        quick: { text: 'card 1' },
      });
      forecastScope({ ...base, items: many, scope: 'project', project: project.id });
    });
    expect(ms).toBeLessThan(cpuBudgetMs(60));
  });
});
