// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useEffect, useImperativeHandle, useState, type ReactNode, type Ref } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocalBesideTab } from '../../lib/split-presence';
import { writeStoredPair } from '../../lib/split-view';
import { createViewportStore } from '../../lib/viewport-store';
import { createSplitViewFrame, type SplitEditor } from './SplitViewFrame';
import { useSplitViewContext } from './SplitViewContext';
import type { TabSvgViewportHandle } from './TabSvgViewport';

// The frame round the canvas (docs/specs/007-editor/split-view.md): one tab as before, two side by side when split,
// and the view handed over as the editor moves between them.

type Tab = { id: string; name: string; drawn: boolean };
const TABS: Tab[] = [
  { id: 'a', name: 'A', drawn: true },
  { id: 'b', name: 'B', drawn: false },
];
const observers: { cb: () => void; off: () => void }[] = [];
let covered = false;
let paneView: { k: number; x0: number; y0: number } | null = null;
let panes: { tab: Tab; initialAnchor: unknown; fitNonce: number; failed?: boolean }[] = [];

function StaticPane(props: {
  tab: Tab;
  initialAnchor: unknown;
  fitNonce: number;
  failed?: boolean;
  handleRef: Ref<TabSvgViewportHandle>;
  onFocus: (via: 'Click' | 'Hover') => void;
}) {
  panes.push(props);
  useImperativeHandle(props.handleRef, () => ({ anchor: () => paneView }));
  return <button onClick={() => props.onFocus('Click')}>pane {props.tab.name}</button>;
}

let editor: SplitEditor<Tab>;
let update: (next: Partial<SplitEditor<Tab>>) => void = () => {};
const setEditor = (next: Partial<SplitEditor<Tab>>) => act(() => update(next));
const useSplitEditor = () => {
  const [state, set] = useState(editor);
  useEffect(() => {
    update = (next) => set((s) => ({ ...s, ...next }));
  }, []);
  return state;
};
const parts = { useSplitEditor, StaticPane, TabPreview: () => null };
const Plain = createSplitViewFrame<Tab>(parts);
const Whole = createSplitViewFrame<Tab>({
  ...parts,
  hasDrawing: (t) => t.drawn,
  isCanvasCovered: () => covered,
});

const size = { width: window.innerWidth, height: window.innerHeight };
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      entry: { cb: () => void; off: () => void };
      constructor(cb: () => void) {
        this.entry = { cb, off: vi.fn() };
        observers.push(this.entry);
      }
      observe() {}
      disconnect() {
        this.entry.off();
      }
    },
  );
  window.innerWidth = 1600;
  window.innerHeight = 900;
  localStorage.clear();
  covered = false;
  paneView = null;
  panes = [];
  observers.length = 0;
  const main = document.createElement('main');
  main.getBoundingClientRect = () =>
    ({ left: 0, top: 56, right: 800, bottom: 850, width: 800, height: 794 }) as DOMRect;
  editor = {
    tabs: TABS,
    activeId: 'a',
    itemId: 'item',
    hydrated: true,
    loadedTabIds: new Set(['a', 'b']),
    loadTabs: async () => [],
    selectTab: vi.fn((id: string) => setEditor({ activeId: id })),
    suspended: false,
    viewport: createViewportStore(1),
    canvasMainRef: { current: main },
    skipTabFitRef: { current: null },
    fitToScreen: vi.fn(),
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.innerWidth = size.width;
  window.innerHeight = size.height;
});

const MenuEntry = () => {
  const split = useSplitViewContext();
  return <button onClick={() => split!.open('b', 'Menu')}>open beside</button>;
};
const show = (Frame = Plain, footer: ReactNode = <footer>tabs</footer>) =>
  render(
    <Frame header={<header>bar</header>} footer={footer}>
      {(header, foot, splitShowing) => (
        <div data-testid="column" data-split={splitShowing}>
          {header}
          <MenuEntry />
          {foot}
        </div>
      )}
    </Frame>,
  );
const split = (Frame = Plain, pair = { leftId: 'a', rightId: 'b' }, footer?: ReactNode) => {
  writeStoredPair('item', pair);
  return show(Frame, footer);
};
const editorBox = () => screen.getByTestId('column').parentElement!;
const paneBox = (name: string) => screen.getByText(`pane ${name}`).parentElement!;
// React listens for the prefixed name where jsdom has no `animation` style.
const animationEnds = (node: Element) =>
  act(() => void node.dispatchEvent(new Event('webkitAnimationEnd', { bubbles: true })));
const besideTab = () => renderHook(() => useLocalBesideTab()).result.current;
const press = (name: string) => act(() => void fireEvent.click(screen.getByText(name)));

const pressSeam = (label: string) => act(() => void fireEvent.click(screen.getByLabelText(label)));

describe('one tab', () => {
  it('fills the window, with the header and the tab bar in the column', () => {
    show();
    expect(editorBox().style.width).toBe('1600px');
    expect(editorBox().style.transform).toBe('');
    expect(screen.getByTestId('column').dataset.split).toBe('false');
    expect(screen.getByTestId('column').contains(screen.getByText('bar'))).toBe(true);
    expect(screen.getByTestId('column').contains(screen.getByText('tabs'))).toBe(true);
    expect(screen.queryByRole('separator')).toBeNull();
    expect(besideTab()).toBeNull();
  });

  it('keeps one tab while the editor suspends the split or on a phone, then brings it back', () => {
    split();
    expect(screen.getByText('pane B')).toBeTruthy();
    setEditor({ suspended: true });
    expect(screen.queryByText('pane B')).toBeNull();
    setEditor({ suspended: false });
    expect(screen.getByText('pane B')).toBeTruthy();
    act(() => {
      window.innerWidth = 400;
      window.dispatchEvent(new Event('resize'));
    });
    expect(screen.queryByText('pane B')).toBeNull();
  });
});

describe('side by side', () => {
  it('opens beside the tab in hand: the bars across both, the pane sliding in once', () => {
    show();
    press('open beside');
    expect(screen.getByTestId('column').dataset.split).toBe('true');
    expect(screen.getByTestId('column').contains(screen.getByText('bar'))).toBe(false);
    expect(editorBox().style.width).toBe('800px');
    expect(editorBox().style.overflow).toBe('clip');
    expect(paneBox('B').style.left).toBe('800px');
    expect(besideTab()).toBe('b');
    expect(paneBox('B').className).toContain('split-pane-enter');
    // An animation inside the pane is not the pane's own.
    animationEnds(screen.getByText('pane B'));
    expect(paneBox('B').className).toContain('split-pane-enter');
    animationEnds(paneBox('B'));
    expect(paneBox('B').className).not.toContain('split-pane-enter');
  });

  it('puts the editor on the right when its tab is the right one', () => {
    split(Plain, { leftId: 'b', rightId: 'a' });
    expect(editorBox().style.left).toBe('800px');
    expect(paneBox('B').style.left).toBe('0px');
  });

  it('keeps the column’s spacers at the bars’ own heights', () => {
    split();
    const spacers = [...screen.getByTestId('column').querySelectorAll<HTMLElement>('.shrink-0')];
    const footer = screen.getByText('tabs').parentElement!;
    Object.defineProperty(footer, 'offsetHeight', { value: 60 });
    act(() => observers.forEach((o) => o.cb()));
    expect(spacers.map((s) => s.style.height)).toEqual(['0px', '60px']);
    expect(paneBox('B').style.bottom).toBe('60px');
  });

  it('runs both panes to the foot where there is no tab bar', () => {
    split(Plain, undefined, null);
    expect(paneBox('B').style.bottom).toBe('0px');
    expect(screen.getByTestId('column').querySelectorAll('.shrink-0')).toHaveLength(1);
  });

  it('slides away on Close, then closes', () => {
    split();
    pressSeam('Close Side by Side');
    expect(paneBox('B').className).toContain('split-pane-leave');
    animationEnds(paneBox('B'));
    expect(screen.queryByText('pane B')).toBeNull();
    // The next split arrives, never leaves.
    press('open beside');
    expect(paneBox('B').className).toContain('split-pane-enter');
  });

  it('fits both sides at once, greyed where neither has a drawing', () => {
    split();
    pressSeam('Fit Both Sides');
    expect(editor.fitToScreen).toHaveBeenCalledTimes(1);
    expect(panes.at(-1)!.fitNonce).toBe(1);
    cleanup();
    split(Whole);
    const fit = () => screen.getByLabelText<HTMLButtonElement>('Fit Both Sides').disabled;
    expect(fit()).toBe(false);
    setEditor({ tabs: TABS.map((t) => ({ ...t, drawn: false })) });
    expect(fit()).toBe(true);
    setEditor({ tabs: TABS.map((t) => ({ ...t, drawn: t.id === 'b' })) });
    expect(fit()).toBe(false);
  });
});

describe('moving the editor to the other pane', () => {
  it('hands each side’s view to the other, so neither drawing moves', () => {
    split();
    act(() => editor.viewport.setView({ zoom: 2, offset: { x: 10, y: 20 } }));
    paneView = { k: 0.5, x0: 30, y0: 40 };
    press('pane B');
    expect(editor.selectTab).toHaveBeenCalledWith('b');
    expect(editor.skipTabFitRef.current).toBe('b');
    expect(editor.viewport.get().zoom).toBe(0.5);
    expect(panes.at(-1)).toMatchObject({ tab: { id: 'a' }, initialAnchor: { k: 2 } });
    expect(editorBox().style.left).toBe('800px');
    // The chrome slides from the side it left, for as long as that takes.
    expect(editorBox().dataset.splitArrive).toBe('from-left');
    act(() => void vi.advanceTimersByTime(500));
    expect(editorBox().dataset.splitArrive).toBeUndefined();
    press('pane A');
    expect(editorBox().dataset.splitArrive).toBe('from-right');
  });

  it('lets the tab find its own view where a pane has none to hand over', () => {
    split();
    press('pane B');
    expect(editor.skipTabFitRef.current).toBeNull();
    expect(panes.at(-1)!.initialAnchor).not.toBeNull();
  });

  it('hands over nothing from a covered canvas, or before the canvas mounts', () => {
    covered = true;
    split(Whole);
    press('pane B');
    expect(panes.at(-1)!.initialAnchor).toBeNull();
    editor.canvasMainRef.current = null;
    paneView = { k: 0.5, x0: 0, y0: 0 };
    press('pane A');
    expect(panes.at(-1)!.initialAnchor).toBeNull();
    expect(editor.viewport.get().zoom).toBe(1);
  });
});

describe('the editor’s own view', () => {
  it('stays centred on what it was as its pane opens and is resized', () => {
    show();
    press('open beside');
    expect(editor.viewport.get().offset.x).toBe(-400);
    act(() => void fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowLeft' }));
    const width = parseFloat(editorBox().style.width);
    expect(width).toBeLessThan(800);
    expect(editor.viewport.get().offset.x).toBeCloseTo(-400 + (width - 800) / 2);
  });

  it('keeps its usual behaviour for a window resize and for another tab', () => {
    split();
    act(() => {
      window.innerWidth = 1700;
      window.dispatchEvent(new Event('resize'));
    });
    act(() => void fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowLeft' }));
    const before = editor.viewport.get().offset.x;
    // The panes are unequal now, so the editor's width changes with the tab.
    setEditor({ activeId: 'b' });
    expect(editor.viewport.get().offset.x).toBe(before);
  });
});
