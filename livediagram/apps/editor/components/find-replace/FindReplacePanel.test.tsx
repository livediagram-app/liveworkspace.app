// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import { arrow, rich, shape, sticky, tab, text } from './find-replace-fixture';

// Find & Replace bound to the editor (docs/specs/007-editor/find-and-replace.md "Going to a match", "Replace",
// "Sync"): a row goes to its tab, selects and centres the match; Replace and Replace All go through the editor's one
// commit (one undo step, synced as any edit); All tabs loads the tabs not opened yet and never writes a placeholder.

type Ctx = Record<string, unknown>;
// The editor's context, handed down by the harness below as the real provider does.
const held = vi.hoisted(() => ({ context: null as import('react').Context<Ctx> | null }));
vi.mock('@/app/document/[id]/EditorContext', async () => {
  const { useContext } = await import('react');
  return { useEditorContext: () => useContext(held.context!) };
});
vi.mock('@/app/document/[id]/useSelectTab', async () => {
  const { useContext } = await import('react');
  return {
    useSelectTab: () => {
      const value = useContext(held.context!);
      return (id: string) => (value.selectTab as (id: string) => void)(id);
    },
  };
});
const tracked = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/telemetry', () => ({
  track: (cat: string, verb: string, type: string) => tracked.push(`${cat}·${verb}·${type}`),
}));
// Where Tools' panel stands over the canvas, and the Palette strip's padding: measured in the app, given here.
const panel = vi.hoisted(() => ({
  box: null as null | Record<string, number>,
  asked: [] as string[],
}));
vi.mock('@/lib/reveal-frame', () => ({
  toolPanelBox: (_canvas: HTMLElement, selector: string) => {
    panel.asked.push(selector);
    return panel.box;
  },
}));
vi.mock('@/lib/tab-fit-view', () => ({ fitPadding: () => 72 }));
vi.mock('@/components/canvas/text-hug-measure', () => ({ measureDrawnText: () => () => null }));
vi.mock('@/lib/text-hug', () => ({
  hugsText: (el: Element) => el.type === 'text' && 'sizing' in el,
  hugCommittedText: (el: Element & { label?: string }) =>
    (el.label ?? '').trim() === '' ? null : { ...el, width: (el.label ?? '').length * 10 },
}));

// The view as the panel hands it its props, kept so a test can reach a handler the find-only view never draws a control for.
const drawn = vi.hoisted(() => ({
  props: null as null | { onReplace: () => void; onReplaceAll: () => void },
}));
vi.mock('./FindReplaceView', async (importOriginal) => {
  const real = await importOriginal<typeof import('./FindReplaceView')>();
  const { createElement } = await import('react');
  return {
    ...real,
    FindReplaceView: (props: Parameters<typeof real.FindReplaceView>[0]) => {
      drawn.props = props;
      return createElement(real.FindReplaceView, props);
    },
  };
});

import { resetFindReplace, setFindReplace, readFindReplace } from './find-replace-state';
import { FindReplacePanel } from './FindReplacePanel';

let commits = 0;
const EditorCtx = createContext<Ctx>({});
held.context = EditorCtx;

let fitToBounds: Mock<(...args: unknown[]) => void>;
let canvasNode: HTMLElement | null;
let loadAllTabs: Mock<() => unknown>;
let skipTabFitRef: { current: string | null };
let latest: { tabs: Tab[]; activeId: string; selectedId: string | null };
// A commit caught before it lands (to hand it tabs as a collaborator left them), and a sweep that fails to load.
let intercept: ((fn: (ts: Tab[]) => Tab[]) => void) | null;
let sweepLoads: boolean;

function Harness({
  start,
  loaded,
  scoped = false,
  shown,
  children,
}: {
  start: Tab[];
  loaded?: string[];
  scoped?: boolean;
  // The tab on show as the editor last handed it, when it is no longer among the tabs.
  shown?: Tab;
  children: ReactNode;
}) {
  const [tabs, setTabs] = useState(start);
  const [activeId, setActiveId] = useState(start[0]!.id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loadedIds, setLoadedIds] = useState(new Set(loaded ?? start.map((t) => t.id)));
  useLayoutEffect(() => {
    latest = { tabs, activeId, selectedId };
  });
  const value: Ctx = {
    tabs,
    activeTab: shown ?? tabs.find((t) => t.id === activeId),
    activeId,
    loadedTabIds: loadedIds,
    loadAllTabs: () => {
      loadAllTabs();
      if (sweepLoads) setLoadedIds(new Set(tabs.map((t) => t.id)));
      return Promise.resolve();
    },
    commitTabs: (fn: (ts: Tab[]) => Tab[]) => {
      commits += 1;
      if (intercept) intercept(fn);
      else setTabs(fn);
    },
    setSelectedId,
    selectTab: (id: string) => {
      setActiveId(id);
      setSelectedId(null);
    },
    skipTabFitRef,
    fitToBounds,
    canvasMainRef: { current: canvasNode },
    sessionTabScope: scoped ? 't1' : null,
  };
  return <EditorCtx.Provider value={value}>{children}</EditorCtx.Provider>;
}

function mount(
  start: Tab[],
  opts: {
    loaded?: string[];
    scoped?: boolean;
    sheet?: boolean;
    shown?: Tab;
    findOnly?: boolean;
  } = {},
) {
  return render(
    <Harness start={start} loaded={opts.loaded} scoped={opts.scoped} shown={opts.shown}>
      <FindReplacePanel sheet={opts.sheet ?? false} findOnly={opts.findOnly ?? false} />
    </Harness>,
  );
}

const named = (t: Tab, name: string): Tab => ({ ...t, name });
const DIAGRAM = () => [
  named(tab('t1', [shape('a', 'Payment API'), sticky('b', 'pay later')]), 'Services'),
  named(tab('t2', [shape('c', 'Payment team', { x: 400, y: 300 })]), 'People'),
  named(tab('t3', [shape('d', 'Nothing here')]), ''),
];
const label = (tabId: string, elId: string) =>
  (
    latest.tabs.find((t) => t.id === tabId)!.elements.find((e) => e.id === elId) as {
      label?: string;
    }
  ).label;
const status = () => screen.getAllByRole('status')[0]!.textContent;

beforeEach(() => {
  commits = 0;
  fitToBounds = vi.fn<(...args: unknown[]) => void>();
  canvasNode = document.createElement('main');
  panel.box = null;
  panel.asked.length = 0;
  loadAllTabs = vi.fn<() => unknown>();
  skipTabFitRef = { current: null };
  intercept = null;
  sweepLoads = true;
  tracked.length = 0;
  resetFindReplace();
});
afterEach(cleanup);

describe('FindReplacePanel: finding', () => {
  it('tells it opened, and finds on this tab by default', () => {
    setFindReplace({ query: 'payment' });
    mount(DIAGRAM());
    expect(tracked).toEqual(['UI·Opened·FindReplace']);
    expect(status()).toBe('1 match');
    expect(screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual([
      'Services, 1 match',
    ]);
  });

  it('finds on every tab with All tabs, loading the tabs not opened yet first', async () => {
    setFindReplace({ query: 'payment' });
    const start = DIAGRAM();
    // t2 has not loaded: a placeholder with no elements.
    start[1] = { ...start[1]!, elements: [] };
    mount(start, { loaded: ['t1'] });
    fireEvent.click(screen.getByRole('radio', { name: 'All tabs' }));
    expect(await screen.findByText('1 match in 1 tab')).toBeTruthy();
    expect(loadAllTabs).toHaveBeenCalledTimes(1);
    expect(readFindReplace().scope).toBe('all');
  });

  it('says how many tabs could not be searched', async () => {
    sweepLoads = false;
    setFindReplace({ query: 'payment', scope: 'all' });
    const start = DIAGRAM();
    start[1] = { ...start[1]!, elements: [] };
    mount(start, { loaded: ['t1'] });
    expect(await screen.findByText('1 match in 1 tab. 1 tab could not be searched.')).toBeTruthy();
  });

  it('counts tabs not searched in the plural', async () => {
    sweepLoads = false;
    setFindReplace({ query: 'payment', scope: 'all' });
    const start = DIAGRAM().map((t, i) => (i === 0 ? t : { ...t, elements: [] }));
    mount(start, { loaded: ['t1'] });
    expect(await screen.findByText('1 match in 1 tab. 2 tabs could not be searched.')).toBeTruthy();
  });

  it('stops loading when the sweep fails', async () => {
    loadAllTabs.mockImplementation(() => {
      throw new Error('offline');
    });
    setFindReplace({ query: 'payment', scope: 'all' });
    mount(DIAGRAM());
    expect(await screen.findByText('2 matches in 2 tabs')).toBeTruthy();
  });

  it('names an unnamed tab', () => {
    setFindReplace({ query: 'nothing', scope: 'all' });
    mount(DIAGRAM());
    expect(screen.getByRole('group', { name: 'Untitled tab, 1 match' })).toBeTruthy();
  });

  it('keeps to the one tab on a one-tab link, offering no choice', () => {
    setFindReplace({ query: 'payment', scope: 'all' });
    mount(DIAGRAM(), { scoped: true });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(status()).toBe('1 match');
  });
});

describe('FindReplacePanel: fields', () => {
  it('keeps what is typed and chosen in the session', () => {
    mount(DIAGRAM());
    fireEvent.change(screen.getByRole('textbox', { name: 'Find' }), { target: { value: 'pay' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Replace with' }), {
      target: { value: 'bill' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Match case' }));
    fireEvent.click(screen.getByRole('button', { name: 'Whole word' }));
    fireEvent.click(screen.getByRole('radio', { name: 'All tabs' }));
    fireEvent.click(screen.getByRole('radio', { name: 'This tab' }));
    expect(readFindReplace()).toMatchObject({
      query: 'pay',
      replacement: 'bill',
      matchCase: true,
      wholeWord: true,
      scope: 'tab',
    });
  });

  it('leaves a sweep that settles after closing alone', async () => {
    let settle = () => {};
    loadAllTabs.mockImplementation(
      () =>
        new Promise<void>((r) => {
          settle = r;
        }),
    );
    setFindReplace({ query: 'pay', scope: 'all' });
    const { unmount } = mount(DIAGRAM());
    await act(async () => {});
    unmount();
    await act(async () => settle());
    expect(loadAllTabs).toHaveBeenCalledTimes(1);
  });
});

describe('FindReplacePanel: going to a match', () => {
  it('switches tab, selects the element and centres it, aimed before the tab lands', async () => {
    setFindReplace({ query: 'payment', scope: 'all' });
    mount(DIAGRAM());
    fireEvent.click(await screen.findByRole('button', { name: /Square on People/ }));
    expect(latest.activeId).toBe('t2');
    expect(latest.selectedId).toBe('c');
    expect(skipTabFitRef.current).toBe('t2');
    expect(fitToBounds).toHaveBeenCalledWith(
      { x: 400, y: 300, w: 120, h: 60 },
      { maxZoom: 1, clearOf: null, padding: 72 },
    );
    expect(screen.getByText('2 of 2')).toBeTruthy();
  });

  it('stays on the tab for a match on it', async () => {
    setFindReplace({ query: 'payment', scope: 'all' });
    mount(DIAGRAM());
    fireEvent.click(await screen.findByRole('button', { name: /Square on Services/ }));
    expect(skipTabFitRef.current).toBeNull();
    expect(latest.selectedId).toBe('a');
  });

  it('steps from the tab on show with Next, round with Previous', async () => {
    setFindReplace({ query: 'pay', scope: 'all' });
    mount(DIAGRAM());
    await screen.findByText('3 matches in 2 tabs');
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    expect(latest.selectedId).toBe('a');
    fireEvent.click(screen.getByRole('button', { name: 'Previous match' }));
    expect(latest.selectedId).toBe('c');
    fireEvent.click(screen.getByRole('button', { name: 'Previous match' }));
    expect(latest.selectedId).toBe('b');
  });

  it('starts Previous from the last match', () => {
    setFindReplace({ query: 'pay' });
    mount(DIAGRAM());
    fireEvent.click(screen.getByRole('button', { name: 'Previous match' }));
    expect(latest.selectedId).toBe('b');
  });

  it('does nothing on Enter with no matches', () => {
    setFindReplace({ query: 'zzz' });
    mount(DIAGRAM());
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Find' }), { key: 'Enter' });
    expect(fitToBounds).not.toHaveBeenCalled();
  });

  it('on a phone, peeks at the match with a bar to step or go back to the list', async () => {
    setFindReplace({ query: 'pay', scope: 'all' });
    mount(DIAGRAM(), { sheet: true });
    fireEvent.click(await screen.findByRole('button', { name: /Square on Services/ }));
    expect(readFindReplace().peeking).toBe(true);
    const bar = await screen.findByRole('region', { name: 'Find & Replace' });
    expect(bar.textContent).toContain('Match 1 of 3');
    fireEvent.click(screen.getAllByRole('button', { name: 'Next match' }).at(-1)!);
    expect(latest.selectedId).toBe('b');
    fireEvent.click(screen.getAllByRole('button', { name: 'Previous match' }).at(-1)!);
    expect(latest.selectedId).toBe('a');
    fireEvent.click(screen.getByRole('button', { name: 'Show List' }));
    expect(readFindReplace().peeking).toBe(false);
    expect(screen.queryByRole('region', { name: 'Find & Replace' })).toBeNull();
  });

  it('ends a peek on a wider window and on closing', () => {
    setFindReplace({ query: 'pay', peeking: true });
    const { unmount } = mount(DIAGRAM(), { sheet: false });
    expect(readFindReplace().peeking).toBe(false);
    setFindReplace({ peeking: true });
    unmount();
    expect(readFindReplace().peeking).toBe(false);
  });

  it('shows the summary on the peek bar before a match is in hand', () => {
    setFindReplace({ query: 'pay', peeking: true });
    mount(DIAGRAM(), { sheet: true });
    expect(screen.getByRole('region', { name: 'Find & Replace' }).textContent).toContain(
      '2 matches',
    );
  });
});

describe('FindReplacePanel: framing a match clear of the panel', () => {
  it("frames the match in the canvas left free of Tools' panel, so its toolbar is never behind it", async () => {
    panel.box = { left: 1190, right: 1810, top: 270, bottom: 1210 };
    setFindReplace({ query: 'payment', scope: 'all' });
    mount(DIAGRAM());
    fireEvent.click(await screen.findByRole('button', { name: /Square on People/ }));
    expect(panel.asked).toEqual(['[data-find-replace]']);
    expect(fitToBounds).toHaveBeenCalledWith(
      { x: 400, y: 300, w: 120, h: 60 },
      { maxZoom: 1, clearOf: panel.box, padding: 72 },
    );
  });

  it('frames on the whole canvas on a phone, its sheet stepping aside', async () => {
    panel.box = { left: 0, right: 390, top: 300, bottom: 844 };
    setFindReplace({ query: 'payment' });
    mount(DIAGRAM(), { sheet: true });
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    expect(fitToBounds).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ clearOf: null }),
    );
  });

  it('frames with no canvas measured yet, unpadded', () => {
    canvasNode = null;
    setFindReplace({ query: 'payment' });
    mount(DIAGRAM());
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    expect(fitToBounds).toHaveBeenCalledWith(
      { x: 0, y: 0, w: 120, h: 60 },
      { maxZoom: 1, clearOf: null },
    );
  });

  it('frames a flat match (a straight arrow) at least a pixel each way', () => {
    setFindReplace({ query: 'calls' });
    mount([tab('t1', [arrow('a', 'calls')])]);
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    const [box] = fitToBounds.mock.calls[0]! as [{ w: number; h: number }];
    expect(box.w).toBeGreaterThanOrEqual(1);
    expect(box.h).toBeGreaterThanOrEqual(1);
  });
});

describe('FindReplacePanel: a match gone under it', () => {
  it('goes nowhere when its tab is no longer among the tabs', () => {
    setFindReplace({ query: 'pay' });
    mount(DIAGRAM(), { shown: tab('gone', [shape('g', 'pay')]) });
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    expect(latest.selectedId).toBeNull();
    expect(fitToBounds).not.toHaveBeenCalled();
  });
});

describe('FindReplacePanel: find-only', () => {
  it('finds and goes to a match, and never writes, whatever reaches it', async () => {
    setFindReplace({ query: 'pay', replacement: 'bill', scope: 'all' });
    mount(DIAGRAM(), { findOnly: true });
    fireEvent.click(await screen.findByRole('button', { name: /Square on People/ }));
    expect(latest.selectedId).toBe('c');
    expect(screen.queryByRole('button', { name: 'Replace' })).toBeNull();
    // Enter in Find steps; Alt+Enter, the view's only way to Replace All, is refused under it too.
    const find = screen.getByRole('textbox', { name: 'Find' });
    fireEvent.keyDown(find, { key: 'Enter', altKey: true });
    fireEvent.keyDown(find, { key: 'Enter' });
    expect(commits).toBe(0);
    expect(label('t1', 'a')).toBe('Payment API');
  });

  it('refuses Replace and Replace All reached past the view', async () => {
    setFindReplace({ query: 'pay', replacement: 'bill', scope: 'all' });
    mount(DIAGRAM(), { findOnly: true });
    await screen.findByRole('button', { name: /Square on People/ });
    act(() => {
      drawn.props!.onReplace();
      drawn.props!.onReplaceAll();
    });
    expect(commits).toBe(0);
    expect(label('t1', 'a')).toBe('Payment API');
  });
});

describe('FindReplacePanel: Replace', () => {
  it('replaces the match in hand as one commit, then goes to the next', async () => {
    setFindReplace({ query: 'pay', replacement: 'bill', scope: 'all' });
    mount(DIAGRAM());
    fireEvent.click(await screen.findByRole('button', { name: /Square on Services/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(commits).toBe(1);
    expect(label('t1', 'a')).toBe('billment API');
    expect(label('t1', 'b')).toBe('pay later');
    expect(tracked).toContain('UI·Used·FindReplace');
    // The next match is in hand and on show.
    expect(latest.selectedId).toBe('b');
    expect(screen.getByText('1 of 2')).toBeTruthy();
  });

  it('never matches its own new words', async () => {
    setFindReplace({ query: 'pay', replacement: 'repay' });
    mount([tab('t1', [shape('a', 'pay pay')])]);
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(label('t1', 'a')).toBe('repay pay');
    expect(await screen.findByText('2 of 2')).toBeTruthy();
  });

  it('with no match in hand, goes to the first instead of replacing', () => {
    setFindReplace({ query: 'pay', replacement: 'bill' });
    mount(DIAGRAM());
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(commits).toBe(0);
    expect(latest.selectedId).toBe('a');
  });

  it('refuses a locked match, saying why', () => {
    setFindReplace({ query: 'pay', replacement: 'bill' });
    mount([tab('t1', [shape('a', 'pay', { locked: true })])]);
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(commits).toBe(0);
    expect(status()).toBe('This match is locked.');
  });

  it('writes nothing when the match changed under it (someone else edited it)', () => {
    setFindReplace({ query: 'pay', replacement: 'bill' });
    mount([tab('t1', [shape('a', 'pay')])]);
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    let out: Tab[] = [];
    // A collaborator's edit lands between the press and the commit.
    intercept = (fn) => {
      out = fn([tab('t1', [shape('a', 'other')])]);
    };
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect((out[0]!.elements[0] as { label?: string }).label).toBe('other');
  });

  it('writes nothing when the tab is gone', () => {
    setFindReplace({ query: 'pay', replacement: 'bill' });
    mount([tab('t1', [shape('a', 'pay')])]);
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    const other = [tab('t9', [shape('z', 'pay')])];
    let out: Tab[] = [];
    intercept = (fn) => {
      out = fn(other);
    };
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(out).toBe(other);
  });

  it('refits a text box that hugs its words', () => {
    setFindReplace({ query: 'pay', replacement: 'billing', scope: 'all' });
    mount([tab('t1', [text('x', 'pay', { sizing: 'fit', width: 30 }), shape('s', 'pay')])]);
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    const [x, s] = latest.tabs[0]!.elements as (Element & { width: number })[];
    expect(x!.width).toBe(70);
    expect(s!.width).toBe(120);
  });

  it('keeps an emptied hugging box at its size', () => {
    setFindReplace({ query: 'pay', replacement: '' });
    mount([tab('t1', [text('x', 'pay', { sizing: 'fit', width: 30 })])]);
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    expect((latest.tabs[0]!.elements[0] as Element & { width: number }).width).toBe(30);
  });
});

describe('FindReplacePanel: Replace All', () => {
  it('replaces every match on every tab as one commit, keeping formatting, and reports it', async () => {
    const start = DIAGRAM();
    start[2] = named(
      tab('t3', [
        rich('r', [
          { text: 'Pay', bold: true },
          { text: 'ment', italic: true },
        ]),
      ]),
      'Docs',
    );
    setFindReplace({ query: 'payment', replacement: 'Billing', scope: 'all' });
    mount(start);
    await screen.findByText('3 matches in 3 tabs');
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    expect(commits).toBe(1);
    expect(label('t1', 'a')).toBe('Billing API');
    expect(label('t2', 'c')).toBe('Billing team');
    expect(latest.tabs[2]!.elements[0]).toMatchObject({
      label: 'Billing',
      richText: [{ text: 'Billing', bold: true }],
    });
    expect(await screen.findByText('Replaced 3 in 3 tabs')).toBeTruthy();
    expect(tracked).toContain('UI·Used·FindReplaceAll');
  });

  it('on This tab, leaves every other tab alone', () => {
    const start = DIAGRAM();
    setFindReplace({ query: 'payment', replacement: 'Billing' });
    mount(start);
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    expect(label('t1', 'a')).toBe('Billing API');
    expect(latest.tabs[1]).toBe(start[1]);
  });

  it('never writes a tab still a placeholder', async () => {
    const start = DIAGRAM();
    const ghost = { ...start[1]!, elements: [] };
    start[1] = ghost;
    setFindReplace({ query: 'payment', replacement: 'Billing', scope: 'all' });
    sweepLoads = false;
    mount(start, { loaded: ['t1'] });
    await screen.findByText(/could not be searched/);
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    expect(latest.tabs[1]).toBe(ghost);
  });

  it('writes a tab that has content though not marked loaded', async () => {
    setFindReplace({ query: 'payment', replacement: 'Billing', scope: 'all' });
    sweepLoads = false;
    mount(DIAGRAM(), { loaded: ['t1'] });
    await screen.findByText('2 matches in 2 tabs');
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    expect(label('t2', 'c')).toBe('Billing team');
  });

  it('reports locked matches left and tells nothing replaced', async () => {
    setFindReplace({ query: 'pay', replacement: 'bill' });
    mount([tab('t1', [shape('a', 'pay', { locked: true }), shape('b', 'pay')])]);
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    expect(await screen.findByText('Replaced 1 in 1 tab. 1 locked was left.')).toBeTruthy();
  });

  it('does nothing with no matches', () => {
    setFindReplace({ query: 'zzz' });
    mount(DIAGRAM());
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Find' }), {
      key: 'Enter',
      altKey: true,
    });
    expect(commits).toBe(0);
  });

  it('tells no use when the matches went before the commit', async () => {
    setFindReplace({ query: 'pay', replacement: 'bill' });
    mount([tab('t1', [shape('a', 'pay')])]);
    intercept = (fn) => {
      fn([tab('t1', [])]);
    };
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    expect(await screen.findByText('Replaced 0 in 0 tabs')).toBeTruthy();
    expect(tracked).not.toContain('UI·Used·FindReplaceAll');
  });

  it('clears the report when the search changes', async () => {
    setFindReplace({ query: 'pay', replacement: 'bill' });
    mount([tab('t1', [shape('a', 'pay pay')])]);
    fireEvent.click(screen.getByRole('button', { name: 'Replace All' }));
    await screen.findByText('Replaced 2 in 1 tab');
    act(() => setFindReplace({ query: 'bill' }));
    expect(await screen.findByText('2 matches')).toBeTruthy();
  });
});
