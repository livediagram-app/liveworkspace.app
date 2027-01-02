// Entrances and hovers on the editor's canvas (docs/specs/030-site/animation.md "The editor and Preview"): each frame
// plays its nodes' entrances as they come into the canvas's view, as the published page's script does, with one
// IntersectionObserver against what the window shows (the canvas is zoomed and panned, not scrolled, and the observer
// sees through both). What a frame shows when first drawn is shown as it is, a redraw keeps each node's state, and a
// node new to the frame is shown as it is: nothing waits hidden where it can be seen.
import {
  ANIM_IN_CLASS,
  ANIM_READY_CLASS,
  ANIM_ROOT_MARGIN,
  ANIM_SEEN_CLASS,
} from '@livesites/design/site';

/** Said on a frame's host, bubbling, when an entrance or a hover has finished moving a node: what is measured off the
 *  frame (the section's toolbar, an item's controls) measures again, at the node's resting place. */
export const FRAME_MOVED = 'livesites:frame-moved';

// A node's own entrance, and the theme's reveal: a published page drives that from its scroll, which the canvas has
// not (animation.md "The editor and Preview").
const ANIMATED = '[data-anim],.ls-reveal';
const REPEAT = 'data-anim-repeat';
/** The properties a hover moves a node by (its shadow and colours move nothing). */
const HOVER_MOVES = new Set(['translate', 'scale', 'transform']);

/** One drawn section: its element now, and the element it replaced (itself when kept, null when new to the frame).
 *  `parts`: the element stayed and only these in it are new, `was` holding what they replaced (typing/redraw-around.ts). */
export type DrawnSection = { el: Element; was: Element | null; parts?: readonly Element[] };

type Box = { top: number; bottom: number; left: number; right: number };
type Entry = { target: Element; isIntersecting: boolean; boundingClientRect: Box };
type Observer = { observe(el: Element): void; unobserve(el: Element): void; disconnect(): void };
export type ObserverCtor = new (
  cb: (entries: Entry[]) => void,
  init: { rootMargin?: string },
) => Observer;
type View = { innerWidth: number; innerHeight: number };

const ownObserver = (): ObserverCtor | undefined =>
  (globalThis as unknown as { IntersectionObserver?: ObserverCtor }).IntersectionObserver;

/** A section's animated nodes (its entrances and reveals), itself first when it animates. */
function animatedIn(el: Element): Element[] {
  const out = el.matches(ANIMATED) ? [el] : [];
  out.push(...el.querySelectorAll(ANIMATED));
  return out;
}

/** What each node of a section that was drawn had: shown (played, or shown as it is), still waiting, or not yet
 *  reported on since the frame was first drawn (fresh: shown until the observer says it is off the window). */
type State = 'shown' | 'waiting' | 'fresh';
function statesOf(was: Element, fresh: WeakSet<Element>): Map<string, State> {
  const out = new Map<string, State>();
  const nodes = was.matches('[data-node]') ? [was] : [];
  nodes.push(...was.querySelectorAll('[data-node]'));
  for (const n of nodes) {
    const id = n.getAttribute('data-node');
    if (!id) continue;
    const waiting =
      n.matches(ANIMATED) &&
      !n.classList.contains(ANIM_IN_CLASS) &&
      !n.classList.contains(ANIM_SEEN_CLASS);
    out.set(id, fresh.has(n) ? 'fresh' : waiting ? 'waiting' : 'shown');
  }
  return out;
}

export type CanvasMotion = {
  /** After the frame has drawn: every section it shows, in order, under the page's root. Off (`active` false: reduced
   *  motion, or a frame that is only a picture) leaves the root unmarked, so every node is shown as it is. */
  sync(root: Element | null, sections: readonly DrawnSection[], active: boolean): void;
  stop(): void;
};

export function canvasMotion(
  IO: ObserverCtor | undefined = ownObserver(),
  view: View | undefined = typeof window === 'undefined' ? undefined : window,
): CanvasMotion {
  let io: Observer | null = null;
  let marked: Element | null = null;
  const watched = new Set<Element>();
  // Drawn while the frame was first shown (or motion came back on): on its first report, kept as it is when it can be
  // seen, set waiting when it is off the window.
  const fresh = new WeakSet<Element>();
  const offWindow = (b: Box) =>
    !view ||
    b.bottom <= 0 ||
    b.right <= 0 ||
    b.top >= view.innerHeight ||
    b.left >= view.innerWidth;
  const watch = (el: Element) => {
    watched.add(el);
    io?.observe(el);
  };
  const unwatch = (el: Element) => {
    watched.delete(el);
    io?.unobserve(el);
  };
  const onEntries = (entries: Entry[]) => {
    for (const e of entries) {
      const el = e.target;
      const repeats = el.hasAttribute(REPEAT);
      if (fresh.has(el)) {
        fresh.delete(el);
        if (!e.isIntersecting && offWindow(e.boundingClientRect)) {
          el.classList.remove(ANIM_SEEN_CLASS, ANIM_IN_CLASS);
          continue;
        }
        if (!repeats) unwatch(el);
        continue;
      }
      if (e.isIntersecting) {
        if (el.classList.contains(ANIM_SEEN_CLASS)) continue;
        el.classList.add(ANIM_IN_CLASS);
        if (!repeats) unwatch(el);
      } else if (repeats && offWindow(e.boundingClientRect)) {
        el.classList.remove(ANIM_IN_CLASS, ANIM_SEEN_CLASS);
      }
    }
  };
  const stop = () => {
    io?.disconnect();
    io = null;
    watched.clear();
    marked?.classList.remove(ANIM_READY_CLASS);
    marked = null;
  };
  return {
    stop,
    sync(root, sections, active) {
      if (!active || !IO || !root) {
        stop();
        return;
      }
      // Turned on now (first drawn, or reduced motion just turned off): every section is new to it.
      const starting = !io;
      if (!io) io = new IO(onEntries, { rootMargin: ANIM_ROOT_MARGIN });
      for (const { el, was, parts } of sections) {
        if (was === el && !starting) continue;
        const from = was && !starting ? statesOf(was, fresh) : null;
        if (was && was !== el) for (const old of animatedIn(was)) unwatch(old);
        for (const n of parts && !starting ? parts.flatMap(animatedIn) : animatedIn(el)) {
          const state = from?.get(n.getAttribute('data-node') ?? '');
          if (state === 'waiting') {
            n.classList.remove(ANIM_SEEN_CLASS, ANIM_IN_CLASS);
            watch(n);
            continue;
          }
          n.classList.add(ANIM_SEEN_CLASS);
          if (!from || state === 'fresh') {
            fresh.add(n);
            watch(n);
          } else if (n.hasAttribute(REPEAT)) watch(n);
        }
      }
      // Nodes no longer drawn (a section taken off the page) are let go.
      for (const el of [...watched]) if (!el.isConnected) unwatch(el);
      if (marked !== root) {
        marked?.classList.remove(ANIM_READY_CLASS);
        root.classList.add(ANIM_READY_CLASS);
        marked = root;
      }
    },
  };
}

/** Says FRAME_MOVED on `host` once a frame after an entrance ends or a hover's movement settles in `shadow`. Returns
 *  what stops it. */
export function watchFrameMoves(shadow: ShadowRoot, host: HTMLElement): () => void {
  let frame = 0;
  const say = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      host.dispatchEvent(new Event(FRAME_MOVED, { bubbles: true }));
    });
  };
  const onAnimation = (e: Event) => {
    const name = (e as AnimationEvent).animationName;
    if (name === 'ls-a' || name === 'ls-rise') say();
  };
  const onTransition = (e: Event) => {
    const t = e.target;
    // A node's own hover, or the theme's button lift.
    if (
      t instanceof Element &&
      t.matches('[data-hover],.ls-btn') &&
      HOVER_MOVES.has((e as TransitionEvent).propertyName)
    )
      say();
  };
  shadow.addEventListener('animationend', onAnimation);
  shadow.addEventListener('transitionend', onTransition);
  return () => {
    shadow.removeEventListener('animationend', onAnimation);
    shadow.removeEventListener('transitionend', onTransition);
    if (frame) cancelAnimationFrame(frame);
  };
}
