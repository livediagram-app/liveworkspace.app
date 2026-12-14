// Data-linked shapes' views and store (docs/specs/009-elements/data-links.md "How it is drawn", "Performance";
// blueprint "Store and render"): a view per shape from its source's read, one source key per plan and Sheet, the
// look a reader sees before any save, exports with no link and no values, the store handing back unchanged views and
// telling only the shapes that changed, and 300 linked shapes re-evaluated well under a frame.
import { describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  indexRecords,
  statusColourRules,
  type Element,
  type ShapeDataLink,
} from '@livediagram/document';
import type { PlanRecordsRead } from '@liveworkspace/index-client';
import { DataLinkStore } from './data-link-store';
import { elementsForExport } from './data-link-export';
import {
  frameTouches,
  linkedShapesOn,
  placeOf,
  seenWithLook,
  shapesToRestyle,
  sourceKey,
  viewOf,
  type DataSourceStatus,
} from './data-link-view';

const read = (statuses: string[], readAt = 1): PlanRecordsRead => ({
  itemId: 'P1',
  itemName: 'Infra Status',
  kind: 'rows',
  sourceName: 'Services',
  tabId: 't2',
  fields: ['Service', 'Status', 'Owner'],
  records: statuses.map((s, i) => ({ id: `r${i}`, n: String(i + 2), values: [`S${i}`, s, 'Ada'] })),
  choices: {},
  readAt,
});
const live = (r: PlanRecordsRead): DataSourceStatus => ({
  state: 'live',
  read: r,
  index: indexRecords(r),
});

const link = (row: string, extra: Partial<ShapeDataLink> = {}): ShapeDataLink => ({
  plan: 'P1',
  source: { kind: 'row', sheetId: 's1', row },
  rules: statusColourRules('Status'),
  badge: 'Status',
  label: 'Owner',
  base: { fillColor: '#ffffff' },
  ...extra,
});
const shape = (id: string, l: ShapeDataLink, extra: Record<string, unknown> = {}) =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 120,
    height: 60,
    label: id,
    fillColor: '#ffffff',
    dataLink: l,
    ...extra,
  }) as Element;

describe('views', () => {
  it('reads, locks, pauses, misses and evaluates', () => {
    const l = link('r0');
    expect(viewOf(l, undefined).state).toBe('reading');
    expect(viewOf(l, { state: 'locked' }).state).toBe('locked');
    expect(viewOf(l, { state: 'paused' }).state).toBe('paused');
    expect(viewOf(link('gone'), live(read(['Down']))).state).toBe('missing');
    const v = viewOf(l, live(read(['Down'])));
    expect(v).toMatchObject({ state: 'live', eval: { matched: 2, badge: 'Down', label: 'Ada' } });
    expect(placeOf(v)).toBe('Row 2 · Services');
  });

  it('keys one source per plan and Sheet (or Board), and knows the frames that touch it', () => {
    expect(sourceKey(link('r0'))).toBe(sourceKey(link('r9')));
    const card = link('x', { source: { kind: 'card', boardId: 't1', card: 'c1' } });
    expect(sourceKey(card)).toBe('P1|cards|t1');
    expect(frameTouches(link('r0'), 'P1', ['s1'])).toBe(true);
    expect(frameTouches(link('r0'), 'P1', ['s2'])).toBe(false);
    expect(frameTouches(link('r0'), 'P2', ['s1'])).toBe(false);
    expect(frameTouches(card, 'P1', ['cards'])).toBe(true);
  });

  it('only shapes that take a badge are linked shapes', () => {
    const els = [shape('a', link('r0')), shape('b', link('r0'), { shape: 'pie-chart' })];
    expect(linkedShapesOn(els).map((e) => e.id)).toEqual(['a']);
  });
});

describe('what a reader sees', () => {
  it("draws the matched rule's look over the stored colours, and the shape itself otherwise", () => {
    const el = shape('a', link('r0'));
    const seen = seenWithLook(el, viewOf(link('r0'), live(read(['Down']))));
    expect(seen).toMatchObject({
      fillColor: '#fff1f2',
      strokeColor: '#e11d48',
      strokeWidth: 'thick',
    });
    expect(seenWithLook(el, viewOf(link('r0'), { state: 'locked' }))).toBe(el);
    expect(seenWithLook(el, undefined)).toBe(el);
  });

  it('lists only the shapes whose matched rule moved, for the quiet save', () => {
    const a = shape('a', link('r0', { shown: 2 }));
    const b = shape('b', link('r1'));
    const shapes = linkedShapesOn([a, b]);
    const views = new Map(
      shapes.map((s) => [s.id, viewOf(s.dataLink, live(read(['Down', 'Up'])))]),
    );
    expect([...shapesToRestyle(shapes, views)]).toEqual([['b', 0]]);
  });

  it('exports as seen, with no link and no values', () => {
    const store = new DataLinkStore();
    const el = shape('a', link('r0'));
    store.set(new Map([['a', viewOf(link('r0'), live(read(['Down'])))]]));
    const [out] = elementsForExport([el], store);
    expect(out).toMatchObject({ fillColor: '#fff1f2', strokeColor: '#e11d48' });
    expect(out).not.toHaveProperty('dataLink');
    expect(JSON.stringify(out)).not.toContain('Ada');
    expect(elementsForExport([el], null)[0]).not.toHaveProperty('dataLink');
  });
});

describe('the store', () => {
  it('keeps an unchanged view and tells only the shapes whose view changed', () => {
    const store = new DataLinkStore();
    const la = link('r0');
    const lb = link('r1');
    const first = read(['Down', 'Up'], 1);
    store.set(
      new Map([
        ['a', viewOf(la, live(first))],
        ['b', viewOf(lb, live(first))],
      ]),
    );
    const a = store.view('a');
    const heardA = vi.fn();
    const heardB = vi.fn();
    store.subscribe('a', heardA);
    store.subscribe('b', heardB);
    // A read that changes only row 1.
    const second = read(['Down', 'Degraded'], 2);
    store.set(
      new Map([
        ['a', viewOf(la, live(second))],
        ['b', viewOf(lb, live(second))],
      ]),
    );
    expect(store.view('a')).toBe(a);
    expect(heardA).not.toHaveBeenCalled();
    expect(heardB).toHaveBeenCalledTimes(1);
    store.set(new Map([['b', viewOf(lb, live(second))]]));
    expect(heardA).toHaveBeenCalledTimes(1);
    expect(store.view('a')).toBeUndefined();
  });

  it('tells every listener when its meta changes, and only then', () => {
    const store = new DataLinkStore();
    const heard = vi.fn();
    store.subscribeAll(heard);
    const actions = { ...store.actions, canEdit: true };
    store.setMeta(actions, { name: 'Infra Status', state: 'live' });
    store.setMeta(actions, { name: 'Infra Status', state: 'live' });
    expect(heard).toHaveBeenCalledTimes(1);
    store.setCardFor('a');
    store.setCardFor('a');
    expect(heard).toHaveBeenCalledTimes(2);
  });
});

describe('many linked shapes', () => {
  it('re-evaluates 300 shapes on one Sheet well under a frame', () => {
    const statuses = Array.from({ length: 300 }, (_, i) => (i % 3 ? 'Up' : 'Down'));
    const shapes = linkedShapesOn(
      Array.from({ length: 300 }, (_, i) =>
        shape(
          `e${i}`,
          link('', { source: { kind: 'key', sheetId: 's1', column: 'Service', value: `S${i}` } }),
        ),
      ),
    );
    const store = new DataLinkStore();
    let restyled = 0;
    const ms = cpuMsOf(() => {
      for (let round = 0; round < 10; round++) {
        const status = live(read(statuses, round));
        const views = new Map(shapes.map((s) => [s.id, viewOf(s.dataLink, status)]));
        store.set(views);
        restyled = shapesToRestyle(shapes, views).size;
      }
    });
    expect(restyled).toBe(300);
    // Ten reads of 300 shapes: each well under a 16ms frame.
    expect(ms).toBeLessThan(cpuBudgetMs(160));
  });
});
