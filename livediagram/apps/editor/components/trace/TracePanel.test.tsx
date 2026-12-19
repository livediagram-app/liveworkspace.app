// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { ToolViewStep } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import type { Element } from '@livediagram/document';
import {
  createSelectionStore,
  type SelectionStore,
} from '@liveworkspace/workbench/lib/selection-store';
import { SelectionStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useSelectionStore';

// Trace bound to the editor (docs/specs/008-canvas/trace.md "Picking", "On the canvas", "Local only", "On a phone"):
// it follows the selection, fades the rest of the tab with a stylesheet of its own, brings a row's box into view,
// ends on Escape (its nested level), clears when its box goes, and copies.

const ctx = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/app/document/[id]/EditorContext', () => ({ useEditorContext: () => ctx.value }));
const tracked = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/telemetry', () => ({
  track: (cat: string, verb: string, type: string) => tracked.push(`${cat}·${verb}·${type}`),
}));
const clip = vi.hoisted(() => ({ ok: true, text: '' }));
vi.mock('@liveworkspace/workbench/components/selection-menu/selection-clipboard', () => ({
  writeClipboardText: async (text: string) => {
    clip.text = text;
    return clip.ok;
  },
}));

import { TracePanel } from './TracePanel';
import { setTracePeek } from './trace-state';

const box = (id: string, label: string, x = 0) =>
  ({ id, type: 'shape', shape: 'square', x, y: 0, width: 100, height: 60, label }) as Element;
const arrow = (id: string, from: string, to: string) =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: 'e' },
    to: { kind: 'pinned', elementId: to, anchor: 'w' },
  }) as Element;

const TAB = [
  box('web', 'Web'),
  box('api', 'API', 200),
  box('pay', 'Payments', 400),
  box('lone', 'Lonely', 600),
  arrow('a1', 'web', 'api'),
  arrow('a2', 'api', 'pay'),
];

let store: SelectionStore;
let scrollIntoView: ReturnType<typeof vi.fn>;
let nest: Mock<(step: ToolViewStep | null) => void>;

function setTab(elements: Element[]) {
  ctx.value = { activeTab: { id: 't1', elements }, scrollIntoView };
}

function mount(sheet = false) {
  return render(
    <SelectionStoreProvider store={store}>
      <TracePanel sheet={sheet} nest={nest} />
    </SelectionStoreProvider>,
  );
}

const fadeCss = () => document.querySelector('style[data-trace-fade]')?.textContent ?? '';
const status = () => screen.getAllByRole('status')[0]!.textContent;

beforeEach(() => {
  store = createSelectionStore();
  scrollIntoView = vi.fn();
  nest = vi.fn<(step: ToolViewStep | null) => void>();
  tracked.length = 0;
  clip.ok = true;
  clip.text = '';
  setTab(TAB);
});

afterEach(() => {
  cleanup();
  setTracePeek(false);
});

describe('TracePanel', () => {
  it('opens on Pick a box with nothing selected, fading nothing', () => {
    mount();
    expect(screen.getByText('Pick a box to trace')).toBeTruthy();
    expect(fadeCss()).toBe('');
    expect(tracked).toContain('UI·Opened·Trace');
    expect(nest).toHaveBeenLastCalledWith(null);
  });

  it('traces the selected box straight away, fading the rest', () => {
    store.setSelectedId('api');
    mount();
    expect(status()).toBe('"API" depends on 1 box and affects 1');
    const css = fadeCss();
    for (const id of ['api', 'web', 'pay', 'a1', 'a2']) expect(css).toContain(`"${id}"`);
    expect(css).not.toContain('"lone"');
    // Rings in the panel's colours: the traced box sky, what it depends on violet, what it affects teal.
    expect(css).toContain('[data-element-id="api"]) { outline: 3px solid #0ea5e9');
    expect(css).toContain('[data-element-id="web"]) { outline: 2.5px solid #8b5cf6');
    expect(css).toContain('[data-element-id="pay"]) { outline: 2.5px solid #14b8a6');
    // Escape and the band's back end the trace first.
    const step = nest.mock.calls.at(-1)![0]!;
    act(() => step.back());
    expect(screen.getByText('Pick a box to trace')).toBeTruthy();
    expect(fadeCss()).toBe('');
  });

  it('follows the selection, keeps the trace on an empty one, and ignores arrows', () => {
    mount();
    act(() => store.setSelectedId('web'));
    expect(status()).toBe('"Web" depends on nothing and affects 2');
    act(() => store.setSelectedId(null));
    expect(status()).toBe('"Web" depends on nothing and affects 2');
    act(() => store.setSelectedId('a1'));
    expect(status()).toBe('"Web" depends on nothing and affects 2');
  });

  it('lists the routes to a Shift-clicked second box and fades all but the chosen route', () => {
    mount();
    act(() => store.setSelectedId('web'));
    act(() => store.setSelection({ selectedId: null, multiSelectedIds: new Set(['web', 'pay']) }));
    expect(status()).toBe('1 route from "Web" to "Payments"');
    expect(tracked).toContain('UI·Used·TraceRoutes');
    const css = fadeCss();
    for (const id of ['web', 'api', 'pay', 'a1', 'a2']) expect(css).toContain(`"${id}"`);
    // The two ends sky, the hop between violet.
    expect(css).toContain(':is([data-element-id="web"],[data-element-id="pay"]) { outline: 3px');
    expect(css).toContain(':is([data-element-id="api"]) { outline: 2.5px solid #8b5cf6');
    expect(
      within(screen.getByRole('listbox')).getByRole('option').getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('keeps just the two boxes when no route joins them', () => {
    mount();
    act(() => store.setSelection({ selectedId: null, multiSelectedIds: new Set(['web', 'lone']) }));
    expect(status()).toBe('No route between "Web" and "Lonely"');
    const css = fadeCss();
    expect(css).toContain('"web"');
    expect(css).toContain('"lone"');
    expect(css).not.toContain('"api"');
  });

  it('picks with the pickers, and Stop Tracing ends the trace while the box stays selected', () => {
    store.setSelectedId('api');
    mount();
    fireEvent.change(screen.getByLabelText('Traced box'), { target: { value: 'pay' } });
    expect(status()).toBe('"Payments" depends on 2 boxes and affects nothing');
    fireEvent.change(screen.getByLabelText('Route to'), { target: { value: 'web' } });
    expect(status()).toBe('Nothing runs from "Payments" to "Web". 1 route runs back.');
    fireEvent.click(screen.getByRole('button', { name: /^Stop Tracing/ }));
    expect(screen.getByText('Pick a box to trace')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Box'), { target: { value: 'api' } });
    fireEvent.change(screen.getByLabelText('Traced box'), { target: { value: '' } });
    expect(screen.getByText('Pick a box to trace')).toBeTruthy();
  });

  it('lists a picked box with no arrows in the Box picker', () => {
    store.setSelectedId('lone');
    mount();
    expect(status()).toBe('"Lonely" has no arrows to other boxes');
    expect(screen.getByLabelText<HTMLSelectElement>('Traced box').value).toBe('lone');
  });

  it('switches direction and depth', () => {
    store.setSelectedId('web');
    mount();
    fireEvent.click(screen.getByRole('radio', { name: '1 step' }));
    expect(status()).toBe('"Web" depends on nothing and affects 1');
    // The tiles count both sides at this depth, whichever is shown.
    expect(screen.getByRole('button', { name: 'Affects, 1 box' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Affects/ }));
    expect(status()).toBe('"Web" depends on nothing');
    expect(
      screen.getByRole('button', { name: 'Affects, 1 box' }).getAttribute('aria-pressed'),
    ).toBe('false');
  });

  it('brings a row’s box into view without changing the selection', () => {
    store.setSelectedId('web');
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Payments, 2 steps, show on canvas' }));
    expect(scrollIntoView).toHaveBeenCalledWith(400, 0, 100, 60, { center: true });
    expect(store.get().selectedId).toBe('web');
  });

  it('ends the trace when its box is deleted', () => {
    store.setSelectedId('api');
    const view = mount();
    setTab([...TAB.filter((el) => el.id !== 'api'), arrow('a5', 'web', 'pay')]);
    view.rerender(
      <SelectionStoreProvider store={store}>
        <TracePanel sheet={false} nest={nest} />
      </SelectionStoreProvider>,
    );
    expect(screen.getByText('Pick a box to trace')).toBeTruthy();
  });

  it('copies the trace, and the chosen route', async () => {
    store.setSelectedId('web');
    mount();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy as List' }));
    });
    expect(clip.text).toBe(
      '"Web" depends on nothing and affects 2\n\nAffects 2 boxes:\n- API (1 step)\n- Payments (2 steps)',
    );
    expect(tracked).toContain('UI·Used·TraceCopy');
    act(() => store.setSelection({ selectedId: null, multiSelectedIds: new Set(['web', 'pay']) }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^(Copy as List|Copied)$/ }));
    });
    expect(clip.text).toBe('Route from "Web" to "Payments": Web → API → Payments');
  });

  it('does not count a refused copy', async () => {
    clip.ok = false;
    store.setSelectedId('web');
    mount();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy as List' }));
    });
    expect(tracked).not.toContain('UI·Used·TraceCopy');
  });

  it('peeks at the canvas on a phone, and comes back with Show List or Escape', () => {
    store.setSelectedId('web');
    mount(true);
    fireEvent.click(screen.getByRole('button', { name: 'API, 1 step, show on canvas' }));
    const peek = screen.getByRole('region', { name: 'Trace' });
    expect(peek.textContent).toContain('Tracing \u201cWeb\u201d');
    expect(peek.textContent).toContain('Affects 2');
    fireEvent.click(screen.getByRole('button', { name: 'Show List' }));
    expect(screen.queryByRole('region', { name: 'Trace' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show on Canvas' }));
    expect(screen.getByRole('region', { name: 'Trace' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Trace' })).toBeNull();
  });

  it('peeks at routes with the summary line in the bar', () => {
    mount(true);
    act(() => store.setSelection({ selectedId: null, multiSelectedIds: new Set(['web', 'pay']) }));
    fireEvent.click(screen.getByRole('button', { name: 'Show on Canvas' }));
    const peek = screen.getByRole('region', { name: 'Trace' });
    expect(within(peek).getByRole('status').textContent).toBe('1 route from "Web" to "Payments"');
    expect(peek.textContent).not.toContain('Tracing');
  });

  it('ends a peek on a wide window', () => {
    store.setSelectedId('web');
    const view = mount(true);
    fireEvent.click(screen.getByRole('button', { name: 'Show on Canvas' }));
    view.rerender(
      <SelectionStoreProvider store={store}>
        <TracePanel sheet={false} nest={nest} />
      </SelectionStoreProvider>,
    );
    expect(screen.queryByRole('region', { name: 'Trace' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show on Canvas' })).toBeNull();
  });
});
