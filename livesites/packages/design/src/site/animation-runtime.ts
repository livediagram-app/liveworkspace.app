// Playing a page's entrances (docs/specs/030-site/animation.md "The script", "The editor and Preview"). ANIM_JS is
// the published page's own script, as the file the build writes; startAnimations does the same from outside a
// document (Preview's, whose sandbox runs no script), and replayAnimation plays one node again (the editor's Play).
// animation-runtime.test.ts holds the two to the same behaviour.
import { ANIM_IN_CLASS, ANIM_READY_CLASS, ANIM_SEEN_CLASS } from './animation';

/** The part of the window's bottom left out, so an entrance starts once a node is properly in view. */
export const ANIM_ROOT_MARGIN = '0px 0px -8% 0px';

/** The published page's script: what is in view is shown as it is, the root is marked ready, and the rest play as
 *  they come in (a repeating one again each time). A browser without IntersectionObserver runs nothing. */
export const ANIM_JS = `(()=>{const d=document,s=d.querySelector('.ls-site'),q=d.querySelectorAll('[data-anim]');if(!s||!q.length||!window.IntersectionObserver)return;const h=innerHeight,R='data-anim-repeat',I='${ANIM_IN_CLASS}',S='${ANIM_SEEN_CLASS}',o=new IntersectionObserver(es=>{for(const e of es){const t=e.target,r=t.hasAttribute(R);if(e.isIntersecting){if(t.classList.contains(S))continue;t.classList.add(I);if(!r)o.unobserve(t)}else if(r){const b=e.boundingClientRect;if(b.bottom<=0||b.top>=innerHeight)t.classList.remove(I,S)}}},{rootMargin:'${ANIM_ROOT_MARGIN}'});for(const t of q){const b=t.getBoundingClientRect(),v=b.top<h&&b.bottom>0;if(v)t.classList.add(S);if(!v||t.hasAttribute(R))o.observe(t)}s.classList.add('${ANIM_READY_CLASS}')})();
`;

// The few DOM shapes the runtime uses, written out: Workers that import this package (the api, the router) typecheck
// without the DOM lib, so the runtime names no DOM global. A browser's Document, Element and IntersectionObserver fit.
type Box = { top: number; bottom: number };
type AnimEl = {
  classList: {
    add(...c: string[]): void;
    remove(...c: string[]): void;
    contains(c: string): boolean;
  };
  hasAttribute(name: string): boolean;
  getBoundingClientRect(): Box;
};
type AnimEntry = { target: AnimEl; isIntersecting: boolean; boundingClientRect: Box };
type Observer = { observe(el: AnimEl): void; unobserve(el: AnimEl): void; disconnect(): void };
type ObserverCtor = new (
  cb: (entries: AnimEntry[]) => void,
  init: { root?: unknown; rootMargin?: string },
) => Observer;
type AnimDoc = {
  querySelector(selector: string): AnimEl | null;
  querySelectorAll(selector: string): ArrayLike<AnimEl> & Iterable<AnimEl>;
  defaultView: { innerHeight: number } | null;
};
const ownObserver = (): ObserverCtor | undefined =>
  (globalThis as unknown as { IntersectionObserver?: ObserverCtor }).IntersectionObserver;

/** ANIM_JS for a document seen from outside it (Preview's frame): the frame's own window gives the height, and the
 *  observer watches the frame's document. Returns what stops it. */
export function startAnimations(
  doc: AnimDoc,
  IO: ObserverCtor | undefined = ownObserver(),
): () => void {
  const site = doc.querySelector('.ls-site');
  const nodes = doc.querySelectorAll('[data-anim]');
  const win = doc.defaultView;
  if (!site || !nodes.length || !IO || !win) return () => {};
  const height = () => win.innerHeight;
  const repeats = (el: AnimEl) => el.hasAttribute('data-anim-repeat');
  const io = new IO(
    (entries) => {
      for (const e of entries) {
        const el = e.target;
        if (e.isIntersecting) {
          if (el.classList.contains(ANIM_SEEN_CLASS)) continue;
          el.classList.add(ANIM_IN_CLASS);
          if (!repeats(el)) io.unobserve(el);
        } else if (repeats(el)) {
          const b = e.boundingClientRect;
          if (b.bottom <= 0 || b.top >= height())
            el.classList.remove(ANIM_IN_CLASS, ANIM_SEEN_CLASS);
        }
      }
    },
    { root: doc, rootMargin: ANIM_ROOT_MARGIN },
  );
  const h = height();
  for (const el of nodes) {
    const b = el.getBoundingClientRect();
    const inView = b.top < h && b.bottom > 0;
    if (inView) el.classList.add(ANIM_SEEN_CLASS);
    if (!inView || repeats(el)) io.observe(el);
  }
  site.classList.add(ANIM_READY_CLASS);
  return () => io.disconnect();
}

/** Plays a node's entrance again from its start (the editor's Play, and a change to its settings). */
export function replayAnimation(el: AnimEl): void {
  el.classList.remove(ANIM_IN_CLASS, ANIM_SEEN_CLASS);
  // Reading a size makes the browser apply the removal before the class comes back, so the animation restarts.
  void (el as { offsetWidth?: number }).offsetWidth;
  el.classList.add(ANIM_IN_CLASS);
}
