// Shapes copied from a canvas and pasted with no caret in the writing (each product's docs/specs/007-editor/
// article-pages.md "Drawings on the clipboard"). They go on the canvas, as any paste there does, and the article's
// intake then takes them into the writing. Where a canvas's shapes come down on the page says nothing about the drawing
// that happens to stand there, so they stay together as a drawing of their own, never part of one already there, and
// under the page's title. The canvas's paste says what it put down (`notePastedOnCanvas`); the intake takes the note.
import type { Element } from '@liveworkspace/document-model';
import type { ArticleFlow } from '@liveworkspace/article/article-flow';
import { drawnExtent } from '@liveworkspace/element-model/drawn-extent';

type Box = { x: number; y: number; width: number; height: number };
/** What a paste on the canvas put down. `fromHere`: copied from this very tab, so they come down beside what they were
 *  copied from, and a drawing they come down in is the one they belong to. */
export type PastedOnCanvas = { ids: ReadonlySet<string>; fromHere: boolean };

let last: PastedOnCanvas | null = null;

export function notePastedOnCanvas(pasted: PastedOnCanvas): void {
  last = pasted;
}

/** The last paste, when it put down any of `added`; forgotten either way. */
export function takePastedOnCanvas(added: readonly string[]): PastedOnCanvas | null {
  const pasted = last;
  last = null;
  return pasted && added.some((id) => pasted.ids.has(id)) ? pasted : null;
}

/** A copy made in this window: the tab it was made on, and what it took. */
export type CopiedHere = { tabId: string; ids: ReadonlySet<string> };

/** Whether `copied` came from this tab: what was copied still stands on it, or this window copied it there. */
export function copiedFromTab(
  copied: readonly Element[],
  tab: { id: string; elements: readonly Element[] },
  here: CopiedHere | null,
): boolean {
  const ids = new Set(copied.map((el) => el.id));
  if (tab.elements.some((el) => ids.has(el.id))) return true;
  return here?.tabId === tab.id && copied.every((el) => here.ids.has(el.id));
}

/**
 * The article a paste from elsewhere goes into, and everything of it that goes: the one whose page the middle of it is
 * on, or else the first one any of it is on. Null when the paste came from this tab, or reached no article page: each
 * of its elements is then taken in by where it stands.
 */
export function pastedTogether(
  pasted: PastedOnCanvas | null,
  elements: readonly Element[],
  pages: readonly { flow?: string; rect: Box }[],
  docs: Readonly<Record<string, ArticleFlow>>,
  zoneMemberIds: (elements: readonly Element[], box: Box) => ReadonlySet<string>,
): { flow: string; ids: string[] } | null {
  if (!pasted || pasted.fromHere) return null;
  // The marker of a comment belongs to words, never to a drawing.
  const els = elements.filter((el) => pasted.ids.has(el.id) && el.type !== 'article-note');
  const extent = drawnExtent(els, elements);
  if (!extent) return null;
  const [x, y] = [extent.x + extent.width / 2, extent.y + extent.height / 2];
  const under = pages.find(
    ({ rect: r }) => x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height,
  );
  const page =
    under ??
    pages.find((p) => {
      if (!p.flow || !docs[p.flow]) return false;
      const on = zoneMemberIds(elements, p.rect);
      return els.some((el) => on.has(el.id));
    });
  if (!page?.flow || !docs[page.flow]) return null;
  return { flow: page.flow, ids: els.map((el) => el.id) };
}

const TITLES: ReadonlySet<unknown> = new Set(['title', 'subtitle']);
const HEADINGS: ReadonlySet<unknown> = new Set(['h1', 'h2', 'h3']);

/** Where the title an article opens with ends, as a position in its writing: after its title and subtitle, or after
 *  the heading it starts with when it has neither. 0 for writing that opens with anything else. */
export function titleEnd(doc: {
  forEach: (
    f: (node: { nodeSize: number; attrs: Record<string, unknown> }, pos: number) => void,
  ) => void;
}): number {
  let end = 0;
  let open = true;
  doc.forEach((node, pos) => {
    const { style } = node.attrs;
    open &&= TITLES.has(style) || (pos === 0 && HEADINGS.has(style));
    if (open) end = pos + node.nodeSize;
    if (HEADINGS.has(style)) open = false;
  });
  return end;
}
