import { act, cleanup, render } from '@testing-library/react';
import { createElement, useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answerArticleClaim,
  getLocalArticleHold,
  receiveArticleHold,
  resetArticleHoldsForTests,
  setArticleHoldsLive,
  setArticleHoldsTab,
  syncArticleHolders,
} from '@liveworkspace/workbench/lib/article/article-holds-store';
import type { TestElement, TestTab } from './bindings';

// Shapes copied from a canvas and pasted into an article's writing (each product's docs/specs/007-editor/article-pages.md
// "Drawings on the clipboard"), through the editor as it is mounted: the writing's view, the canvas's own paste
// listener, the tab's edits and their undo; and a drawing cut with the words around it. Run by livedocuments and liveknowledge over their own modules.

type Block = { id: string; type: string; [field: string]: unknown };
type Zone = Block & {
  zone: string;
  width: number;
  height: number;
  at?: { page: string; x: number; y: number };
};
type Laid = { id: string; rect: { x: number; y: number; width: number; height: number } };
type MapTabs = (map: (ts: TestTab[]) => TestTab[]) => void;
/** What the suite reads of an editor's view. */
type View = {
  dom: HTMLElement;
  dispatch: (tr: unknown) => void;
  state: {
    doc: {
      forEach: (
        f: (node: { attrs: { id: string }; textContent: string }, pos: number) => void,
      ) => void;
      descendants: (f: (node: { type: { name: string } }, pos: number) => void) => void;
    };
    tr: { setSelection: (s: unknown) => unknown };
  };
};

export type CanvasPasteBindings = {
  /** The app's clipboard kind ("livedocuments.elements"), and another app's. */
  kind: string;
  ArticleEditor: unknown;
  useArticles: unknown;
  useClipboard: unknown;
  setArticleCapsToast: (say: ((message: string) => void) | null) => void;
  layOut: (tab: never) => readonly Laid[];
  /** ProseMirror's own, from the app. */
  caretAt: (doc: never, pos: number) => unknown;
  pickAt: (doc: never, pos: number) => unknown;
  spanAt: (doc: never, from: number, to: number) => unknown;
  /** The most elements a copy puts on the clipboard. */
  mostCopied: number;
  mostOnTab: number;
};

const PAGE = { id: 'p1', orientation: 'portrait', kind: 'article', flow: 'f' };
const words = (id: string, text: string, style?: string): Block => ({
  id,
  type: 'paragraph',
  ...(style ? { style } : {}),
  runs: text ? [{ text }] : [],
});
const cells = (...ids: string[]) => ids.map((id) => ({ id, runs: [{ text: id }] }));

export function describeCanvasPaste(b: CanvasPasteBindings): void {
  const useArticles = b.useArticles as (deps: object) => Record<string, unknown> | null;
  const useClipboard = b.useClipboard as (deps: object) => { copySelection: () => void };
  const Editor = b.ArticleEditor as ComponentType<Record<string, unknown>>;
  const layOut = b.layOut as (tab: TestTab) => readonly Laid[];

  let tab: TestTab;
  let undo: () => void;
  let redo: () => void;
  let copyAll: () => void;
  let said: string[];
  let toasts: string[];
  const writeText = vi.fn((_text: string) => Promise.resolve());

  function Harness({
    start,
    canEdit,
    writes,
  }: {
    start: TestTab;
    canEdit: boolean;
    writes: boolean;
  }) {
    const [state, setState] = useState({
      past: [] as TestTab[],
      now: start,
      future: [] as TestTab[],
    });
    const seq = useRef(0);
    const commitTabs: MapTabs = useCallback((map) => {
      seq.current += 1;
      setState((s) => ({ past: [...s.past, s.now], now: map([s.now])[0]!, future: [] }));
    }, []);
    const tickTabs: MapTabs = useCallback((map) => {
      setState((s) => {
        const now = map([s.now])[0]!;
        return now === s.now ? s : { ...s, now };
      });
    }, []);
    const back = () =>
      setState((s) =>
        s.past.length
          ? { past: s.past.slice(0, -1), now: s.past.at(-1)!, future: [s.now, ...s.future] }
          : s,
      );
    const forth = () =>
      setState((s) =>
        s.future.length
          ? { past: [...s.past, s.now], now: s.future[0]!, future: s.future.slice(1) }
          : s,
      );
    const pages = layOut(state.now);
    const articles = useArticles({
      activeTab: state.now,
      on: true,
      pages,
      localEditSeq: seq,
      placeAt: () => {},
      canEdit,
      canWrite: writes,
      commitTabs,
      tickTabs,
      undo: back,
      redo: forth,
      clearSelection: () => {},
      openNote: () => {},
      reveal: () => {},
    })!;
    const clipboard = useClipboard({
      isReadOnly: !canEdit,
      embedMode: false,
      readSelection: () => ({
        selectedId: null,
        multiSelectedIds: new Set(state.now.elements.map((el) => el.id)),
      }),
      editingId: null,
      setEditingId: () => {},
      activeTab: state.now,
      commit: (map: (els: TestElement[]) => TestElement[]) =>
        commitTabs((ts) => ts.map((t) => ({ ...t, elements: map(t.elements) }))),
      setSelectedId: () => {},
      setMultiSelectedIds: () => {},
      ownerId: 'me',
      documentId: 'd',
      toast: { info: (m: string) => toasts.push(m), error: (m: string) => toasts.push(m) },
    });
    useLayoutEffect(() => {
      tab = state.now;
      undo = back;
      redo = forth;
      copyAll = () => clipboard.copySelection();
    });
    return createElement(Editor, {
      flow: 'f',
      pages,
      doc: (articles.flows as Record<string, unknown>).f,
      editable: articles.editable,
      reshape: articles.reshape,
      interactive: true,
      zoom: 1,
      ink: { tone: '#ffffff', dark: false },
      themeAccent: '#000000',
      margin: 72,
      onCommit: articles.onCommit,
      onLayout: articles.onLayout,
      onUndo: articles.undo,
      onRedo: articles.redo,
      onLinkRequest: () => {},
      onInsert: articles.insertObject,
      zonePaste: articles.zonePaste,
      onWritingPress: () => {},
      focusRequest: null,
    });
  }

  const pageAt = layOut({ id: 't', name: 'T', elements: [], pages: [PAGE] })[0]!.rect;
  const shape = (id: string, x: number, y: number, more: object = {}): TestElement => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y,
    width: 120,
    height: 60,
    label: id,
    ...more,
  });
  const tabOf = (blocks: Block[], elements: TestElement[] = []): TestTab => ({
    id: 't',
    name: 'Tab',
    pages: [PAGE],
    elements,
    articles: { f: { blocks } },
  });

  const view = () => Reflect.get(window, '__articleView') as View;
  async function open(start: TestTab, { canEdit = true, writes = true } = {}) {
    render(<Harness start={start} canEdit={canEdit} writes={writes} />);
    await vi.waitFor(() => expect(view()).toBeTruthy());
  }
  const blocks = () => (tab.articles as { f: { blocks: Block[] } }).f.blocks;
  const zones = () => blocks().filter((x): x is Zone => x.type === 'zone');
  /** The writing as a list: each block's words, or what kind of zone it is. */
  const writing = () =>
    blocks().map((x) =>
      x.type === 'zone'
        ? (x as Zone).zone
        : x.type === 'paragraph'
          ? ((x.runs as { text: string }[] | undefined) ?? []).map((r) => r.text).join('')
          : x.type,
    );
  const boxOf = (z: Zone) => {
    const { rect } = layOut(tab).find((p) => p.id === z.at!.page)!;
    return { x: rect.x + z.at!.x, y: rect.y + z.at!.y, width: z.width, height: z.height };
  };
  /** The boxes that stand whole inside a zone, by their words. */
  const wholeIn = (z: Zone) => {
    const box = boxOf(z);
    return tab.elements
      .filter((e) => {
        if (e.type === 'arrow') return false;
        const [x, y, w, h] = [e.x, e.y, e.width, e.height] as number[];
        return (
          x! >= box.x &&
          y! >= box.y &&
          x! + w! <= box.x + box.width &&
          y! + h! <= box.y + box.height
        );
      })
      .map((e) => e.label);
  };

  const pasteText = (text: string) => {
    const e = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'clipboardData', {
      value: {
        getData: (k: string) => (k === 'text/plain' ? text : ''),
        types: ['text/plain'],
        files: [],
        items: [],
      },
    });
    act(() => void view().dom.dispatchEvent(e));
  };
  const copied = (elements: TestElement[]) =>
    JSON.stringify({ kind: b.kind, schemaVersion: 2, copiedAt: 0, elements });
  const paste = (elements: TestElement[]) => pasteText(copied(elements));
  const select = (at: (doc: never, pos: number) => unknown, pos: number) =>
    act(() => {
      const v = view();
      v.dispatch(v.state.tr.setSelection(at(v.state.doc as never, pos)));
    });
  const posOf = (id: string) => {
    let at = -1;
    view().state.doc.forEach((n, pos) => {
      if (n.attrs.id === id) at = pos;
    });
    return at;
  };
  const caretIn = (id: string, offset: number) => select(b.caretAt, posOf(id) + 1 + offset);
  const TWO = [shape('one', 5_000, 9_000), shape('two', 5_200, 9_000)];

  // jsdom lays nothing out: each block of the writing stands 300 px under the one before it.
  beforeEach(() => {
    said = [];
    toasts = [];
    writeText.mockClear();
    b.setArticleCapsToast((m) => said.push(m));
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const i = this.parentElement?.classList.contains('article-flow')
        ? [...this.parentElement.children].indexOf(this)
        : 0;
      return new DOMRect(0, i * 300, 400, 240);
    });
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (
      this: HTMLElement,
    ) {
      return [this.getBoundingClientRect()] as unknown as DOMRectList;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  });
  afterEach(() => {
    cleanup();
    resetArticleHoldsForTests();
    b.setArticleCapsToast(null);
    vi.restoreAllMocks();
  });

  describe('shapes copied from a canvas, pasted into the writing', () => {
    it('make a drawing where the caret is: in a paragraph, at its start, its end, and an empty one', async () => {
      const start = [
        words('a', 'Above'),
        words('b', 'Before after'),
        words('e', ''),
        words('c', 'Below'),
      ];
      const at = async (id: string, offset: number) => {
        cleanup();
        await open(tabOf(start));
        caretIn(id, offset);
        paste(TWO);
        expect(zones()).toHaveLength(1);
        expect(wholeIn(zones()[0]!)).toEqual(['one', 'two']);
        return writing();
      };
      expect(await at('b', 7)).toEqual(['Above', 'Before ', 'drawing', 'after', '', 'Below']);
      expect(await at('b', 0)).toEqual(['Above', 'drawing', 'Before after', '', 'Below']);
      expect(await at('b', 12)).toEqual(['Above', 'Before after', 'drawing', '', 'Below']);
      expect(await at('e', 0)).toEqual(['Above', 'Before after', 'drawing', 'Below']);
      expect([...said, ...toasts]).toEqual([]);
    });

    it('leave the pictures and drawings already there with their own zones, and one step undoes it', async () => {
      const own = (id: string, zone: string, y: number): Block => ({
        id,
        type: 'zone',
        zone,
        width: 300,
        height: 240,
        at: { page: 'p1', x: 0, y },
      });
      const start = tabOf(
        [
          words('a', 'Above'),
          words('b', 'Below'),
          own('pic', 'object', 600),
          own('dr', 'drawing', 900),
        ],
        [
          {
            id: 'cat',
            type: 'image',
            imageId: 'i',
            x: pageAt.x,
            y: pageAt.y + 600,
            width: 300,
            height: 240,
            label: 'cat',
          },
          shape('old', pageAt.x + 30, pageAt.y + 930),
        ],
      );
      await open(start);
      caretIn('a', 5);
      // Copied from where the drawing and the picture stand on this very page.
      paste([
        shape('one', pageAt.x + 40, pageAt.y + 640),
        shape('two', pageAt.x + 40, pageAt.y + 940),
      ]);
      expect(writing()).toEqual(['Above', 'drawing', 'Below', 'object', 'drawing']);
      const [made, picture, drawing] = zones();
      expect(wholeIn(made!)).toEqual(['one', 'two']);
      expect(wholeIn(picture!)).toEqual(['cat']);
      expect(wholeIn(drawing!)).toEqual(['old']);
      expect([picture!.height, drawing!.height]).toEqual([240, 240]);
      act(() => undo());
      expect(tab).toBe(start);
      act(() => redo());
      expect([zones().length, tab.elements.length]).toEqual([3, 4]);
    });

    it('all fit inside the drawing when they stood far apart, none cut off', async () => {
      await open(tabOf([words('a', 'Above'), words('b', 'Below')]));
      caretIn('a', 5);
      const arrow = {
        id: 'line',
        type: 'arrow',
        from: { kind: 'pinned', elementId: 'one', anchor: 'e' },
        to: { kind: 'free', x: 9_000, y: 40 },
      };
      paste([shape('one', 0, 0), shape('two', 3_000, 8_000), arrow]);
      expect(writing()).toEqual(['Above', 'drawing', 'Below']);
      const box = boxOf(zones()[0]!);
      expect(wholeIn(zones()[0]!)).toEqual(['one', 'two']);
      const line = tab.elements.find((e) => e.type === 'arrow') as unknown as { to: { x: number } };
      expect(line.to.x).toBeLessThanOrEqual(box.x + box.width);
      expect(box.height).toBeLessThanOrEqual(pageAt.height);
    });

    it('go under a title or a heading, never through it, and leave one selected drawing before them', async () => {
      await open(
        tabOf([words('t', 'The Title', 'title'), words('h', 'Heading', 'h1'), words('b', 'Below')]),
      );
      caretIn('t', 3);
      paste(TWO);
      expect(writing()).toEqual(['The Title', 'drawing', 'Heading', 'Below']);
      caretIn('h', 0);
      paste(TWO);
      expect(writing()).toEqual(['The Title', 'drawing', 'Heading', 'drawing', 'Below']);
      const first = zones()[0]!.id;
      select(b.pickAt, posOf(first));
      paste(TWO);
      expect(zones()).toHaveLength(3);
      expect(zones()[0]!.id).toBe(first);
      for (const z of zones()) expect(wholeIn(z)).toEqual(['one', 'two']);
    });

    it('say why they can’t go in a table cell, or on a full page, and change nothing', async () => {
      const table: Block = {
        id: 'tb',
        type: 'table',
        cols: [{ id: 'c1' }, { id: 'c2' }],
        rows: [{ id: 'r1', cells: cells('A', 'B').map((c) => ({ runs: c.runs })) }],
      };
      const full = Array.from({ length: b.mostOnTab - 1 }, (_, i) => shape(`f${i}`, 90_000, 0));
      const start = tabOf([words('a', 'Above'), table, words('b', 'Below')], full);
      await open(start);
      let cell = -1;
      view().state.doc.descendants((n, pos) => {
        if (cell < 0 && n.type.name.startsWith('table_') && n.type.name !== 'table_row') cell = pos;
      });
      select(b.caretAt, cell + 1);
      paste(TWO);
      expect(said).toEqual(['A table can’t hold a drawing. Paste it above or below the table.']);
      caretIn('b', 2);
      paste(TWO);
      expect(said[1]).toBe(
        'There’s no room left here for a drawing. Delete something first, then paste again.',
      );
      expect(tab.elements).toBe(start.elements);
      expect(zones()).toEqual([]);
    });

    it('are an Editor’s to paste: a Participant is told so, a Viewer changes nothing', async () => {
      const start = tabOf([words('a', 'Above')]);
      await open(start, { canEdit: false });
      caretIn('a', 2);
      paste(TWO);
      expect(said).toEqual(['Only an editor can paste a drawing here.']);
      expect(tab).toBe(start);
      cleanup();
      await open(start, { canEdit: false, writes: false });
      paste(TWO);
      expect(tab).toBe(start);
      expect(said).toHaveLength(1);
    });

    it('paste from this window when there are too many for the clipboard, and say so from another', async () => {
      const many = Array.from({ length: b.mostCopied + 1 }, (_, i) =>
        shape(`m${i}`, 90_000 + (i % 50) * 130, Math.floor(i / 50) * 70),
      );
      await open(tabOf([words('a', 'Above')], many));
      act(() => copyAll());
      const text = writeText.mock.calls[0]![0];
      expect(text.length).toBeLessThan(1_000);
      caretIn('a', 5);
      pasteText(text);
      expect(writing()).toEqual(['Above', 'drawing', '']);
      expect(wholeIn(zones()[0]!)).toHaveLength(many.length);
      const before = tab;
      pasteText(text.replace(/"inAppCopy":"[^"]*"/, '"inAppCopy":"another"'));
      expect(tab).toBe(before);
      expect(toasts.at(-1)).toBe(
        'That copy was too big to leave its window. Paste it there, or copy less.',
      );
    });

    it('bring a single object in as one, hugging it', async () => {
      await open(tabOf([words('a', 'Above')]));
      caretIn('a', 5);
      paste([{ id: 'i', type: 'image', imageId: 'x', x: 0, y: 0, width: 200, height: 100 }]);
      expect(zones()).toMatchObject([{ zone: 'object', width: 200, height: 100 }]);
      expect(tab.elements).toMatchObject([{ width: 200, height: 100, ...at(zones()[0]!) }]);
    });
  });

  // A drawing beside the text, made smaller for it: 16 px to spare under its shape, where a new one has 24.
  const beside = (y: number): Block => ({
    id: 'dr',
    type: 'zone',
    zone: 'drawing',
    wrap: 'left',
    width: 300,
    height: 176,
    at: { page: 'p1', x: 0, y },
  });
  const held = (y: number) => shape('held', pageAt.x + 20, pageAt.y + y + 16, { height: 144 });
  const pasteOnCanvas = (elements: TestElement[]) => {
    act(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
    const e = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(e, 'clipboardData', {
      value: {
        getData: (k: string) => (k === 'text/plain' ? copied(elements) : ''),
        types: ['text/plain'],
        files: [],
        items: [],
      },
    });
    act(() => void document.body.dispatchEvent(e));
  };

  describe('shapes copied from a canvas, pasted with no caret in the writing', () => {
    const page = () =>
      tabOf(
        [
          words('t', 'The Title', 'title'),
          words('s', 'And its subtitle', 'subtitle'),
          beside(600),
          words('b', 'Below'),
        ],
        [held(600)],
      );

    it('go under the title wherever they come down, and one step undoes it', async () => {
      const start = page();
      await open(start);
      pasteOnCanvas([
        shape('one', pageAt.x, pageAt.y - 20),
        shape('two', pageAt.x + 200, pageAt.y),
      ]);
      expect(writing()).toEqual(['The Title', 'And its subtitle', 'drawing', 'drawing', 'Below']);
      expect(wholeIn(zones()[0]!)).toEqual(['one', 'two']);
      act(() => undo());
      expect(tab).toBe(start);
    });

    it('stay together over a drawing already there, which keeps its size, its shapes and no more', async () => {
      await open(page());
      // One comes down in the drawing, reaching past its foot, and one beside it.
      pasteOnCanvas([
        shape('one', pageAt.x + 100, pageAt.y + 690),
        shape('two', pageAt.x + 400, pageAt.y + 690),
      ]);
      const made = zones().find((z) => z.id !== 'dr')!;
      const old = zones().find((z) => z.id === 'dr')!;
      expect(zones()).toHaveLength(2);
      expect(wholeIn(made)).toEqual(['one', 'two']);
      expect(wholeIn(old)).toEqual(['held']);
      expect([old.width, old.height]).toEqual([300, 176]);
    });

    it('leave the drawing they push down with its own shapes, and take none of it', async () => {
      await open(page());
      // Nearest the top of the drawing, so the new one takes its place and it moves down.
      pasteOnCanvas([
        shape('one', pageAt.x + 20, pageAt.y + 560),
        shape('two', pageAt.x + 200, pageAt.y + 560),
      ]);
      expect(writing()).toEqual(['The Title', 'And its subtitle', 'drawing', 'drawing', 'Below']);
      const [made, old] = zones();
      expect(old!.at!.y).toBeGreaterThan(made!.at!.y);
      expect(wholeIn(made!)).toEqual(['one', 'two']);
      expect(wholeIn(old!)).toEqual(['held']);
      expect(old!.height).toBe(176);
    });

    it('join the drawing they were copied in, beside what they were copied from', async () => {
      await open(page());
      act(() => copyAll());
      pasteOnCanvas([held(600)]);
      expect(zones()).toHaveLength(1);
      expect(tab.elements).toHaveLength(2);
    });

    it('leave an empty title its place on a new page', async () => {
      await open(tabOf([words('t', '', 'title'), words('b', '')]));
      pasteOnCanvas([shape('one', pageAt.x, pageAt.y), shape('two', pageAt.x + 200, pageAt.y)]);
      expect(blocks()[0]).toMatchObject({ id: 't', style: 'title' });
      expect(zones()).toHaveLength(1);
    });
  });

  describe('a drawing cut with the words around it', () => {
    const start = () =>
      tabOf([words('a', 'Above it'), beside(300), words('b', 'Below us')], [held(300)]);
    const cut = () => {
      act(() => {
        const v = view();
        v.dispatch(
          v.state.tr.setSelection(b.spanAt(v.state.doc as never, posOf('a') + 6, posOf('b') + 6)),
        );
      });
      const e = new Event('cut', { bubbles: true, cancelable: true });
      Object.defineProperty(e, 'clipboardData', {
        value: { clearData: () => {}, setData: () => {}, getData: () => '', types: [], files: [] },
      });
      act(() => void view().dom.dispatchEvent(e));
    };
    const answer = () => act(() => answerArticleClaim(getLocalArticleHold()!.seq, true));
    const CUT = ['Above it'.slice(0, 5) + 'Below us'.slice(5)];

    it('comes back with them in one undo, and goes again in one redo', async () => {
      const was = start();
      await open(was);
      cut();
      expect([writing(), tab.elements]).toEqual([CUT, []]);
      act(() => undo());
      expect(tab).toBe(was);
      act(() => redo());
      expect([writing(), tab.elements]).toEqual([CUT, []]);
    });

    it('is one step in a shared page too, where the words wait for the room', async () => {
      const was = start();
      await open(was);
      setArticleHoldsLive(true);
      cut();
      // The paragraph is not ours to write yet: everything else of the cut is.
      expect(tab.elements).toEqual([]);
      expect(writing()).toEqual(['Above it']);
      answer();
      await vi.waitFor(() => expect(writing()).toEqual(CUT));
      act(() => undo());
      expect(tab).toBe(was);
      act(() => redo());
      expect([writing(), tab.elements]).toEqual([CUT, []]);
    });

    it('comes back in one undo pressed before the room has answered, and redoes whole', async () => {
      await open(start());
      setArticleHoldsLive(true);
      cut();
      const undoKey = new KeyboardEvent('keydown', {
        key: 'z',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => void view().dom.dispatchEvent(undoKey));
      expect(writing()).toEqual(['Above it', 'drawing', 'Below us']);
      expect(tab.elements).toHaveLength(1);
      answer();
      expect(writing()).toEqual(['Above it', 'drawing', 'Below us']);
      act(() => redo());
      expect([writing(), tab.elements]).toEqual([CUT, []]);
    });

    it('leaves the words to someone else who had them first, and one undo brings the rest back', async () => {
      const was = start();
      await open(was);
      setArticleHoldsLive(true);
      setArticleHoldsTab('t');
      syncArticleHolders([{ id: 'ann', name: 'Ann', color: '#ff0000' }]);
      cut();
      act(() => receiveArticleHold('ann', { tabId: 't', flow: 'f', blockId: 'a' }));
      answer();
      expect([writing(), tab.elements]).toEqual([['Above it'], []]);
      act(() => undo());
      expect(tab).toBe(was);
    });
  });

  const at = (z: Zone) => {
    const { x, y } = boxOf(z);
    return { x, y };
  };
}
