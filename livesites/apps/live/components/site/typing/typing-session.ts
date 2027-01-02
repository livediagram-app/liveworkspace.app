// Words typed in place on the canvas (docs/specs/004-interface-design/site-editor.md "The canvas"): one element made
// editable until it loses focus, with its keys, and what happens to it while others change the page ("Typing goes on
// while others change the page"). The frame asks the session to take each new drawing of the section the words are in;
// nothing here runs on a keypress but the Escape and Enter check.
import { isComposingKey } from '@liveworkspace/ui';
import { selectForTyping } from '../text-caret';
import { keepsLines, readWords, tidyWords } from '../typed-words';
import { redrawAround } from './redraw-around';
import type { DrawnSection } from '../canvas-motion';

export type TypingEnd = {
  /** The words to save, or null when nothing was typed that the page does not already say. */
  text: string | null;
  /** Someone else changed the same words meanwhile, and `text` goes over theirs. */
  overTheirs: boolean;
};

export type TypingSession = {
  readonly section: string;
  /** The node the words are, which another layout of the section gives a new id. */
  readonly node: string;
  /** An input method is halfway through a word: the section must not be touched. */
  readonly composing: boolean;
  /** Draws `next` in place of `was` round the words; null, touching nothing, when it does not hold them. */
  redraw(was: Element, next: Element): DrawnSection | null;
  /** Whether the words are still drawn at the size shown. */
  shown(): boolean;
  /** Ends typing and keeps the words. */
  finish(): void;
  /** Ends typing because the words went. */
  gone(): void;
};

type Options = {
  el: HTMLElement;
  shadow: ShadowRoot;
  section: string;
  /** Where a double press that opened the words was, or null. */
  press: { x: number; y: number } | null;
  /** Fetches the pictures among words put back. */
  fill: (el: HTMLElement) => void;
  onFinish: (end: TypingEnd) => void;
  onGone: (end: TypingEnd) => void;
  /** An input method's word is done, or typing ended: what was held back can be drawn. */
  onSettled: () => void;
};

type Place = { anchor: Node; from: number; focus: Node; to: number };

/** The selection inside `shadow`, which each browser tells in its own way. */
function readSelection(shadow: ShadowRoot): Place | null {
  const own = (shadow as unknown as { getSelection?: () => Selection | null }).getSelection?.();
  const sel = own ?? window.getSelection();
  if (!sel) return null;
  if (sel.anchorNode && sel.focusNode && shadow.contains(sel.anchorNode))
    return {
      anchor: sel.anchorNode,
      from: sel.anchorOffset,
      focus: sel.focusNode,
      to: sel.focusOffset,
    };
  // Safari keeps the shadow root's nodes to itself unless it is named.
  const ranged = sel as Selection & {
    getComposedRanges?: (o: { shadowRoots: ShadowRoot[] }) => StaticRange[];
    direction?: string;
  };
  const r = ranged.getComposedRanges?.({ shadowRoots: [shadow] })[0];
  if (!r || !shadow.contains(r.startContainer)) return null;
  const [start, end] = [
    { node: r.startContainer, at: r.startOffset },
    { node: r.endContainer, at: r.endOffset },
  ];
  const [a, f] = ranged.direction === 'backward' ? [end, start] : [start, end];
  return { anchor: a.node, from: a.at, focus: f.node, to: f.at };
}

export function startTyping(o: Options): TypingSession {
  let words = o.el;
  // The site's own words as they are drawn, before the browser changes anything: what typing is compared with, and
  // the nodes Escape puts back (a link's logo and a Rise heading's moving words with them).
  const lines = keepsLines(words);
  const start = readWords(words, lines);
  let latest = start;
  let drawn: Element = words.cloneNode(true) as Element;
  let redrawn = false;
  let done = false;
  let moving = false;
  let composing = false;

  const putBack = () => {
    if (!redrawn && readWords(words, lines) === latest) return;
    words.replaceChildren(...drawn.cloneNode(true).childNodes);
    o.fill(words);
  };
  const end = (tell: (end: TypingEnd) => void) => {
    if (done) return;
    done = true;
    composing = false;
    unlisten();
    o.shadow.host.removeEventListener('selectstart', onSelectStart);
    words.contentEditable = 'false';
    words.removeAttribute('contenteditable');
    const text = tidyWords(readWords(words, lines));
    const theirs = tidyWords(latest);
    const mine = text !== tidyWords(start) && text !== theirs;
    // Spaces or line breaks typed at the end are not kept, so they don't stay on the page either.
    if (!mine) putBack();
    tell({ text: mine ? text : null, overTheirs: mine && theirs !== tidyWords(start) });
    o.onSettled();
  };
  const finish = () => end(o.onFinish);

  const onBlur = () => {
    if (!moving) finish();
  };
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (isComposingKey(e)) return;
    if (e.key === 'Escape') {
      putBack();
      finish();
    } else if (e.key === 'Enter' && !e.shiftKey && words.tagName !== 'P') {
      e.preventDefault();
      finish();
    }
  };
  const onComposing = () => {
    composing = true;
  };
  const onComposed = () => {
    composing = false;
    o.onSettled();
  };
  const listen = () => {
    words.addEventListener('blur', onBlur);
    words.addEventListener('keydown', onKey);
    words.addEventListener('compositionstart', onComposing);
    words.addEventListener('compositionend', onComposed);
  };
  const unlisten = () => {
    words.removeEventListener('blur', onBlur);
    words.removeEventListener('keydown', onKey);
    words.removeEventListener('compositionstart', onComposing);
    words.removeEventListener('compositionend', onComposed);
  };
  // The canvas cancels a selection that starts anywhere but in text being typed (useNoCanvasTextSelection), and from
  // outside the shadow root it can't see that this one does. Heard on the root's host: Mod+A's starts there.
  const onSelectStart = (e: Event) => e.stopPropagation();

  words.contentEditable = 'plaintext-only';
  words.focus();
  // A double press just now starts on the word under it; Enter (no press) on all the words.
  selectForTyping(words, o.shadow, o.press);
  o.shadow.host.addEventListener('selectstart', onSelectStart);
  listen();

  return {
    section: o.section,
    get node() {
      return words.getAttribute('data-node') ?? '';
    },
    get composing() {
      return composing;
    },
    redraw(was, next) {
      const at = readSelection(o.shadow);
      moving = true;
      try {
        const r = redrawAround(
          was,
          next,
          words,
          (el) => latest !== '' && readWords(el, lines) === latest,
        );
        if (!r) return null;
        if (r.words !== words) {
          unlisten();
          const old = words;
          words = r.words;
          words.contentEditable = 'plaintext-only';
          listen();
          if (at?.anchor === old) at.anchor = words;
          if (at?.focus === old) at.focus = words;
        }
        drawn = r.latest;
        latest = readWords(drawn, lines);
        redrawn = true;
        if (r.moved) {
          words.focus({ preventScroll: true });
          if (at) window.getSelection()?.setBaseAndExtent(at.anchor, at.from, at.focus, at.to);
        }
        return r.drawn;
      } finally {
        moving = false;
      }
    },
    shown: () => words.checkVisibility?.() ?? true,
    finish,
    gone: () => end(o.onGone),
  };
}
