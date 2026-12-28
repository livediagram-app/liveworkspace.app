import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@liveplanner/project';
import { convertPlanTab, isConvertiblePlanTab } from './plan-tab-conversion';

// docs/specs/026-plan/plan-tabs.md "Converting old Plan tabs".
const shape = (id: string, kind: string, x: number, y: number, extra: object = {}) =>
  ({
    id,
    type: 'shape',
    shape: kind,
    x,
    y,
    width: 100,
    height: 100,
    ...extra,
  }) as unknown as Element;
const tab = (elements: Element[], over: Partial<Tab> = {}): Tab => ({
  id: 'p',
  name: 'Plan',
  kind: 'diagram',
  elements,
  ...over,
});
let n = 0;
const createTab = (name: string) => ({ id: `new${++n}`, name, elements: [] }) as unknown as Tab;

describe('converting an old Plan tab', () => {
  it('converts only a Plan tab of the general kind holding Plan elements alone', () => {
    const board = shape('b', 'plan-board', 0, 0);
    expect(isConvertiblePlanTab(tab([board]))).toBe(true);
    expect(isConvertiblePlanTab(tab([board], { kind: 'board' }))).toBe(false);
    expect(isConvertiblePlanTab(tab([]))).toBe(false);
    expect(isConvertiblePlanTab(tab([board, shape('s', 'square', 0, 0)]))).toBe(false);
  });

  it('makes a tab of one board a Board tab, and of one Sheet a Sheet tab', () => {
    expect(convertPlanTab(tab([shape('b', 'plan-board', 0, 0)]), createTab)).toEqual([
      expect.objectContaining({ id: 'p', kind: 'board' }),
    ]);
    const sheet = shape('s', 'plan-sheet', 0, 0, { planSheet: { sheetId: 'sheet0001' } });
    expect(convertPlanTab(tab([sheet]), createTab)![0]!.kind).toBe('sheet');
  });

  // An orphan Sheet (no sheet behind it) is dropped, never moved to a tab of its own.
  it('drops a Sheet that frames no sheet, so an orphan beside a real Sheet leaves one Sheet tab', () => {
    const real = shape('real', 'plan-sheet', 400, 0, { planSheet: { sheetId: 'sheet0001' } });
    const out = convertPlanTab(tab([shape('orphan', 'plan-sheet', 0, 0), real]), createTab)!;
    expect(out).toHaveLength(1);
    expect(out[0]).toEqual(expect.objectContaining({ id: 'p', kind: 'sheet', elements: [real] }));
  });

  it('treats an empty sheet id as an orphan, but keeps a template start or a copy still to make', () => {
    const empty = shape('e', 'plan-sheet', 0, 0, { planSheet: { sheetId: '' } });
    const start = shape('t', 'plan-sheet', 0, 0, { planSheet: { sheetId: '', start: 'blank' } });
    const copy = shape('c', 'plan-sheet', 0, 0, {
      planSheet: { sheetId: '', copyOf: 'sheet0001' },
    });
    expect(convertPlanTab(tab([empty, start]), createTab)).toEqual([
      expect.objectContaining({ kind: 'sheet', elements: [start] }),
    ]);
    const bare = shape('n', 'plan-sheet', 0, 0, { planSheet: {} });
    expect(convertPlanTab(tab([bare, copy]), createTab)).toEqual([
      expect.objectContaining({ kind: 'sheet', elements: [copy] }),
    ]);
  });

  it('moves the real Sheet beside a board to a tab of its own, never the orphan', () => {
    const real = shape('real', 'plan-sheet', 400, 0, { planSheet: { sheetId: 'sheet0001' } });
    const board = shape('b', 'plan-board', 0, 0);
    const [dash, ...made] = convertPlanTab(
      tab([shape('orphan', 'plan-sheet', 0, 0), board, real]),
      createTab,
    )!;
    expect(dash!.kind).toBe('dashboard');
    expect(made.map((t) => [t.name, t.kind, t.elements.map((e) => e.id)])).toEqual([
      ['Board', 'board', ['b']],
      ['Sheet', 'sheet', ['real']],
    ]);
  });

  it('leaves a tab of orphans alone empty, of the general kind, for Start Planning', () => {
    const out = convertPlanTab(
      tab([shape('o1', 'plan-sheet', 0, 0), shape('o2', 'plan-sheet', 0, 0)]),
      createTab,
    )!;
    expect(out).toEqual([expect.objectContaining({ id: 'p', kind: 'diagram', elements: [] })]);
  });

  it('moves each board and Sheet to a tab of its own and makes this tab their Dashboard', () => {
    const out = convertPlanTab(
      tab([
        shape('v', 'plan-view', 0, 500, { planView: { view: 'metric:count' } }),
        shape('b2', 'plan-board', 400, 0, { planBoard: { title: 'Later' } }),
        shape('b1', 'plan-board', 0, 0, { planBoard: { title: 'First' } }),
        shape('g', 'plan-view', 0, 900, { planView: { view: 'gantt' } }),
      ]),
      createTab,
    )!;
    const [dash, ...made] = out;
    expect(made.map((t) => [t.name, t.kind, t.elements.map((e) => e.id)])).toEqual([
      ['First', 'board', ['b1']],
      ['Later', 'board', ['b2']],
    ]);
    expect(dash!.kind).toBe('dashboard');
    expect(dash!.elements.map((e) => e.id)).toEqual(['v', 'g']);
    const slots = dash!.dashboard!.rows.map((r) => r.slots.map((s) => s.content));
    expect(slots).toEqual([
      [
        { type: 'tab', tabId: made[0]!.id, of: 'board' },
        { type: 'tab', tabId: made[1]!.id, of: 'board' },
      ],
      [{ type: 'element', elementId: 'v' }],
      [{ type: 'element', elementId: 'g' }],
    ]);
  });

  // Two Editors who open it at the same moment each convert it: the tabs were made twice, one lot in no dashboard.
  it('makes the same tabs, rows and slots on every device, and others for another tab', () => {
    const elements = [
      shape('b1', 'plan-board', 0, 0),
      shape('b2', 'plan-board', 400, 0),
      shape('g', 'plan-view', 0, 900, { planView: { view: 'gantt' } }),
    ];
    const one = convertPlanTab(tab(elements), createTab)!;
    expect(convertPlanTab(tab(elements), createTab)).toEqual(one);
    const ids = [
      ...one.map((t) => t.id),
      ...one[0]!.dashboard!.rows.flatMap((r) => [r.id, ...r.slots.map((s) => s.id)]),
    ];
    expect(new Set(ids).size).toBe(ids.length);
    const other = convertPlanTab(tab(elements, { id: 'q' }), createTab)!;
    expect(other.some((t) => ids.includes(t.id))).toBe(false);
  });
});
