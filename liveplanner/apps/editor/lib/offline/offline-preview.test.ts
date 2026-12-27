// An Offline plan's preview (docs/specs/013-workspace/explorer-home.md "Previews"): its first tab drawn from the stored
// plan in light and dark, a board with its cards, a Sheet with its cells, a Form tab as its form; nothing for a
// Dashboard, an empty plan or an empty tab.
import { describe, expect, it } from 'vitest';
import type { Element } from '@liveplanner/project';
import { blankQuestion, type FormDefinition } from '@liveplanner/forms';
import { presetSetup, type Item } from '@liveplanner/items';
import { emptyLayout, type SheetJson } from '@liveplanner/sheets';
import { drawOfflinePlan, drawOfflinePlanIn } from './offline-preview';
import { testRecord, testTab } from './offline-test-utils';

const board = (id: string): Element =>
  ({
    id,
    type: 'shape',
    shape: 'plan-board',
    x: 0,
    y: 0,
    width: 600,
    height: 400,
    planBoard: {
      title: 'Hiring',
      columns: [
        { id: 'c-new', status: 'todo', name: 'Applied' },
        { id: 'c-done', status: 'done', name: 'Hired' },
      ],
      doneColumnId: 'c-done',
    },
  }) as never;

const person = { id: 'x', name: 'X', color: '#000' };
const card = (id: string, title: string, status: string): Item => ({
  id,
  type: 'task',
  key: 1,
  rank: 'a',
  fields: { title, status },
  rev: 1,
  createdAt: 1,
  updatedAt: 1,
  createdBy: person,
  updatedBy: person,
});

const box: Element = {
  id: 'b',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 120,
  height: 60,
  label: 'Checkout',
} as never;

describe('an Offline plan’s preview', () => {
  it('draws the first tab’s canvas, in light and in dark', () => {
    const drawn = drawOfflinePlan(testRecord({ tabs: [testTab('t1', { elements: [box] })] }));
    expect(drawn?.light).toContain('<svg');
    expect(drawn?.light).toContain('Checkout');
    expect(drawn?.dark).toContain('Checkout');
  });

  it('draws a board with the plan’s cards on it', () => {
    const svg = drawOfflinePlanIn(
      testRecord({
        tabs: [testTab('t1', { elements: [board('b1')] })],
        items: [card('i1', 'Priya Shah', 'todo'), card('i2', 'Sam Lee', 'done')],
      }),
      'light',
    );
    expect(svg).toContain('Applied');
    expect(svg).toContain('Priya Shah');
    expect(svg).toContain('Sam Lee');
  });

  it('names an All Cards board’s rows as the plan’s other boards name them', () => {
    const all = { ...board('b2'), planBoard: { ...presetSetup('all-cards'), layout: 'rows' } };
    const svg = drawOfflinePlanIn(
      testRecord({
        tabs: [
          testTab('t1', { elements: [all as never] }),
          testTab('t2', { elements: [board('b1')] }),
        ],
        items: [card('i1', 'Priya Shah', 'todo')],
      }),
      'light',
    );
    expect(svg).toContain('Applied');
    expect(svg).toContain('Hired');
  });

  it('draws a Sheet with its cells', () => {
    const layout = emptyLayout();
    const sheet: SheetJson = {
      id: 's1',
      tabId: 't1',
      title: 'Budget',
      layout,
      cells: [{ r: layout.rows[0], c: layout.cols[0], i: { s: 'Rent' } }],
      rev: 1,
      createdAt: 1,
      updatedAt: 1,
      updatedBy: person,
    } as never;
    const frame = {
      id: 'f',
      type: 'shape',
      shape: 'plan-sheet',
      x: 0,
      y: 0,
      width: 400,
      height: 200,
      planSheet: { sheetId: 's1' },
    } as never;
    const svg = drawOfflinePlanIn(
      testRecord({ tabs: [testTab('t1', { kind: 'sheet', elements: [frame] })], sheets: [sheet] }),
      'light',
    );
    expect(svg).toContain('Rent');
  });

  it('draws a Form tab as its form', () => {
    const form: FormDefinition = {
      v: 1,
      heading: 'Team Survey',
      sections: [
        {
          id: 's-1',
          title: '',
          questions: [{ ...blankQuestion('short', 'q-1'), prompt: 'Your Role' }],
        },
      ],
    };
    const svg = drawOfflinePlanIn(
      testRecord({ tabs: [testTab('t1', { kind: 'form', form } as never)] }),
      'light',
    );
    expect(svg).toContain('Team Survey');
  });

  it('has none for a plan with no tab, an empty tab or a Dashboard', () => {
    expect(drawOfflinePlan(testRecord({ tabs: [] }))).toBeNull();
    expect(drawOfflinePlan(testRecord())).toBeNull();
    expect(
      drawOfflinePlan(
        testRecord({ tabs: [testTab('t1', { kind: 'dashboard', elements: [box] })] }),
      ),
    ).toBeNull();
  });
});
