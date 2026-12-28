// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createShape, type PlanViewRef, type ShapeElement } from '@liveplanner/project';
import { ITEM_TYPES, type Item } from '@liveplanner/items';
import { PlanProvider, type PlanContextValue } from '../PlanContext';
import { PlanViewView } from './PlanViewView';

// docs/specs/026-plan/plan-views.md "Row order": a row's grip drags it to a new place in its lane; Alt+Arrow moves
// it one place; the chart's order is written once.
afterEach(cleanup);

const SAM = { id: 'sam', name: 'Sam', color: '#2563eb' };
const project = (id: string, key: number, title: string, due: string, status = 'todo'): Item => ({
  id,
  type: 'project',
  key,
  rank: `r${key}`,
  fields: { title, due, status },
  rev: 1,
  createdBy: SAM,
  updatedBy: SAM,
  createdAt: 0,
  updatedAt: 0,
});
// Date order: Alpha, Beta, Gamma.
const A = project('item-alpha', 1, 'Alpha', '2026-10-01');
const B = project('item-betaa', 2, 'Beta', '2026-10-05');
const C = project('item-gamma', 3, 'Gamma', '2026-10-09', 'done');

function chart(settings: Omit<PlanViewRef, 'view'> = {}, over: Partial<PlanContextValue> = {}) {
  const plan = {
    items: new Map([A, B, C].map((i) => [i.id, i])),
    types: ITEM_TYPES,
    status: 'ready',
    canEdit: true,
    openItem: vi.fn(),
    updateView: vi.fn(),
    announce: vi.fn(),
    statusNames: new Map([
      ['todo', 'To do'],
      ['done', 'Done'],
    ]),
    statusPhases: new Map([
      ['todo', 'todo'],
      ['done', 'done'],
    ]),
    ...over,
  } as unknown as PlanContextValue;
  const el = {
    ...createShape('plan-view', 0, 0),
    id: 'chart',
    planView: { view: 'gantt', ...settings },
  } as ShapeElement;
  render(
    <PlanProvider value={plan}>
      <PlanViewView element={el} />
    </PlanProvider>,
  );
  return plan;
}

const names = () =>
  screen
    .getAllByRole('button', { name: /^[A-Z][A-Z0-9]*-\d+ / })
    .map((b) => b.getAttribute('aria-label')!.split(',')[0]);
const grip = (id: string) =>
  document.querySelector(`[data-gantt-row="${id}"] [data-gantt-row-grip]`) as HTMLElement;

describe('reordering Gantt rows', () => {
  it('shows a grip on hover or focus to an editor only, and follows a saved order', () => {
    chart({ rowOrder: ['item-gamma', 'item-alpha'] });
    expect(names()).toEqual(['P-3 Gamma', 'P-1 Alpha', 'P-2 Beta']);
    expect(grip('item-alpha').className).toMatch(/opacity-0/);
    expect(grip('item-alpha').className).toMatch(/group-hover:opacity-100/);
    expect(grip('item-alpha').className).toMatch(/group-focus-within:opacity-100/);
    cleanup();
    chart({}, { canEdit: false });
    expect(document.querySelector('[data-gantt-row-grip]')).toBeNull();
  });

  it('drags a row down two places and writes the order once', () => {
    const plan = chart();
    fireEvent.pointerDown(grip('item-alpha'), { button: 0, clientY: 100 });
    fireEvent.pointerMove(window, { clientY: 165 });
    expect(document.querySelector('[data-gantt-drop-line]')).not.toBeNull();
    fireEvent.pointerUp(window, { clientY: 165 });
    expect(plan.updateView).toHaveBeenCalledTimes(1);
    expect(plan.updateView).toHaveBeenCalledWith('chart', {
      view: 'gantt',
      rowOrder: ['item-betaa', 'item-gamma', 'item-alpha'],
    });
    // The grip's press never opens the card.
    expect(plan.openItem).not.toHaveBeenCalled();
  });

  it('drops nothing on Escape, or when let go where it started', () => {
    const plan = chart();
    fireEvent.pointerDown(grip('item-alpha'), { button: 0, clientY: 100 });
    fireEvent.pointerMove(window, { clientY: 165 });
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.pointerUp(window, { clientY: 165 });
    fireEvent.pointerDown(grip('item-betaa'), { button: 0, clientY: 100 });
    fireEvent.pointerMove(window, { clientY: 105 });
    fireEvent.pointerUp(window, { clientY: 105 });
    expect(plan.updateView).not.toHaveBeenCalled();
  });

  it('moves a row one place with Alt+Arrow, and says so', () => {
    const plan = chart();
    fireEvent.keyDown(screen.getByRole('button', { name: /^P-1 Alpha/ }), {
      key: 'ArrowDown',
      altKey: true,
    });
    expect(plan.updateView).toHaveBeenCalledWith('chart', {
      view: 'gantt',
      rowOrder: ['item-betaa', 'item-alpha', 'item-gamma'],
    });
    expect(plan.announce).toHaveBeenCalledWith('Moved P-1 Alpha to position 2 of 3');
    // At the top, Alt+Up does nothing.
    vi.mocked(plan.updateView).mockClear();
    fireEvent.keyDown(screen.getByRole('button', { name: /^P-1 Alpha/ }), {
      key: 'ArrowUp',
      altKey: true,
    });
    expect(plan.updateView).not.toHaveBeenCalled();
  });

  it('keeps a row in its swimlane however far it is dragged', () => {
    // By status: Alpha and Beta are To do, Gamma is Done.
    const plan = chart({ swimlaneBy: 'status' });
    fireEvent.pointerDown(grip('item-alpha'), { button: 0, clientY: 100 });
    fireEvent.pointerMove(window, { clientY: 400 });
    fireEvent.pointerUp(window, { clientY: 400 });
    expect(plan.updateView).toHaveBeenCalledWith('chart', {
      view: 'gantt',
      swimlaneBy: 'status',
      rowOrder: ['item-betaa', 'item-alpha', 'item-gamma'],
    });
  });

  it('gives a card in two lanes a row in each, reordered in the lane it was taken in', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const kim = { id: 'kim', name: 'Kim', color: '#16a34a' };
    const reviewers = { id: 'f-reviewers', kind: 'person', label: 'Reviewers', multiple: true };
    const types = ITEM_TYPES.map((t) =>
      t.id === 'project' ? { ...t, fields: [...t.fields, reviewers.id], custom: [reviewers] } : t,
    );
    const by = (i: Item, who: unknown[]): Item => ({
      ...i,
      fields: { ...i.fields, [reviewers.id]: who } as Item['fields'],
    });
    const items = [by(A, [SAM]), by(B, [kim]), by(C, [SAM, kim])];
    const plan = chart({ swimlaneBy: 'field', swimlaneField: reviewers.id }, {
      items: new Map(items.map((i) => [i.id, i])),
      types,
    } as Partial<PlanContextValue>);
    const rows = [...document.querySelectorAll('[data-gantt-row="item-gamma"]')];
    expect(rows).toHaveLength(2);
    // Two rows of one card under one React key are dropped or doubled as the chart changes.
    expect(errors.mock.calls.flat().join(' ')).not.toMatch(/same key/);
    errors.mockRestore();
    // The first lane holds Beta or Alpha beside it; each lane's own neighbour names its place.
    const taken = rows.map((r) => r.querySelector('[data-gantt-row-grip]') as HTMLElement);
    fireEvent.pointerDown(taken[1]!, { button: 0, clientY: 200 });
    fireEvent.pointerMove(window, { clientY: 160 });
    fireEvent.pointerUp(window, { clientY: 160 });
    const order = vi.mocked(plan.updateView).mock.calls[0]![1].rowOrder!;
    const second = names()[names().lastIndexOf('P-3 Gamma') - 1];
    const neighbour = second === 'P-1 Alpha' ? 'item-alpha' : 'item-betaa';
    expect(order.indexOf('item-gamma')).toBe(order.indexOf(neighbour) - 1);
  });
});

describe('who moves what on a Gantt', () => {
  const dateHandles = () => document.querySelectorAll('[data-gantt-handle]').length;

  it('a Participant drags dates, but not rows or the names column', () => {
    chart({}, { canEdit: false, canEditCards: true });
    expect(dateHandles()).toBeGreaterThan(0);
    expect(grip('item-alpha')).toBeNull();
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('a Viewer drags neither', () => {
    chart({}, { canEdit: false, canEditCards: false });
    expect(dateHandles()).toBe(0);
    expect(grip('item-alpha')).toBeNull();
  });
});
