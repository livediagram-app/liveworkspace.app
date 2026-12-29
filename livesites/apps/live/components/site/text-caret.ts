// Where typing starts when a double press opens a node's words (docs/specs/004-interface-design/site-editor.md "The
// frame"): the word under the pointer is selected, as a double press does in any text field, so fixing one word
// never starts with the whole paragraph selected. Enter (no pointer) still selects all of it.

/** A word's letters: any letter or digit, and an apostrophe or hyphen inside one ("don't", "check-ups"). */
const LETTER = /[\p{L}\p{N}_]/u;
const JOINER = /['\u2019-]/;

/** The word round `offset` in `text`, as [start, end); an empty range at `offset` when it is between words. */
export function wordAt(text: string, offset: number): [number, number] {
  const at = Math.max(0, Math.min(text.length, offset));
  const inWord = (i: number) =>
    i >= 0 &&
    i < text.length &&
    (LETTER.test(text[i]!) ||
      (JOINER.test(text[i]!) && LETTER.test(text[i - 1] ?? '') && LETTER.test(text[i + 1] ?? '')));
  // The pointer at a word's end (just after its last letter) still means that word.
  const seed = inWord(at) ? at : inWord(at - 1) ? at - 1 : -1;
  if (seed < 0) return [at, at];
  let start = seed;
  let end = seed + 1;
  while (inWord(start - 1)) start--;
  while (inWord(end)) end++;
  return [start, end];
}

type CaretDoc = Document & {
  caretPositionFromPoint?: (
    x: number,
    y: number,
    options?: { shadowRoots?: ShadowRoot[] },
  ) => { offsetNode: Node; offset: number } | null;
};

/** The text position under a screen point inside a frame's shadow root, or null where the browser cannot say. */
export function caretAt(
  root: ShadowRoot,
  x: number,
  y: number,
): { node: Node; offset: number } | null {
  const pos = (document as CaretDoc).caretPositionFromPoint?.(x, y, { shadowRoots: [root] });
  return pos ? { node: pos.offsetNode, offset: pos.offset } : null;
}

/** The range typing starts on: the word under `point` in `el`, or all of `el`'s words when there is no point or it is
 *  not over them. */
export function typingRange(
  el: HTMLElement,
  root: ShadowRoot,
  point: { x: number; y: number } | null,
): Range {
  const range = document.createRange();
  const caret = point ? caretAt(root, point.x, point.y) : null;
  if (caret && caret.node.nodeType === Node.TEXT_NODE && el.contains(caret.node)) {
    const [start, end] = wordAt(caret.node.textContent ?? '', caret.offset);
    range.setStart(caret.node, start);
    range.setEnd(caret.node, end);
  } else {
    range.selectNodeContents(el);
  }
  return range;
}

/** Selects where typing starts (typingRange). */
export function selectForTyping(
  el: HTMLElement,
  root: ShadowRoot,
  point: { x: number; y: number } | null,
): void {
  const sel = window.getSelection();
  if (!sel) return;
  sel.removeAllRanges();
  sel.addRange(typingRange(el, root, point));
}
