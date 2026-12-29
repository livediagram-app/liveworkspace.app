// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { canvasMotion, FRAME_MOVED, watchFrameMoves, type ObserverCtor } from './canvas-motion';

type Box = { top: number; bottom: number; left: number; right: number };
const VIEW = { innerWidth: 1000, innerHeight: 800 };
const IN_VIEW: Box = { top: 100, bottom: 300, left: 0, right: 500 };
const BELOW: Box = { top: 2000, bottom: 2200, left: 0, right: 500 };

/** A stand-in IntersectionObserver: what it watches, and a way to report on it. */
function fakeIO() {
  const watched = new Set<Element>();
  let report:
    ((es: { target: Element; isIntersecting: boolean; boundingClientRect: Box }[]) => void) | null =
    null;
  const IO = class {
    constructor(cb: typeof report) {
      report = cb;
    }
    observe(el: Element) {
      watched.add(el);
    }
    unobserve(el: Element) {
      watched.delete(el);
    }
    disconnect() {
      watched.clear();
    }
  } as unknown as ObserverCtor;
  const at = (el: Element, box: Box, isIntersecting = box === IN_VIEW) =>
    report?.([{ target: el, isIntersecting, boundingClientRect: box }]);
  return { IO, watched, at };
}

function section(id: string, inner = ''): Element {
  const holder = document.createElement('div');
  holder.innerHTML = `<section data-section="${id}" data-node="${id}">${inner}</section>`;
  return holder.firstElementChild!;
}

function page(...sections: Element[]) {
  const root = document.createElement('div');
  root.className = 'ls-site';
  root.append(...sections);
  document.body.replaceChildren(root);
  return root;
}

const node = (id: string, attrs = 'data-anim="fade"') => `<p data-node="${id}" ${attrs}>Hi</p>`;
const cls = (root: Element, id: string) => root.querySelector(`[data-node="${id}"]`)!.classList;

describe('canvasMotion', () => {
  it('marks the root ready and shows what is in view as it is, never hiding it', () => {
    const f = fakeIO();
    const s = section('s1', node('a'));
    const root = page(s);
    const m = canvasMotion(f.IO, VIEW);
    m.sync(root, [{ el: s, was: null }], true);
    expect(root.classList.contains('ls-anim-ready')).toBe(true);
    // Shown before the observer has said anything: drawn visible.
    expect(cls(root, 'a').contains('ls-a-seen')).toBe(true);
    f.at(root.querySelector('[data-node="a"]')!, IN_VIEW);
    expect(cls(root, 'a').contains('ls-a-seen')).toBe(true);
    expect(cls(root, 'a').contains('ls-a-in')).toBe(false);
    expect(f.watched.size).toBe(0);
  });

  it('sets what is drawn off the view waiting, and plays it once as it comes in', () => {
    const f = fakeIO();
    const s = section('s1', node('a'));
    const root = page(s);
    const m = canvasMotion(f.IO, VIEW);
    m.sync(root, [{ el: s, was: null }], true);
    const a = root.querySelector('[data-node="a"]')!;
    f.at(a, BELOW);
    expect(a.classList.contains('ls-a-seen')).toBe(false);
    expect(f.watched.has(a)).toBe(true);
    f.at(a, IN_VIEW);
    expect(a.classList.contains('ls-a-in')).toBe(true);
    expect(f.watched.has(a)).toBe(false);
  });

  it("keeps a node in the view's bottom band (outside the observer's margin) shown", () => {
    const f = fakeIO();
    const s = section('s1', node('a'));
    const root = page(s);
    canvasMotion(f.IO, VIEW).sync(root, [{ el: s, was: null }], true);
    const a = root.querySelector('[data-node="a"]')!;
    f.at(a, { top: 760, bottom: 900, left: 0, right: 500 }, false);
    expect(a.classList.contains('ls-a-seen')).toBe(true);
  });

  it("plays the theme's reveal as an entrance, as the canvas has no page scroll to drive it", () => {
    const f = fakeIO();
    const s = section('s1', '<p data-node="r" class="ls-reveal">Hi</p>');
    const root = page(s);
    canvasMotion(f.IO, VIEW).sync(root, [{ el: s, was: null }], true);
    const r = root.querySelector('[data-node="r"]')!;
    expect(r.classList.contains('ls-a-seen')).toBe(true);
    f.at(r, BELOW);
    expect(r.classList.contains('ls-a-seen')).toBe(false);
    f.at(r, IN_VIEW);
    expect(r.classList.contains('ls-a-in')).toBe(true);
  });

  it('plays an Every Time node again once it has left the window', () => {
    const f = fakeIO();
    const s = section('s1', node('a', 'data-anim="fade" data-anim-repeat'));
    const root = page(s);
    canvasMotion(f.IO, VIEW).sync(root, [{ el: s, was: null }], true);
    const a = root.querySelector('[data-node="a"]')!;
    f.at(a, IN_VIEW);
    f.at(a, BELOW);
    expect(a.classList.contains('ls-a-seen')).toBe(false);
    f.at(a, IN_VIEW);
    expect(a.classList.contains('ls-a-in')).toBe(true);
    expect(f.watched.has(a)).toBe(true);
  });

  it("carries each node's state across a redraw, and shows a node new to the section", () => {
    const f = fakeIO();
    const s = section('s1', node('a') + node('b'));
    const root = page(s);
    const m = canvasMotion(f.IO, VIEW);
    m.sync(root, [{ el: s, was: null }], true);
    const [a, b] = [...s.querySelectorAll('[data-node]')];
    f.at(a!, IN_VIEW);
    f.at(b!, BELOW);
    // An edit redraws the section: a stays shown, b still waits, c (just added) is shown, and nothing plays.
    const s2 = section('s1', node('a') + node('b') + node('c'));
    s.replaceWith(s2);
    m.sync(root, [{ el: s2, was: s }], true);
    expect(cls(root, 'a').contains('ls-a-seen')).toBe(true);
    expect(cls(root, 'b').contains('ls-a-seen')).toBe(false);
    expect(f.watched.has(root.querySelector('[data-node="b"]')!)).toBe(true);
    expect(cls(root, 'c').contains('ls-a-seen')).toBe(true);
    expect(f.watched.has(b!)).toBe(false);
    for (const id of ['a', 'b', 'c']) expect(cls(root, id).contains('ls-a-in')).toBe(false);
  });

  it('keeps a node not yet reported on fresh across a redraw, so one drawn off the view still waits', () => {
    const f = fakeIO();
    const s = section('s1', node('a'));
    const root = page(s);
    const m = canvasMotion(f.IO, VIEW);
    m.sync(root, [{ el: s, was: null }], true);
    // Redrawn (a late render) before the observer has said anything.
    const s2 = section('s1', node('a'));
    s.replaceWith(s2);
    m.sync(root, [{ el: s2, was: s }], true);
    const a = root.querySelector('[data-node="a"]')!;
    expect(a.classList.contains('ls-a-seen')).toBe(true);
    f.at(a, BELOW);
    expect(a.classList.contains('ls-a-seen')).toBe(false);
    f.at(a, IN_VIEW);
    expect(a.classList.contains('ls-a-in')).toBe(true);
  });

  it('shows a node whose Motion was just chosen, which had none', () => {
    const f = fakeIO();
    const s = section('s1', node('a', ''));
    const root = page(s);
    const m = canvasMotion(f.IO, VIEW);
    m.sync(root, [{ el: s, was: null }], true);
    const s2 = section('s1', node('a'));
    s.replaceWith(s2);
    m.sync(root, [{ el: s2, was: s }], true);
    expect(cls(root, 'a').contains('ls-a-seen')).toBe(true);
    expect(f.watched.size).toBe(0);
  });

  it('leaves a kept section alone, and lets go of a section taken off the page', () => {
    const f = fakeIO();
    const s1 = section('s1', node('a'));
    const s2 = section('s2', node('b'));
    const root = page(s1, s2);
    const m = canvasMotion(f.IO, VIEW);
    m.sync(
      root,
      [
        { el: s1, was: null },
        { el: s2, was: null },
      ],
      true,
    );
    expect(f.watched.size).toBe(2);
    s2.remove();
    m.sync(root, [{ el: s1, was: s1 }], true);
    expect([...f.watched].map((e) => e.getAttribute('data-node'))).toEqual(['a']);
  });

  it('is off under reduced motion, in a picture of a page, and without an observer: nothing waits', () => {
    const f = fakeIO();
    const s = section('s1', node('a'));
    const root = page(s);
    const m = canvasMotion(f.IO, VIEW);
    m.sync(root, [{ el: s, was: null }], true);
    m.sync(root, [{ el: s, was: s }], false);
    expect(root.classList.contains('ls-anim-ready')).toBe(false);
    expect(f.watched.size).toBe(0);
    const none = canvasMotion(undefined, VIEW);
    none.sync(root, [{ el: s, was: null }], true);
    expect(root.classList.contains('ls-anim-ready')).toBe(false);
  });

  it('starts again from what is in view when turned back on', () => {
    const f = fakeIO();
    const s = section('s1', node('a'));
    const root = page(s);
    const m = canvasMotion(f.IO, VIEW);
    m.sync(root, [{ el: s, was: null }], false);
    m.sync(root, [{ el: s, was: s }], true);
    expect(cls(root, 'a').contains('ls-a-seen')).toBe(true);
    expect(root.classList.contains('ls-anim-ready')).toBe(true);
  });

  it('moves the ready mark to a new root', () => {
    const f = fakeIO();
    const s = section('s1', node('a'));
    const root = page(s);
    const m = canvasMotion(f.IO, VIEW);
    m.sync(root, [{ el: s, was: null }], true);
    const s2 = section('s1', node('a'));
    const root2 = page(s2);
    m.sync(root2, [{ el: s2, was: s }], true);
    expect(root.classList.contains('ls-anim-ready')).toBe(false);
    expect(root2.classList.contains('ls-anim-ready')).toBe(true);
    expect(cls(root2, 'a').contains('ls-a-seen')).toBe(true);
    m.stop();
    expect(root2.classList.contains('ls-anim-ready')).toBe(false);
  });
});

describe('watchFrameMoves', () => {
  it('says the frame moved once a frame after an entrance or a hover movement ends, not for an outline', async () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<a data-node="b" data-hover="lift">Go</a><p data-node="c">Hi</p><a data-node="d" class="ls-btn">Do</a>';
    const said = vi.fn();
    window.addEventListener(FRAME_MOVED, said);
    const stop = watchFrameMoves(shadow, host);
    const fire = (el: Element, type: string, init: Record<string, string>) => {
      const e = new Event(type, { bubbles: true });
      Object.assign(e, init);
      el.dispatchEvent(e);
    };
    const [b, c, btn] = [...shadow.querySelectorAll('[data-node]')];
    fire(b!, 'transitionend', { propertyName: 'translate' });
    fire(c!, 'animationend', { animationName: 'ls-a' });
    await vi.advanceTimersByTimeAsync(50);
    expect(said).toHaveBeenCalledTimes(1);
    // The theme's reveal ending, and its button lift settling.
    fire(c!, 'animationend', { animationName: 'ls-rise' });
    await vi.advanceTimersByTimeAsync(50);
    expect(said).toHaveBeenCalledTimes(2);
    fire(btn!, 'transitionend', { propertyName: 'transform' });
    await vi.advanceTimersByTimeAsync(50);
    expect(said).toHaveBeenCalledTimes(3);
    fire(c!, 'transitionend', { propertyName: 'outline-color' });
    fire(c!, 'animationend', { animationName: 'other' });
    await vi.advanceTimersByTimeAsync(50);
    expect(said).toHaveBeenCalledTimes(3);
    stop();
    window.removeEventListener(FRAME_MOVED, said);
    vi.useRealTimers();
  });
});
