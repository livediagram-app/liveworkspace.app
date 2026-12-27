import { describe, expect, it } from 'vitest';
import {
  FIELD_WIDGET_VIEWS,
  metricBoard,
  planFields,
  viewsOfField,
  type CustomFieldDef,
  type FieldWidgetView,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import type { ShapeElement } from '@liveplanner/project';
import { FIELD_NO_VALUES, fallbackValueColour, fieldMetricModel } from './field-metric-model';
import { fieldSummaryOf, type FieldSummary } from './field-widget-stats';
import { planViewArt } from './plan-view-art';
import { NOW, PHASES, artData, card, shape } from './test-fixtures';

// docs/specs/026-plan/plan-views.md "Field metrics": a field widget's measure over every live card, as a metric tile.

const def = (
  id: string,
  kind: CustomFieldDef['kind'],
  extra: Partial<CustomFieldDef> = {},
): CustomFieldDef => ({ id, label: extra.label ?? id.slice(2), kind, ...extra });
const type = (id: string, custom: CustomFieldDef[]): ItemTypeDef => ({
  id,
  label: id[0]!.toUpperCase() + id.slice(1),
  newTitle: 'New',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'status', ...custom.map((c) => c.id)],
  custom,
});

const cost = def('f-cost', 'currency', { currency: 'GBP', label: 'Total Cost' });
const hours = def('f-hours', 'number', { label: 'Hours' });
const rating = def('f-rating', 'rating', { label: 'Fun' });
const severity = def('f-sev', 'choice', { label: 'Severity', options: ['High', 'Low'] });
const owner = def('f-owner', 'person', { label: 'Owner' });
const signed = def('f-signed', 'checkbox', { label: 'Signed' });
const launch = def('f-launch', 'date', { label: 'Launch' });
const notes = def('f-notes', 'text', { label: 'Notes' });

// The field on two card types: one field, its cards those of both.
const FEATURE = type('feature', [cost, hours, rating, severity, owner, signed, launch, notes]);
const BUG = type('bug', [cost, severity]);
const TYPES = [FEATURE, BUG];

const day = (d: number) => `2026-10-${String(d).padStart(2, '0')}`;

// Each of the plan's fields, summed over every live card as a metric reads them.
function summaryOf(items: Item[], fieldId: string): FieldSummary | undefined {
  const board = metricBoard(items, PHASES, TYPES);
  const field = planFields(TYPES).find((f) => f.def.id === fieldId)!;
  return fieldSummaryOf(field, board.items, { setup: board.setup, now: NOW });
}

const cards = [
  card(
    { status: 'todo', 'f-cost': 12000, 'f-hours': 2, 'f-rating': 4, 'f-sev': 'High' },
    'feature',
  ),
  card({ status: 'done', 'f-cost': 400, 'f-hours': 6, 'f-rating': 2, 'f-sev': 'High' }, 'feature'),
  // A bug holds Total Cost too: the field reads across both types.
  card({ status: 'doing', 'f-cost': 0, 'f-sev': 'Low' }, 'bug'),
  card({ status: 'todo', 'f-signed': true, 'f-launch': day(8) }, 'feature'),
  card({ status: 'todo', 'f-signed': false, 'f-launch': day(12) }, 'feature'),
  // Done: its date is left out of what is due, as a board's done column is.
  card({ status: 'done', 'f-launch': day(2) }, 'feature'),
  card({ status: 'todo', 'f-owner': { id: 'ali', name: 'Ali', color: '#123456' } }, 'feature'),
];

describe('which fields a field metric reads', () => {
  it('offers every custom field a widget reads, across every card type, once each', () => {
    const fields = planFields(TYPES);
    expect(fields.map((f) => f.def.label)).toEqual([
      'Total Cost',
      'Hours',
      'Fun',
      'Severity',
      'Owner',
      'Signed',
      'Launch',
    ]);
    expect(fields[0]!.types.map((t) => t.id)).toEqual(['feature', 'bug']);
  });
});

describe('a number field', () => {
  it('sums every card of every type, a closed card counted as a board counts it', () => {
    const s = summaryOf(cards, 'f-cost');
    expect(fieldMetricModel('sum', s)).toEqual({
      hero: '£12,400',
      line: '3 of 7 cards with a value',
      visual: null,
    });
  });

  it('switches to Average, Range and Spread', () => {
    const s = summaryOf(cards, 'f-hours');
    expect(fieldMetricModel('average', s)).toMatchObject({ hero: '4', unit: 'avg' });
    expect(fieldMetricModel('range', s)).toMatchObject({ hero: '2', unit: 'to 6' });
    const spread = fieldMetricModel('spread', s);
    expect(spread).toMatchObject({ hero: '2', unit: 'cards', line: 'From 2 to 6' });
    expect(spread.visual).toMatchObject({ kind: 'columns' });
  });

  it('reads one card as one card', () => {
    const s = summaryOf([card({ status: 'todo', 'f-hours': 3 }, 'feature')], 'f-hours');
    expect(fieldMetricModel('spread', s)).toMatchObject({ hero: '1', unit: 'card' });
    expect(fieldMetricModel('sum', s).line).toBe('Across 1 card');
  });

  it('averages a rating in stars, as a ring', () => {
    const m = fieldMetricModel('stars', summaryOf(cards, 'f-rating'));
    expect(m).toMatchObject({ hero: '3.0', unit: 'of 5', visual: { kind: 'ring', pct: 60 } });
  });
});

describe('a choice or person field', () => {
  it('breaks the values down, the commonest first, as bars', () => {
    const m = fieldMetricModel('breakdown', summaryOf(cards, 'f-sev'));
    expect(m).toMatchObject({ hero: '2', unit: 'High', line: '2 values over 3 cards' });
    expect(m.visual).toMatchObject({ kind: 'bars', total: 3 });
  });

  it('gives the commonest value’s share as a Donut, coloured as asked', () => {
    const m = fieldMetricModel('donut', summaryOf(cards, 'f-sev'), () => '#abcdef');
    expect(m).toMatchObject({ hero: '67', unit: '%', line: 'High, of 3 cards' });
    expect(m.visual).toMatchObject({ kind: 'split' });
    if (m.visual?.kind !== 'split') throw new Error('split');
    expect(m.visual.parts.every((p) => p.color === '#abcdef')).toBe(true);
  });

  it('says a share of the picks is one, when a card holds several values', () => {
    const summary: FieldSummary = {
      shape: 'category',
      from: 'labels',
      cards: 2,
      filled: 2,
      values: [
        { key: 'a', label: 'Red', count: 2 },
        { key: 'b', label: 'Blue', count: 2 },
      ],
    };
    expect(fieldMetricModel('donut', summary)).toMatchObject({
      hero: '50',
      line: 'Red, of 4 picks on 2 cards',
    });
  });

  it('counts a person field by person, in their own colour', () => {
    const m = fieldMetricModel('breakdown', summaryOf(cards, 'f-owner'));
    expect(m).toMatchObject({ hero: '1', unit: 'Ali' });
    if (m.visual?.kind !== 'bars') throw new Error('bars');
    expect(m.visual.rows[0]!.color).toBe('#123456');
  });

  it('falls back to the value swatches for a value with no colour', () => {
    expect(fallbackValueColour({ key: 'a', label: 'a', count: 1 }, 0)).toMatch(/^#/);
    expect(fallbackValueColour({ key: 'a', label: 'a', count: 1, color: '#000' }, 3)).toBe('#000');
  });
});

describe('a checkbox field', () => {
  it('reads ticked of all, as a ring', () => {
    const m = fieldMetricModel('ticked', summaryOf(cards, 'f-signed'));
    expect(m.hero).toMatch(/^1\//);
    expect(m.unit).toBe('ticked');
    expect(m.visual).toMatchObject({ kind: 'ring' });
  });

  it('never says 100% done with one still to tick', () => {
    const summary: FieldSummary = {
      shape: 'ticked',
      cards: 400,
      filled: 399,
      ticked: 399,
      total: 400,
    };
    expect(fieldMetricModel('ticked', summary)).toMatchObject({ line: '99% done' });
  });

  it('turns green when every box is ticked', () => {
    const s = summaryOf([card({ status: 'todo', 'f-signed': true }, 'feature')], 'f-signed');
    expect(fieldMetricModel('ticked', s)).toMatchObject({ hero: '1/1', line: '100% done' });
    expect(fieldMetricModel('ticked', s).tone).toBeDefined();
  });
});

describe('a date field', () => {
  it('counts overdue and due soon, leaving a Done card out', () => {
    const m = fieldMetricModel('upcoming', summaryOf(cards, 'f-launch'));
    expect(m).toMatchObject({ hero: '1', unit: 'overdue', line: '1 due in the next 7 days' });
    expect(m.tone).toBeDefined();
    expect(m.visual).toMatchObject({ kind: 'split', total: 2 });
  });

  it('says nothing is due when nothing is', () => {
    const s = summaryOf([card({ status: 'todo', 'f-launch': day(30) }, 'feature')], 'f-launch');
    expect(fieldMetricModel('upcoming', s)).toMatchObject({
      hero: '0',
      line: 'Nothing due in the next 7 days',
      visual: null,
    });
  });

  it('draws a Timeline as columns, overdue first', () => {
    const m = fieldMetricModel('timeline', summaryOf(cards, 'f-launch'));
    expect(m).toMatchObject({ hero: '1', unit: 'in 4 weeks', line: '1 overdue' });
    expect(m.visual).toMatchObject({ kind: 'columns' });
  });
});

describe('no values yet', () => {
  it('reads a dash for every view of a field no card holds', () => {
    const empty = [card({ status: 'todo' }, 'feature')];
    for (const f of planFields(TYPES))
      for (const view of viewsOfField(f.def))
        expect(fieldMetricModel(view, summaryOf(empty, f.def.id))).toEqual(FIELD_NO_VALUES);
    expect(fieldMetricModel('sum', undefined)).toEqual(FIELD_NO_VALUES);
  });

  it('has a model for every view', () => {
    const s = summaryOf(cards, 'f-hours');
    for (const view of FIELD_WIDGET_VIEWS as readonly FieldWidgetView[])
      expect(fieldMetricModel(view, s).hero).toBeTruthy();
  });
});

describe('a field metric’s picture', () => {
  const data = { ...artData(cards), types: TYPES };
  const view = (v: string, extra: Record<string, unknown> = {}) =>
    shape('v', 'plan-view', {
      width: 300,
      height: 160,
      planView: { view: v },
      ...extra,
    }) as ShapeElement;

  it('draws its name and figure', () => {
    const svg = planViewArt(view('field:sum:f-cost'), data, 'light');
    expect(svg).toContain('Total Cost Sum');
    expect(svg).toContain('£12,400');
  });

  it('draws a Spread’s columns', () => {
    const svg = planViewArt(view('field:spread:f-hours', { height: 220 }), data, 'dark');
    expect(svg).toContain('Hours Spread');
    expect(svg).toContain('From 2 to 6');
  });

  it('names a slot’s own name over the field’s', () => {
    const svg = planViewArt(
      shape('v', 'plan-view', {
        width: 300,
        height: 160,
        planView: { view: 'field:sum:f-cost', title: 'Spend' },
      }) as ShapeElement,
      data,
      'light',
    );
    expect(svg).toContain('Spend');
  });

  it('says a field gone was removed, and one of another kind changed', () => {
    expect(planViewArt(view('field:sum:f-gone'), data, 'light')).toContain(
      'This field was removed',
    );
    expect(planViewArt(view('field:sum:f-notes'), data, 'light')).toContain(
      'This field changed kind',
    );
  });

  it('reads a Calculated field through the plan’s reader', () => {
    const calc = def('f-calc', 'calculated', { label: 'Score', calculation: 'childCount' });
    const t = type('task', [calc]);
    const svg = planViewArt(
      view('field:sum:f-calc'),
      { ...artData([card({ status: 'todo' }, 'task')]), types: [t] },
      'light',
    );
    expect(svg).toContain('Score');
  });
});
