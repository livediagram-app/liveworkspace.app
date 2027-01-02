// A section drawn again round words being typed (docs/specs/004-interface-design/site-editor.md "Typing goes on while
// others change the page"). An element taken out of the page loses the cursor and ends an input method's word, even
// when it is put straight back, so the words' element and every element holding it stay where they are: they take the
// new drawing's attributes, and everything beside them is swapped for the new drawing's. Only when the words' own tag
// or the layout holding them changed do the typed words move; the caller then puts the cursor back. DOM only.
import {
  ANIM_IN_CLASS,
  ANIM_READY_CLASS,
  ANIM_SEEN_CLASS,
  STILL_CLASS,
} from '@livesites/design/site';
import type { DrawnSection } from '../canvas-motion';

/** What the canvas itself puts on an element, which no drawing knows of. */
const OWN_CLASSES = [ANIM_IN_CLASS, ANIM_SEEN_CLASS, ANIM_READY_CLASS, STILL_CLASS];
const ANIMATED = '[data-anim],.ls-reveal';

export type Redrawn = {
  /** The section's element now, and what canvas-motion is told of it. */
  drawn: DrawnSection;
  /** The element the typed words are in now: the same one unless its tag changed. */
  words: HTMLElement;
  /** The words as the new drawing has them, as child nodes: what Escape puts back. */
  latest: Element;
  /** Whether the words' element left the page for a moment, so the cursor must be put back. */
  moved: boolean;
};

/** Gives `el` the attributes of `next`, keeping that it is being typed into and the canvas's own classes. */
export function copyAttributes(el: Element, next: Element): void {
  const own = OWN_CLASSES.filter((c) => el.classList.contains(c));
  for (const { name } of [...el.attributes])
    if (name !== 'contenteditable' && !next.hasAttribute(name)) el.removeAttribute(name);
  for (const { name, value } of next.attributes)
    if (name !== 'class' && el.getAttribute(name) !== value) el.setAttribute(name, value);
  const cls = [next.getAttribute('class') ?? '', ...own].filter(Boolean).join(' ');
  if ((el.getAttribute('class') ?? '') !== cls) el.setAttribute('class', cls);
}

/** The elements from `root` down to `el`, both included. */
function chain(root: Element, el: Element): Element[] {
  const out: Element[] = [];
  for (let at: Element | null = el; at; at = at.parentElement) {
    out.unshift(at);
    if (at === root) break;
  }
  return out;
}

const sameTag = (a: Element, b: Element) => a.localName === b.localName;

/** Swaps everything beside `keep` in `parent` for what is beside `at` in `from`. */
function swapBeside(
  parent: Element,
  keep: Element,
  from: Element,
  at: Element,
  gone: Element,
  parts: Element[],
): void {
  while (keep.previousSibling) gone.appendChild(keep.previousSibling);
  while (keep.nextSibling) gone.appendChild(keep.nextSibling);
  const put = (node: ChildNode, before: ChildNode | null) => {
    parent.insertBefore(node, before);
    if (node instanceof Element) parts.push(node);
  };
  while (from.firstChild && from.firstChild !== at) put(from.firstChild, keep);
  while (at.nextSibling) put(at.nextSibling, null);
}

/** The parts of a section that hold no other part: where words are. */
const leaves = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>('[data-node]')].filter(
    (el) => !el.querySelector('[data-node]'),
  );

/** Where `words` are in `next`. By their id; or, since Swap Layout builds its parts anew with new ids, the part that says
 *  the same. Where several do, the one in the same turn, and only while there are as many: one fewer was deleted. */
function findWords(
  was: Element,
  next: Element,
  words: HTMLElement,
  saysTheSame: (el: Element) => boolean,
): HTMLElement | null {
  const id = words.getAttribute('data-node') ?? '';
  const same = next.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`);
  if (same) return same;
  const before = leaves(was).filter((el) => el === words || saysTheSame(el));
  const now = leaves(next).filter(saysTheSame);
  return before.length === now.length ? (now[before.indexOf(words)] ?? null) : null;
}

/** Draws `next` in place of `was` round `words`; null, touching nothing, when `next` does not hold them. `saysTheSame`:
 *  whether a part says what the words said before they were typed into. */
export function redrawAround(
  was: Element,
  next: Element,
  words: HTMLElement,
  saysTheSame: (el: Element) => boolean,
): Redrawn | null {
  const target = findWords(was, next, words, saysTheSame);
  if (!target) return null;
  const [old, now] = [chain(was, words), chain(next, target)];
  const holders = old.length - 1;
  const sameLayout =
    old.length === now.length && old.every((el, i) => i === holders || sameTag(el, now[i]!));
  const sameWords = sameTag(words, target);

  let drawn: DrawnSection;
  if (sameLayout) {
    const gone = words.ownerDocument.createElement('div');
    const parts: Element[] = [];
    for (let i = 0; i < holders; i++) {
      const el = old[i]!;
      copyAttributes(el, now[i]!);
      shownAsIs(el);
      swapBeside(el, old[i + 1]!, now[i]!, now[i + 1]!, gone, parts);
    }
    drawn = { el: was, was: gone, parts };
  } else {
    was.replaceWith(next);
    drawn = { el: next, was };
  }

  if (sameWords) {
    copyAttributes(words, target);
    shownAsIs(words);
    if (!sameLayout) target.replaceWith(words);
    return { drawn, words, latest: target, moved: !sameLayout };
  }
  const latest = target.cloneNode(true) as Element;
  target.replaceChildren(...words.childNodes);
  shownAsIs(target);
  if (sameLayout) words.replaceWith(target);
  return { drawn, words: target, latest, moved: true };
}

/** What holds words being typed is in view: an entrance it has just been given never hides it. */
function shownAsIs(el: Element): void {
  if (
    el.matches(ANIMATED) &&
    !el.classList.contains(ANIM_IN_CLASS) &&
    !el.classList.contains(ANIM_SEEN_CLASS)
  )
    el.classList.add(ANIM_SEEN_CLASS);
}

/** Puts `els` in order as all of `root`'s children, never moving `keep`, which is one of them and already there. */
export function placeAround(root: Element, els: readonly Element[], keep: Element): void {
  const at = els.indexOf(keep);
  let ref: Element = keep;
  for (let i = at - 1; i >= 0; i--) {
    const el = els[i]!;
    if (ref.previousElementSibling !== el) root.insertBefore(el, ref);
    ref = el;
  }
  while (ref.previousElementSibling) ref.previousElementSibling.remove();
  ref = keep;
  for (let i = at + 1; i < els.length; i++) {
    const el = els[i]!;
    if (ref.nextElementSibling !== el) ref.after(el);
    ref = el;
  }
  while (ref.nextElementSibling) ref.nextElementSibling.remove();
}
