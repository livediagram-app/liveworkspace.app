// The published page's motion script and Preview's twin of it (docs/specs/030-site/animation.md "The script"): run
// over the same small page, they leave it the same, the first screen shown as it is.
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { ANIM_JS, replayAnimation, startAnimations } from './index';

type Rect = { top: number; bottom: number };
type FakeEl = {
  attrs: Set<string>;
  classList: Set<string> & { contains(c: string): boolean; remove(...c: string[]): void };
  rect: Rect;
  hasAttribute(a: string): boolean;
  getBoundingClientRect(): Rect;
  offsetWidth: number;
};

function el(top: number, attrs: string[] = []): FakeEl {
  const cls = new Set<string>() as FakeEl['classList'];
  cls.contains = (c) => cls.has(c);
  const del = cls.delete.bind(cls);
  cls.remove = (...c) => c.forEach(del);
  return {
    attrs: new Set(['data-anim', ...attrs]),
    classList: cls,
    rect: { top, bottom: top + 100 },
    hasAttribute(a) {
      return this.attrs.has(a);
    },
    getBoundingClientRect() {
      return this.rect;
    },
    offsetWidth: 10,
  };
}

/** A page 800px tall: a hero in view, a card below, and a repeating one below that. */
function page() {
  const site = el(0);
  const hero = el(100);
  const card = el(1200);
  const again = el(2000, ['data-anim-repeat']);
  const nodes = [hero, card, again];
  const doc = {
    querySelector: (s: string) => (s === '.ls-site' ? site : null),
    querySelectorAll: (s: string) => (s === '[data-anim]' ? nodes : []),
    defaultView: { innerHeight: 800 },
  };
  const made: { io?: FakeIO } = {};
  class FakeIO {
    watched = new Set<FakeEl>();
    cb: (entries: unknown[]) => void;
    constructor(cb: (entries: unknown[]) => void) {
      this.cb = cb;
      made.io = this;
    }
    observe(e: FakeEl) {
      this.watched.add(e);
    }
    unobserve(e: FakeEl) {
      this.watched.delete(e);
    }
    disconnect() {
      this.watched.clear();
    }
  }
  /** The page scrolled so `e` is at `top`, as the observer reports it. */
  const scroll = (e: FakeEl, top: number, inView: boolean) => {
    e.rect = { top, bottom: top + 100 };
    made.io!.cb([{ target: e, isIntersecting: inView, boundingClientRect: e.rect }]);
  };
  return { site, hero, card, again, doc, FakeIO, scroll, observer: () => made.io! };
}

const runScript = (p: ReturnType<typeof page>): void =>
  // The script reads the page's globals; here they are the fake page's.
  void runInNewContext(ANIM_JS, {
    document: p.doc,
    window: { IntersectionObserver: p.FakeIO },
    innerHeight: 800,
    IntersectionObserver: p.FakeIO,
  });
const runTwin = (p: ReturnType<typeof page>) =>
  startAnimations(p.doc as unknown as Document, p.FakeIO as never);

describe.each([
  ['the published script', runScript],
  ["Preview's twin", runTwin],
])('%s', (_, run) => {
  it('shows the first screen as it is, then marks the root ready', () => {
    const p = page();
    run(p);
    expect(p.hero.classList.has('ls-a-seen')).toBe(true);
    expect(p.hero.classList.has('ls-a-in')).toBe(false);
    expect(p.site.classList.has('ls-anim-ready')).toBe(true);
    // What is in view at load and plays once is not watched; the rest are.
    expect([...p.observer().watched]).toEqual([p.card, p.again]);
  });

  it('plays a node as it comes in, once', () => {
    const p = page();
    run(p);
    p.scroll(p.card, 500, true);
    expect(p.card.classList.has('ls-a-in')).toBe(true);
    expect(p.observer().watched.has(p.card)).toBe(false);
  });

  it('plays a repeating node again each time it comes back into view', () => {
    const p = page();
    run(p);
    p.scroll(p.again, 400, true);
    expect(p.again.classList.has('ls-a-in')).toBe(true);
    // In the band the observer leaves out at the bottom, it is still in the window: it stays.
    p.scroll(p.again, 760, false);
    expect(p.again.classList.has('ls-a-in')).toBe(true);
    p.scroll(p.again, 900, false);
    expect(p.again.classList.has('ls-a-in')).toBe(false);
    expect(p.observer().watched.has(p.again)).toBe(true);
  });

  it('leaves a page with nothing to animate, or no IntersectionObserver, as it is', () => {
    const p = page();
    p.doc.querySelectorAll = () => [];
    run(p);
    expect(p.site.classList.size).toBe(0);
  });
});

describe('the script', () => {
  it('runs nothing where the browser has no IntersectionObserver', () => {
    const p = page();
    void runInNewContext(ANIM_JS, { document: p.doc, window: {}, innerHeight: 800 });
    expect(p.site.classList.size).toBe(0);
    expect(p.hero.classList.size).toBe(0);
  });

  it('is small', () => {
    expect(ANIM_JS.length).toBeLessThan(1000);
  });
});

describe('replayAnimation', () => {
  it('plays a node again from its start, shown or played before', () => {
    const e = el(0);
    e.classList.add('ls-a-seen');
    replayAnimation(e as unknown as Element);
    expect([...e.classList]).toEqual(['ls-a-in']);
  });
});
