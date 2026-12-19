// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildTraceGraph,
  traceFrom,
  traceRoutes,
  type TraceElement,
} from '@liveworkspace/element-model/trace-graph';
import {
  COPIED_MS,
  NO_ARROWS_HINT,
  NO_ARROWS_TITLE,
  PICK_HINT,
  PICK_HINT_SHEET,
  PICK_TITLE,
  summaryFor,
  toggleSide,
  TRACE_GROUP_SHOWN,
  TraceView,
  type TraceViewProps,
} from './TraceView';

// Trace's view (docs/specs/008-canvas/trace.md "The view", "Routes between two boxes", "Copy as List", "Keyboard and
// screen readers").

const pin = (elementId: string) => ({ kind: 'pinned' as const, elementId, anchor: 'e' as const });
const arrow = (id: string, from: string, to: string): TraceElement => ({
  id,
  type: 'arrow',
  from: pin(from),
  to: pin(to),
});
const NAMES: Record<string, string> = { web: 'Web', api: 'API', pay: 'Payments', db: 'Ledger' };
const ELEMENTS: TraceElement[] = [
  ...Object.keys(NAMES).map((id) => ({ id, type: 'shape' })),
  arrow('a1', 'web', 'api'),
  arrow('a2', 'api', 'pay'),
  arrow('a3', 'pay', 'db'),
  arrow('a4', 'web', 'pay'),
];
const graph = buildTraceGraph(ELEMENTS);
const nameOf = (id: string) => NAMES[id] ?? '';
const BOXES = Object.entries(NAMES).map(([id, name]) => ({ id, name }));

function view(over: Partial<TraceViewProps> = {}) {
  const props: TraceViewProps = {
    boxes: BOXES,
    root: 'pay',
    target: null,
    nameOf,
    direction: 'both',
    depth: 'all',
    onDirection: vi.fn(),
    onDepth: vi.fn(),
    trace: traceFrom(graph, over.root ?? 'pay', over.direction ?? 'both', 'all'),
    counts: null,
    routes: null,
    routeIndex: 0,
    onRoute: vi.fn(),
    onPickRoot: vi.fn(),
    onPickTarget: vi.fn(),
    onShow: vi.fn(),
    onCopy: vi.fn(async () => true),
    onClear: vi.fn(),
    onPeek: null,
    ...over,
  };
  render(<TraceView {...props} />);
  return props;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('TraceView', () => {
  it('asks for a box with none traced, with the Box picker and the key to the colours', () => {
    const p = view({ root: null, trace: null });
    expect(screen.getByText(PICK_TITLE)).toBeTruthy();
    expect(screen.getByText(PICK_HINT)).toBeTruthy();
    expect(screen.getByText('Depends on').tagName).toBe('DT');
    expect(screen.getByText('the boxes its arrows run to, and theirs.').tagName).toBe('DD');
    expect(screen.queryByLabelText('Route to')).toBeNull();
    fireEvent.change(screen.getByLabelText('Box'), { target: { value: 'api' } });
    expect(p.onPickRoot).toHaveBeenCalledWith('api');
  });

  it("on a phone's drawer names the pickers, never Shift-click", () => {
    view({ root: null, trace: null, sheet: true });
    expect(screen.getByText(PICK_HINT_SHEET)).toBeTruthy();
    expect(screen.queryByText(PICK_HINT)).toBeNull();
  });

  it('says so on a tab whose boxes no arrow joins', () => {
    view({ root: null, trace: null, boxes: [] });
    expect(screen.getByText(NO_ARROWS_TITLE)).toBeTruthy();
    expect(screen.getByText(NO_ARROWS_HINT)).toBeTruthy();
    expect(screen.queryByLabelText('Box')).toBeNull();
  });

  it('shows both groups in their colours, with their counts and steps', () => {
    view();
    expect(screen.getByRole('status').textContent).toBe(
      '"Payments" depends on 2 boxes and affects 1',
    );
    expect(screen.getByRole('heading', { name: 'Depends On 2' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Affects 1' }).className).toContain('teal');
    const depends = screen.getByRole('list', { name: 'Depends On (2)' });
    expect(Array.from(depends.querySelectorAll('button')).map((b) => b.textContent)).toEqual([
      '1API1 step',
      '1Web1 step',
    ]);
    expect(screen.getByRole('button', { name: 'Ledger, 1 step, show on canvas' })).toBeTruthy();
  });

  it('shows one side alone, under its own heading', () => {
    view({ direction: 'downstream', root: 'web' });
    expect(screen.getByRole('status').textContent).toBe('"Web" affects 3 boxes');
    expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Affects 3']);
  });

  it('reads the flow card: each side a tile with its count, pressed while shown', () => {
    view({ direction: 'downstream', counts: { upstream: 2, downstream: 1 } });
    const depends = screen.getByRole('button', { name: 'Depends on, 2 boxes' });
    const affects = screen.getByRole('button', { name: 'Affects, 1 box' });
    expect(depends.getAttribute('aria-pressed')).toBe('false');
    expect(affects.getAttribute('aria-pressed')).toBe('true');
    expect(affects.textContent).toBe('Affects1box');
    expect(screen.getByLabelText<HTMLSelectElement>('Traced box').value).toBe('pay');
  });

  it('switches direction with the tiles, and depth', () => {
    const p = view();
    fireEvent.click(screen.getByRole('button', { name: /^Depends on/ }));
    expect(p.onDirection).toHaveBeenCalledWith('downstream');
    fireEvent.click(screen.getByRole('button', { name: /^Affects/ }));
    expect(p.onDirection).toHaveBeenLastCalledWith('upstream');
    fireEvent.change(screen.getByLabelText('Traced box'), { target: { value: 'api' } });
    expect(p.onPickRoot).toHaveBeenCalledWith('api');
    fireEvent.click(screen.getByRole('radio', { name: '1 step' }));
    expect(p.onDepth).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByRole('radio', { name: '2 steps' }));
    expect(p.onDepth).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByRole('radio', { name: 'All' }));
    expect(p.onDepth).toHaveBeenCalledWith('all');
  });

  it('toggles a side, the last one shown staying on', () => {
    expect(toggleSide('both', 'upstream')).toBe('downstream');
    expect(toggleSide('both', 'downstream')).toBe('upstream');
    expect(toggleSide('upstream', 'upstream')).toBe('upstream');
    expect(toggleSide('upstream', 'downstream')).toBe('both');
    expect(toggleSide('downstream', 'upstream')).toBe('both');
  });

  it('says a box with no arrows has none, its tiles held', () => {
    const isolated = buildTraceGraph([{ id: 'web', type: 'shape' }]);
    view({ root: 'web', trace: traceFrom(isolated, 'web', 'both', 'all') });
    expect(screen.getByText('No arrows to or from \u201cWeb\u201d')).toBeTruthy();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Depends on, 0 boxes' }).disabled,
    ).toBe(true);
  });

  it('folds a long side past its first rows, Show N more opening the rest', async () => {
    const many: TraceElement[] = [{ id: 'hub', type: 'shape' }];
    for (let i = 0; i < 11; i++)
      many.push({ id: `n${i}`, type: 'shape' }, arrow(`x${i}`, 'hub', `n${i}`));
    const big = buildTraceGraph(many);
    view({ root: 'hub', trace: traceFrom(big, 'hub', 'both', 'all'), nameOf: (id) => id });
    expect(screen.getAllByRole('button', { name: /show on canvas$/ })).toHaveLength(
      TRACE_GROUP_SHOWN,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show 3 more' }));
    expect(await screen.findAllByRole('button', { name: /show on canvas$/ })).toHaveLength(11);
  });

  it('brings a row’s box into view, and moves between rows with the keys', () => {
    const p = view();
    const rows = screen.getAllByRole('button', { name: /show on canvas$/ });
    fireEvent.click(rows[0]!);
    expect(p.onShow).toHaveBeenCalledWith('api');
    rows[0]!.focus();
    const list = screen.getByRole('list', { name: 'Depends On (2)' });
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[1]);
    fireEvent.keyDown(list, { key: 'Home' });
    expect(document.activeElement).toBe(rows[0]);
    fireEvent.keyDown(list, { key: 'End' });
    expect(document.activeElement).toBe(rows[1]);
    fireEvent.keyDown(list, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(rows[0]);
    fireEvent.keyDown(list, { key: 'x' });
    expect(document.activeElement).toBe(rows[0]);
  });

  it('picks a second box for its routes', () => {
    const p = view();
    fireEvent.change(screen.getByLabelText('Route to'), { target: { value: 'web' } });
    expect(p.onPickTarget).toHaveBeenCalledWith('web');
    fireEvent.change(screen.getByLabelText('Route to'), { target: { value: '' } });
    expect(p.onPickTarget).toHaveBeenCalledWith(null);
    // The traced box is not offered as its own second.
    const options = Array.from(screen.getByLabelText<HTMLSelectElement>('Route to').options).map(
      (o) => o.value,
    );
    expect(options).not.toContain('pay');
  });

  it('lists the routes, the chosen one selected, the keys choosing', () => {
    const routes = traceRoutes(graph, 'web', 'db');
    const p = view({ root: 'web', target: 'db', routes, routeIndex: 0 });
    expect(screen.getByRole('status').textContent).toBe(
      '2 routes from "Web" to "Ledger", shortest first',
    );
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Depends on/ })).toBeNull();
    const options = within(screen.getByRole('listbox')).getAllByRole('option');
    expect(options.map((o) => o.getAttribute('aria-label'))).toEqual([
      'Web → Payments → Ledger, 2 steps',
      'Web → API → Payments → Ledger, 3 steps',
    ]);
    expect(options[0]!.textContent).toBe('Web›Payments›Ledger2 steps');
    expect(options[0]!.getAttribute('aria-selected')).toBe('true');
    fireEvent.click(options[1]!);
    expect(p.onRoute).toHaveBeenCalledWith(1);
    fireEvent.keyDown(options[1]!, { key: 'Enter' });
    expect(p.onRoute).toHaveBeenLastCalledWith(1);
    fireEvent.keyDown(options[1]!, { key: 'a' });
    options[0]!.focus();
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'ArrowDown' });
    expect(p.onRoute).toHaveBeenLastCalledWith(1);
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'q' });
  });

  it('notes a capped list of routes', () => {
    const routes = { ...traceRoutes(graph, 'web', 'db'), capped: true };
    view({ root: 'web', target: 'db', routes });
    expect(screen.getByText('Showing the first 2 routes.')).toBeTruthy();
  });

  it('says when no route runs either way, and offers no copy', () => {
    view({ root: 'db', target: 'zzz', routes: { routes: [], capped: false, way: 'none' } });
    expect(screen.getByRole('status').textContent).toBe('No route between "Ledger" and ""');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Copy as List' }).disabled).toBe(
      true,
    );
  });

  it('offers no copy with nothing traced', () => {
    const isolated = buildTraceGraph([{ id: 'web', type: 'shape' }]);
    view({ root: 'web', trace: traceFrom(isolated, 'web', 'both', 'all') });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Copy as List' }).disabled).toBe(
      true,
    );
  });

  it('copies, says Copied, then reads Copy as List again', async () => {
    vi.useFakeTimers();
    const p = view();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy as List' }));
    });
    expect(p.onCopy).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(COPIED_MS);
    });
    expect(screen.getByRole('button', { name: 'Copy as List' })).toBeTruthy();
  });

  it('says when the browser refused the copy', async () => {
    view({ onCopy: vi.fn(async () => false) });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy as List' }));
    });
    expect(screen.getByRole('button', { name: 'Copy Failed' })).toBeTruthy();
  });

  it('stops tracing, showing its key on a wide screen, and on a phone shows the canvas', () => {
    const onPeek = vi.fn();
    const p = view({ onPeek });
    const stop = screen.getByRole('button', { name: 'Stop Tracing' });
    expect(stop.getAttribute('aria-keyshortcuts')).toBe('Escape');
    expect(stop.textContent).toBe('Stop TracingEsc');
    fireEvent.click(screen.getByRole('button', { name: /^Stop Tracing/ }));
    expect(p.onClear).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Show on Canvas' }));
    expect(onPeek).toHaveBeenCalled();
  });

  it('leaves the key off Stop Tracing in a phone drawer', () => {
    view({ sheet: true });
    expect(screen.getByRole('button', { name: 'Stop Tracing' }).textContent).toBe('Stop Tracing');
  });
});

describe('summaryFor', () => {
  it('asks for a box with none traced', () => {
    expect(
      summaryFor({
        root: null,
        target: null,
        trace: null,
        routes: null,
        direction: 'both',
        nameOf,
      }),
    ).toBe(PICK_TITLE);
  });
});
