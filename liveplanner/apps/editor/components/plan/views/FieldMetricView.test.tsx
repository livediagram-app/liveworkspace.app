// @vitest-environment jsdom
// docs/specs/026-plan/plan-views.md "Field metrics" (Work Tracker 1995): a custom field in a Dashboard slot, read over
// every live card of every board with the board field widget's own measure, drawn as a tile with room and as the
// board's own pill without; its view switched from the slot's Slot section.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { createShape, type ShapeElement } from '@liveplanner/project';
import {
  ITEM_TYPES,
  type CustomFieldDef,
  type Item,
  type ItemTypeDef,
  type PlanViewId,
} from '@liveplanner/items';
import { PlanProvider, type PlanContextValue } from '../PlanContext';
import { SlotName } from '../dashboard/slot-name-context';
import { PlanViewView } from './PlanViewView';
import { FieldViewField, fieldViewOf } from '../dashboard/FieldViewField';
import { generatedSlotName } from '../dashboard/SlotNameField';
import {
  FieldMetricPreview,
  fieldChoicesOf,
  fieldChoiceTile,
  useFieldChoices,
} from '../dashboard/field-previews';
import { planPalette } from '../plan-palette';
import { slotFillSections } from '../dashboard/SlotFillPicker';
import { fitKindOf, contentFitKind } from '@/hooks/plan/slot-fit';

afterEach(cleanup);

const SAM = { id: 'sam', name: 'Sam', color: '#2563eb' };
const cost = {
  id: 'f-cost',
  label: 'Total Cost',
  kind: 'currency',
  currency: 'GBP',
} as CustomFieldDef;
const sev = {
  id: 'f-sev',
  label: 'Severity',
  kind: 'choice',
  options: ['High', 'Low'],
} as CustomFieldDef;
const ok = { id: 'f-ok', label: 'Signed', kind: 'checkbox' } as CustomFieldDef;
const due = { id: 'f-launch', label: 'Launch', kind: 'date' } as CustomFieldDef;
const notes = { id: 'f-notes', label: 'Notes', kind: 'text' } as CustomFieldDef;
const owner = { id: 'f-owner', label: 'Owner', kind: 'person' } as CustomFieldDef;
const empty = { id: 'f-hours', label: 'Hours', kind: 'number' } as CustomFieldDef;
const type = (id: string, custom: CustomFieldDef[]): ItemTypeDef => ({
  ...ITEM_TYPES[0],
  id,
  label: id,
  fields: ['title', 'status', ...custom.map((c) => c.id)],
  custom,
});
// Total Cost on two card types: one field, its cards of both.
const TYPES = [type('feature', [cost, sev, ok, due, notes, owner, empty]), type('bug', [cost])];

let n = 0;
const card = (t: string, status: string, fields: Item['fields']): Item => ({
  id: `c${++n}`,
  type: t,
  key: n,
  rank: `r${n}`,
  fields: { title: 'x', status, ...fields },
  rev: 1,
  createdBy: SAM,
  updatedBy: SAM,
  createdAt: 0,
  updatedAt: 0,
});

const items = [
  card('feature', 'todo', { 'f-cost': 12000, 'f-sev': 'High', 'f-ok': true, 'f-owner': SAM }),
  // Done: still counted in a sum, as a board's done column is.
  card('feature', 'done', { 'f-cost': 300, 'f-sev': 'Low' }),
  card('bug', 'todo', { 'f-cost': 100 }),
];

const updateView = vi.fn();
const plan = (over: Partial<PlanContextValue> = {}) =>
  ({
    items: new Map(items.map((i) => [i.id, i])),
    types: TYPES,
    status: 'ready',
    canEdit: true,
    openItem: vi.fn(),
    updateView,
    statusNames: new Map(),
    statusPhases: new Map([
      ['todo', 'todo'],
      ['done', 'done'],
    ]),
    ...over,
  }) as unknown as PlanContextValue;

const element = (view: string, width = 300, height = 160) =>
  ({
    ...createShape('plan-view', 0, 0),
    width,
    height,
    planView: { view: view as PlanViewId },
  }) as ShapeElement;

function draw(
  view: string,
  opts: { name?: string; width?: number; height?: number; over?: Partial<PlanContextValue> } = {},
) {
  render(
    <PlanProvider value={plan(opts.over)}>
      <SlotName.Provider value={opts.name}>
        <PlanViewView element={element(view, opts.width, opts.height)} />
      </SlotName.Provider>
    </PlanProvider>,
  );
}

describe('a field metric in a slot', () => {
  it('sums a Currency field over every card of every type, written as the field writes it', () => {
    draw('field:sum:f-cost');
    expect(
      screen.getByRole('group', { name: /^Total Cost Sum: £12,400, Across 3 cards/ }),
    ).toBeTruthy();
  });

  it('switches to Average, Range and Spread', () => {
    draw('field:average:f-cost');
    expect(screen.getByRole('group', { name: /^Total Cost Average: £4,133.33 avg/ })).toBeTruthy();
    cleanup();
    draw('field:range:f-cost');
    expect(screen.getByRole('group', { name: /^Total Cost Range: £100 to £12,000/ })).toBeTruthy();
    cleanup();
    draw('field:spread:f-cost', { height: 260, width: 400 });
    expect(
      screen.getByRole('group', { name: /^Total Cost Spread: 3 cards, From £100 to £12,000/ }),
    ).toBeTruthy();
  });

  it('gives a choice, a person, a checkbox and a date their board views', () => {
    draw('field:breakdown:f-sev', { height: 260, width: 400 });
    expect(screen.getByRole('group', { name: /^Severity Breakdown: 1 High/ })).toBeTruthy();
    cleanup();
    draw('field:donut:f-owner');
    expect(screen.getByRole('group', { name: /^Owner Donut: 100 %/ })).toBeTruthy();
    cleanup();
    draw('field:ticked:f-ok');
    expect(screen.getByRole('group', { name: /^Signed Ticked: 1\/2 ticked/ })).toBeTruthy();
    cleanup();
    draw('field:upcoming:f-launch');
    expect(screen.getByRole('group', { name: /^Launch Upcoming: –, No values yet/ })).toBeTruthy();
  });

  it('says no values yet for a field no card holds', () => {
    draw('field:sum:f-hours');
    expect(screen.getByRole('group', { name: 'Hours Sum: –, No values yet' })).toBeTruthy();
  });

  it('takes the slot’s own name', () => {
    draw('field:sum:f-cost', { name: 'Spend' });
    expect(screen.getByRole('group', { name: /^Spend: £12,400/ })).toBeTruthy();
  });

  it('says a field gone was removed, and one of another kind changed', () => {
    draw('field:sum:f-gone');
    expect(screen.getByText('This field was removed')).toBeTruthy();
    cleanup();
    draw('field:sum:f-notes');
    expect(screen.getByText('This field changed kind')).toBeTruthy();
  });

  it('waits for the cards', () => {
    draw('field:sum:f-cost', { over: { status: 'loading' } as never });
    expect(screen.getByText('Loading cards…')).toBeTruthy();
    cleanup();
    draw('field:sum:f-cost', { height: 64, over: { status: 'loading' } as never });
    expect(screen.getByText('Loading cards…')).toBeTruthy();
  });

  it('draws the board’s own pill at its small size', () => {
    draw('field:sum:f-cost', { height: 64 });
    expect(
      screen.getByRole('img', { name: /^Total Cost Sum, on feature and bug cards: £12,400/ }),
    ).toBeTruthy();
  });

  it('follows the cards as they change', () => {
    const { rerender } = render(
      <PlanProvider value={plan()}>
        <PlanViewView element={element('field:sum:f-cost')} />
      </PlanProvider>,
    );
    const more = plan({
      items: new Map([...items, card('bug', 'todo', { 'f-cost': 600 })].map((i) => [i.id, i])),
    });
    rerender(
      <PlanProvider value={more}>
        <PlanViewView element={element('field:sum:f-cost')} />
      </PlanProvider>,
    );
    expect(screen.getByRole('group', { name: /^Total Cost Sum: £13,000/ })).toBeTruthy();
  });
});

describe('its View row', () => {
  const el = element('field:sum:f-cost');
  const show = (over: Partial<PlanContextValue> = {}, of = el) =>
    render(
      <PlanProvider value={plan(over)}>
        <FieldViewField element={of} />
      </PlanProvider>,
    );

  it('offers the field’s views and switches one, keeping the rest of the view', () => {
    show();
    const group = screen.getByRole('radiogroup', { name: 'View' });
    expect([...group.querySelectorAll('[role="radio"]')].map((r) => r.textContent)).toEqual([
      'Sum',
      'Average',
      'Range',
      'Spread',
    ]);
    fireEvent.click(screen.getByRole('radio', { name: 'Average' }));
    expect(updateView).toHaveBeenCalledWith(el.id, { view: 'field:average:f-cost' });
  });

  it('is an Editor’s, and needs a field with more than one view', () => {
    show({ canEdit: false });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    cleanup();
    show({}, element('field:ticked:f-ok'));
    expect(screen.queryByRole('radiogroup')).toBeNull();
    cleanup();
    show({}, element('field:sum:f-gone'));
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('knows a field metric from any other element', () => {
    expect(fieldViewOf(el)).toBe(el);
    expect(fieldViewOf(element('metric:count'))).toBeNull();
    expect(fieldViewOf(undefined)).toBeNull();
    expect(fieldViewOf({ ...el, shape: 'plan-board' })).toBeNull();
  });
});

describe('Add to Slot’s Fields', () => {
  const choices = () =>
    fieldChoicesOf(items, new Map([['done', 'done']]), TYPES, new Date(2026, 9, 10));

  it('offers a card per field with values, in its first view, with its real figure', () => {
    const c = choices();
    expect(c.map((x) => x.label)).toEqual([
      'Total Cost Sum',
      'Severity Breakdown',
      'Signed Ticked',
      'Owner Breakdown',
    ]);
    expect(c[0]).toMatchObject({ key: 'field:sum:f-cost', model: { hero: '£12,400' } });
    expect(fieldChoicesOf(items, new Map(), [type('task', [notes])], new Date())).toEqual([]);
  });

  it('lists Fields beside Card Metrics, each placing its field metric', () => {
    const tiles = choices().map(fieldChoiceTile);
    const { sections } = slotFillSections([], null, false, tiles);
    const titles = sections.map((s) => s.title);
    expect(titles.indexOf('Fields')).toBe(titles.indexOf('Card Metrics') + 1);
    const fields = sections.find((s) => s.title === 'Fields')!;
    expect(fields.tiles[0]).toMatchObject({
      label: 'Add Total Cost Sum',
      action: { type: 'shape', kind: 'plan-view', plan: 'field:sum:f-cost' },
    });
    expect(slotFillSections([], null, false).sections.some((s) => s.title === 'Fields')).toBe(
      false,
    );
  });

  it('fits any slot, as a metric does', () => {
    expect(fitKindOf({ kind: 'view', view: 'field:sum:f-cost' })).toBe('metric');
    expect(
      contentFitKind(
        { type: 'element', elementId: 'e' },
        new Map([['e', element('field:sum:f-cost')]]),
      ),
    ).toBe('metric');
    expect(
      slotFillSections([], { width: 120, height: 80 }, false, [
        fieldChoiceTile(choices()[0]!),
      ]).sections.some((s) => s.title === 'Fields'),
    ).toBe(true);
  });

  it('names the slot for its field and view', () => {
    const content = { type: 'element' as const, elementId: 'e' };
    expect(generatedSlotName(content, element('field:sum:f-cost'), TYPES)).toBe('Total Cost Sum');
    expect(generatedSlotName(content, element('field:sum:f-gone'), TYPES)).toBe('Field');
  });

  it('works the choices out once the plan’s cards are there', () => {
    const none = renderHook(() => useFieldChoices(undefined, undefined, undefined));
    expect(none.result.current).toEqual([]);
    const some = renderHook(() =>
      useFieldChoices(new Map(items.map((i) => [i.id, i])), new Map(), TYPES),
    );
    expect(some.result.current[0]?.label).toBe('Total Cost Sum');
  });

  it('draws a choice as its tile, with its figure, unit and tone', () => {
    const palette = planPalette('light', {});
    const { container } = render(
      <FieldMetricPreview
        view="upcoming"
        label="Launch Upcoming"
        model={{ hero: '2', unit: 'overdue', line: '1 due soon', tone: '#dc2626' }}
        palette={palette}
      />,
    );
    expect(container.textContent).toBe('Launch Upcoming2overdue1 due soon');
    cleanup();
    const plain = render(
      <FieldMetricPreview
        view="sum"
        label="Total Cost Sum"
        model={{ hero: '£12,400', line: 'Across 3 cards' }}
        palette={palette}
      />,
    );
    expect(plain.container.textContent).toBe('Total Cost Sum£12,400Across 3 cards');
  });
});
