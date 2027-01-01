// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, render } from '@testing-library/react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { NodeSelection, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  articlesOf,
  createShape,
  isBoxed,
  layOutPages,
  MAX_ELEMENTS_PER_TAB,
  pagesOf,
  type ArticleBlock,
  type ArticleZoneBlock,
  type Element,
  type Tab,
} from '@livedocuments/document';
import { setArticleCapsToast } from '@liveworkspace/document-editor/lib/article/article-caps-notice';
import { useArticles } from '@/hooks/editor/useArticles';
import ArticleEditor from './ArticleEditor';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// A drawing cut, copied and pasted with the writing (docs/specs/007-editor/article-pages.md "Drawings on the
// clipboard"), through the editor as it is mounted: the writing's view, the tab's edits and their undo.

const words = (id: string, text: string) =>
  ({ id, type: 'paragraph', runs: text ? [{ text }] : [] }) as ArticleBlock;
const zoneBlock: ArticleZoneBlock = {
  id: 'z',
  type: 'zone',
  zone: 'drawing',
  width: 400,
  height: 240,
  at: { page: 'p1', x: 100, y: 200 },
};

/** A page of writing with a drawing of two joined boxes in it, one linked to the other, at the page's own place. */
function pageTab(
  blocks: ArticleBlock[] = [words('a', 'Above'), zoneBlock, words('b', 'Below')],
): Tab {
  const base = {
    id: 't',
    name: 'Tab',
    pages: [{ id: 'p1', orientation: 'portrait', kind: 'article', flow: 'f' }],
  } as unknown as Tab;
  const { x, y } = layOutPages(pagesOf(base))[0]!.rect;
  const box = (id: string, dx: number, more: object = {}) =>
    ({
      ...createShape('square', x + 100 + dx, y + 230),
      id,
      width: 60,
      height: 40,
      label: id,
      ...more,
    }) as Element;
  return {
    ...base,
    elements: [
      box('one', 20, { link: { kind: 'element', tabId: 't', elementId: 'two' } }),
      box('two', 200, { commentThread: { comments: [] } }),
      {
        id: 'line',
        type: 'arrow',
        from: { kind: 'pinned', elementId: 'one', anchor: 'e' },
        to: { kind: 'pinned', elementId: 'two', anchor: 'w' },
      },
    ],
    articles: { f: { blocks } },
  };
}

let tab: Tab;
let history: { undo: () => void; redo: () => void };
let edit: (map: (t: Tab) => Tab) => void;
let said: string[];

function Harness({ start, canEdit }: { start: Tab; canEdit: boolean }) {
  const [state, setState] = useState({ past: [] as Tab[], now: start, future: [] as Tab[] });
  const seq = useRef(0);
  const commitTabs = useCallback((map: (ts: Tab[]) => Tab[]) => {
    seq.current += 1;
    setState((s) => ({ past: [...s.past, s.now], now: map([s.now])[0]!, future: [] }));
  }, []);
  const tickTabs = useCallback((map: (ts: Tab[]) => Tab[]) => {
    setState((s) => {
      const now = map([s.now])[0]!;
      return now === s.now ? s : { ...s, now };
    });
  }, []);
  const undo = () =>
    setState((s) =>
      s.past.length
        ? { past: s.past.slice(0, -1), now: s.past.at(-1)!, future: [s.now, ...s.future] }
        : s,
    );
  const redo = () =>
    setState((s) =>
      s.future.length
        ? { past: [...s.past, s.now], now: s.future[0]!, future: s.future.slice(1) }
        : s,
    );
  const pages = layOutPages(pagesOf(state.now));
  const articles = useArticles({
    activeTab: state.now,
    on: true,
    pages,
    localEditSeq: seq,
    placeAt: () => {},
    canEdit,
    canWrite: true,
    commitTabs,
    tickTabs,
    undo,
    redo,
    clearSelection: () => {},
    openNote: () => {},
    reveal: () => {},
  });
  useLayoutEffect(() => {
    tab = state.now;
    history = { undo, redo };
    edit = (map) => tickTabs((ts) => ts.map(map));
  });
  if (!articles) return null;
  return (
    <ArticleEditor
      flow="f"
      pages={pages}
      doc={articles.flows.f!}
      editable={articles.editable}
      reshape={articles.reshape}
      interactive
      zoom={1}
      ink={{ tone: '#ffffff', dark: false }}
      themeAccent="#000000"
      margin={72}
      onCommit={articles.onCommit}
      onLayout={articles.onLayout}
      onUndo={articles.undo}
      onRedo={articles.redo}
      onLinkRequest={() => {}}
      onInsert={articles.insertObject}
      zonePaste={articles.zonePaste}
      onWritingPress={() => {}}
      focusRequest={null}
    />
  );
}

const theView = () => Reflect.get(window, '__articleView') as EditorView;

async function open(start = pageTab(), canEdit = true) {
  render(<Harness start={start} canEdit={canEdit} />);
  await vi.waitFor(() => expect(theView()).toBeTruthy());
}

const blocks = () => articlesOf(tab).f!.blocks;
const zones = () => blocks().filter((b): b is ArticleZoneBlock => b.type === 'zone');
const boxes = () => tab.elements.filter(isBoxed);
/** The elements standing in a zone, by the page's own reading. */
const inZone = (z: ArticleZoneBlock) => {
  const page = layOutPages(pagesOf(tab)).find((p) => p.id === z.at!.page)!.rect;
  const [x, y] = [page.x + z.at!.x, page.y + z.at!.y];
  return boxes().filter(
    (e) =>
      e.x + e.width / 2 >= x &&
      e.x + e.width / 2 <= x + z.width &&
      e.y + e.height / 2 >= y &&
      e.y + e.height / 2 <= y + z.height,
  );
};

type Clip = Record<string, string>;
function clipboardEvent(type: 'copy' | 'cut' | 'paste', clip: Clip) {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'clipboardData', {
    value: {
      clearData: () => Object.keys(clip).forEach((k) => delete clip[k]),
      setData: (k: string, v: string) => (clip[k] = v),
      getData: (k: string) => clip[k] ?? '',
      types: Object.keys(clip),
      files: [],
      items: [],
    },
  });
  return e;
}
const send = (type: 'copy' | 'cut' | 'paste', clip: Clip = {}) => {
  act(() => void theView().dom.dispatchEvent(clipboardEvent(type, clip)));
  return clip;
};
const posOf = (id: string) => {
  let at = -1;
  theView().state.doc.forEach((n, pos) => {
    if (n.attrs.id === id) at = pos;
  });
  return at;
};
const pick = (id: string) =>
  act(() => {
    const v = theView();
    v.dispatch(v.state.tr.setSelection(NodeSelection.create(v.state.doc, posOf(id))));
  });
const caretIn = (id: string, offset = 0) =>
  act(() => {
    const v = theView();
    v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, posOf(id) + 1 + offset)));
  });

// jsdom lays nothing out: each block of the writing stands 300 px under the one before it.
beforeEach(() => {
  said = [];
  setArticleCapsToast((m) => said.push(m));
  const rect = (el: globalThis.Element) => {
    const i = el.parentElement?.classList.contains('article-flow')
      ? [...el.parentElement.children].indexOf(el)
      : 0;
    return new DOMRect(0, i * 300, 400, 240);
  };
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    return rect(this);
  });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400);
});
afterEach(() => {
  cleanup();
  setArticleCapsToast(null);
  vi.restoreAllMocks();
});

describe('a drawing on the clipboard with the writing', () => {
  it('comes back whole when cut and pasted on its page, and undoes and redoes a step at a time', async () => {
    await open();
    pick('z');
    const clip = send('cut');
    expect(zones()).toEqual([]);
    expect(tab.elements).toEqual([]);
    caretIn('b', 5);
    send('paste', clip);
    expect(blocks().map((b) => b.type)).toEqual(['paragraph', 'paragraph', 'zone', 'paragraph']);
    const [zone] = zones();
    expect(zone).toMatchObject({ zone: 'drawing', width: 400, height: 240 });
    expect(inZone(zone!).map((e) => 'label' in e && e.label)).toEqual(['one', 'two']);
    const [one, two] = boxes();
    // Under new ids, with everything in the drawing that names another following it.
    expect([one!.id, two!.id]).not.toEqual(['one', 'two']);
    expect(two!.x - one!.x).toBe(180);
    expect(tab.elements.find((e) => e.type === 'arrow')).toMatchObject({
      from: { elementId: one!.id },
      to: { elementId: two!.id },
    });
    expect(one).toMatchObject({ link: { elementId: two!.id } });
    expect(two!.commentThread).toBeUndefined();
    expect(said).toEqual([]);

    act(() => history.undo());
    expect([zones().length, tab.elements.length]).toEqual([0, 0]);
    act(() => history.undo());
    expect([zones()[0]!.id, tab.elements.map((e) => e.id)]).toEqual(['z', ['one', 'two', 'line']]);
    act(() => history.redo());
    act(() => history.redo());
    expect([zones().length, tab.elements.length]).toEqual([1, 3]);
  });

  it('makes a second one of its own when copied, and a third when pasted again', async () => {
    await open();
    pick('z');
    const clip = send('copy');
    // At once, the drawing still picked: beside it, never in its place.
    send('paste', clip);
    send('paste', clip);
    expect(zones()).toHaveLength(3);
    for (const z of zones()) expect(inZone(z)).toHaveLength(2);
    expect(new Set(tab.elements.map((e) => e.id)).size).toBe(9);
    const mine = new Set(inZone(zones()[1]!).map((e) => e.id));
    act(() =>
      edit((t) => ({
        ...t,
        elements: t.elements.map((e) => (mine.has(e.id) ? { ...e, label: 'new' } : e)),
      })),
    );
    expect(inZone(zones()[0]!).map((e) => 'label' in e && e.label)).toEqual(['one', 'two']);
  });

  it('comes with the words around it, and goes in another page on its own', async () => {
    await open();
    act(() => {
      const v = theView();
      v.dispatch(
        v.state.tr.setSelection(TextSelection.create(v.state.doc, 1, v.state.doc.content.size - 1)),
      );
    });
    const clip = send('copy');
    cleanup();
    const other = { ...pageTab([words('c', '')]), id: 'other', elements: [] } as Tab;
    await open(other);
    caretIn('c');
    send('paste', clip);
    expect(blocks().map((b) => b.type)).toEqual(['paragraph', 'zone', 'paragraph']);
    expect(inZone(zones()[0]!)).toHaveLength(2);
    expect(boxes()[0]).toMatchObject({ link: { tabId: 'other', elementId: boxes()[1]!.id } });
  });

  it('takes the place of picked writing, a drawing in it going with what was in it', async () => {
    await open();
    pick('z');
    const clip = send('copy');
    act(() => {
      const v = theView();
      v.dispatch(
        v.state.tr.setSelection(TextSelection.create(v.state.doc, 1, v.state.doc.content.size - 1)),
      );
    });
    send('paste', clip);
    expect(zones()).toHaveLength(1);
    expect(inZone(zones()[0]!)).toHaveLength(2);
    expect(boxes()).toHaveLength(2);
  });

  it('says why it can’t go in, and leaves the writing as it was', async () => {
    await open();
    pick('z');
    const clip = send('copy');
    const html = clip['text/html']!;
    caretIn('b', 2);
    const refused = (markup: string) => {
      said = [];
      const before = blocks();
      send('paste', { 'text/html': markup, 'text/plain': '' });
      expect(blocks()).toBe(before);
      return said;
    };
    expect(
      refused(html.replace('livedocuments&quot;,&quot;copy', 'liveknowledge&quot;,&quot;copy')),
    ).toEqual(['You can’t paste a drawing from another app here.']);
    expect(refused('<div class="article-zone" data-zone="drawing"></div>')).toEqual([
      'We couldn’t read the drawing you pasted. Copy it again, then paste.',
    ]);
    act(() =>
      edit((t) => ({
        ...t,
        elements: [
          ...t.elements,
          ...Array.from({ length: MAX_ELEMENTS_PER_TAB - 4 }, (_, i) => ({
            ...t.elements[0]!,
            id: `f${i}`,
            x: 9_000,
          })),
        ] as Element[],
      })),
    );
    expect(refused(html)).toEqual([
      'There’s no room left here for a drawing. Delete something first, then paste again.',
    ]);
  });

  it('is an Editor’s to paste', async () => {
    await open();
    pick('z');
    const clip = send('copy');
    cleanup();
    await open(pageTab(), false);
    caretIn('b', 2);
    send('paste', clip);
    expect(zones()).toHaveLength(1);
    expect(said).toEqual(['Only an editor can paste a drawing here.']);
  });
});

// article-pages.md "Wrap": what the writing draws for a zone in line after a wrapped one, and that the stylesheet says it.
describe('a drawing in line after a wrapped one', () => {
  it('starts under it when it is too wide to stand beside it, and not when it fits', async () => {
    const zone = (id: string, more: Partial<ArticleZoneBlock>) => ({ ...zoneBlock, id, ...more });
    await open(
      pageTab([
        zone('wrapped', { wrap: 'left', width: 250 }),
        zone('wide', { width: 560 }),
        zone('fits', { width: 200, align: 'right' }),
        words('b', 'Below'),
      ]),
    );
    const classes = (id: string) =>
      theView().dom.querySelector(`[data-block-id="${id}"]`)!.className;
    expect(classes('wide')).toContain('article-zone-clear-left');
    expect(classes('fits')).not.toContain('article-zone-clear');
    expect(classes('wrapped')).not.toContain('article-zone-clear');
    const css = readFileSync(join(process.cwd(), 'app/article-pages.css'), 'utf8');
    for (const side of ['left', 'right', 'both'])
      expect(css).toContain(`.article-flow .article-zone-clear-${side} {\n  clear: ${side};\n}`);
  });
});
