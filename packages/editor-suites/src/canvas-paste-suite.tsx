import { act, cleanup, render } from '@testing-library/react';
import { createElement, useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TestElement, TestTab } from './bindings';

// Shapes copied from a canvas and pasted into an article's writing (each product's docs/specs/007-editor/article-pages.md
// "Drawings on the clipboard"), through the editor as it is mounted: the writing's view, the canvas's own paste
// listener, the tab's edits and their undo. Run by livedocuments and liveknowledge over their own modules.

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
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
  });
  afterEach(() => {
    cleanup();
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

  const at = (z: Zone) => {
    const { x, y } = boxOf(z);
    return { x, y };
  };
}
