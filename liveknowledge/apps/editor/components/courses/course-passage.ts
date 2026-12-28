// A question's passage found on the rendered page and marked there (courses.md "Taking a course"): the page's text
// nodes joined, spaces and quotes made even, the passage looked for in them, then mapped back to a DOM Range. The
// mark is a CSS Custom Highlight (app/course-passage.css); a browser without the API marks nothing, and Show Me
// still scrolls to the words.

import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';

type HighlightRegistry = {
  set: (name: string, h: unknown) => void;
  delete: (name: string) => void;
};
type HighlightCtor = new (...ranges: Range[]) => unknown;

const NAMES = { right: 'course-passage-right', wrong: 'course-passage-wrong' } as const;
export type PassageTone = keyof typeof NAMES;

const even = (c: string) =>
  /\s/.test(c)
    ? ' '
    : c === '’' || c === '‘'
      ? "'"
      : c === '“' || c === '”'
        ? '"'
        : c.toLowerCase();

/** The passage's words within `root`, or null when the page no longer says them. */
export function findPassage(root: HTMLElement, passage: string): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  const at: { node: Text; offset: number }[] = [];
  let text = '';
  // Whether `text` ends at a space, kept as it grows: asked of `text` itself, each word would read the page so far again.
  let spaced = false;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n as Text;
    nodes.push(t);
    for (let i = 0; i < t.data.length; i++) {
      const c = even(t.data[i]!);
      // Runs of space count once, so a line break in the page still matches a space in the passage.
      if (c === ' ' && spaced) continue;
      text += c;
      spaced = c === ' ';
      at.push({ node: t, offset: i });
    }
    // Blocks meet without a space in the DOM; give them one.
    if (!spaced) {
      text += ' ';
      spaced = true;
      at.push({ node: t, offset: t.data.length });
    }
  }
  const needle = [...passage.trim()].map(even).join('').replace(/ +/g, ' ');
  if (!needle) return null;
  const start = text.indexOf(needle);
  if (start < 0) return null;
  const from = at[start]!;
  const to = at[start + needle.length - 1]!;
  const range = document.createRange();
  range.setStart(from.node, from.offset);
  range.setEnd(to.node, Math.min(to.offset + 1, to.node.data.length));
  return range;
}

/** Marks the passage, or clears every mark. */
export function markPassage(range: Range | null, tone: PassageTone = 'right'): void {
  const registry = (globalThis.CSS as unknown as { highlights?: HighlightRegistry } | undefined)
    ?.highlights;
  const Highlight = (globalThis as unknown as { Highlight?: HighlightCtor }).Highlight;
  if (!registry || !Highlight) return;
  registry.delete(NAMES.right);
  registry.delete(NAMES.wrong);
  if (range) registry.set(NAMES[tone], new Highlight(range));
}

/** Brings the passage into the middle of its scrolling pane. */
export function showPassage(range: Range): void {
  const el = range.startContainer.parentElement;
  if (!el) return;
  const still = prefersReducedMotion();
  el.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
}
