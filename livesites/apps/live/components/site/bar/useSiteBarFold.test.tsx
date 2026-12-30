// @vitest-environment jsdom
// How the category bar fits its room (site-editor.md "The category bar"): the bar measured once, drawn whole, then
// folded by the room alone.
import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const view = { width: 1400, left: 0 };
vi.mock('@liveworkspace/workbench/lib/editor-viewport', () => ({
  editorViewportOf: () => view,
}));

const { measureSiteBar, namedWidth, useSiteBarFold } = await import('./useSiteBarFold');

type R = { left: number; width: number };
const at = (el: HTMLElement, r: R, offsetWidth = r.width) => {
  el.getBoundingClientRect = () =>
    ({ ...r, top: 0, height: 36, right: r.left + r.width, bottom: 36 }) as DOMRect;
  Object.defineProperty(el, 'offsetWidth', { value: offsetWidth, configurable: true });
  return el;
};

/** A bar drawn whole: five kind buttons 80 wide, More, and a trailing control, in a card 700 wide. */
function bar({ name = true, kinds = 5, more = true } = {}) {
  const card = at(document.createElement('div'), { left: 10, width: 700 });
  for (let i = 0; i < kinds; i++) {
    const b = document.createElement('button');
    b.setAttribute('data-category-bar-button', '');
    card.append(at(b, { left: 20 + i * 82, width: 80 }));
  }
  if (more) {
    const m = document.createElement('button');
    m.setAttribute('data-category-bar-button', '');
    m.setAttribute('data-category-bar-more', '');
    card.append(at(m, { left: 20 + kinds * 82, width: 60 }));
  }
  const trailing = document.createElement('div');
  trailing.setAttribute('data-site-bar-trailing', '');
  trailing.dataset.glyphSaving = '30';
  card.append(trailing);
  const odd = document.createElement('div');
  odd.setAttribute('data-site-bar-trailing', '');
  odd.dataset.glyphSaving = 'x';
  card.append(odd);
  if (name) {
    const n = document.createElement('span');
    n.setAttribute('data-device-name', '');
    card.append(at(n, { left: 12, width: 50 }, 50));
  }
  document.body.append(card);
  return card;
}

describe('measuring the bar', () => {
  afterEach(() => (document.body.innerHTML = ''));

  it('reads where each kind ends, the gap, More, what closes the bar, and the room names give back', () => {
    const m = measureSiteBar(bar())!;
    expect(m.ends).toEqual([90, 172, 254, 336, 418]);
    expect(m.start).toBe(10);
    expect(m.gap).toBe(2);
    expect(m.more).toBe(60);
    expect(m.scale).toBe(1);
    // 30 from the trailing control, the device name's 50 and its 6px gap.
    expect(m.trailingGlyphSaving).toBe(86);
    // Three kinds named (to 254), a gap, More's 60 and the 220 that closes the bar.
    expect(m.trailing).toBe(220);
    expect(namedWidth(m)).toBe(536);
  });

  it('is null for a bar not laid out, or with no kinds or no More, and takes a bar with one kind or no name', () => {
    const empty = document.createElement('div');
    expect(measureSiteBar(at(empty, { left: 0, width: 0 }))).toBeNull();
    expect(measureSiteBar(bar({ kinds: 0 }))).toBeNull();
    expect(measureSiteBar(bar({ more: false }))).toBeNull();
    const one = measureSiteBar(bar({ kinds: 1, name: false }))!;
    expect(one.gap).toBe(2);
    expect(one.trailingGlyphSaving).toBe(30);
    const unscaled = bar();
    Object.defineProperty(unscaled, 'offsetWidth', { value: 0 });
    expect(measureSiteBar(unscaled)!.scale).toBe(1);
    const nameless = bar();
    Object.defineProperty(nameless.querySelector('[data-device-name]')!, 'offsetWidth', {
      value: 0,
    });
    expect(measureSiteBar(nameless)!.trailingGlyphSaving).toBe(86);
  });

  it('names the width as far as the kinds there are when fewer than the fewest show', () => {
    const two = measureSiteBar(bar({ kinds: 2, name: false }))!;
    expect(namedWidth(two)).toBe(two.ends[1]! + two.gap + two.more + two.trailing);
    expect(namedWidth({ ...two, ends: [] })).toBe(two.start + two.gap + two.more + two.trailing);
  });
});

describe('the fold', () => {
  const observers: { fit: () => void; observed: Element[]; disconnect: () => void }[] = [];
  beforeEach(() => {
    observers.length = 0;
    view.width = 1400;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observed: Element[] = [];
        fit: () => void;
        constructor(fit: () => void) {
          this.fit = fit;
          observers.push(this);
        }
        observe(el: Element) {
          this.observed.push(el);
        }
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
  });

  function Probe({
    card,
    enabled = true,
    k = 'a',
  }: {
    card: HTMLElement;
    enabled?: boolean;
    k?: string;
  }) {
    const ref = useRef<HTMLElement>(card);
    const fold = useSiteBarFold(ref, { enabled, key: k });
    return <output data-fold={fold ? `${fold.shown}:${fold.labels}` : 'none'} />;
  }
  const fold = () => document.querySelector('output')!.getAttribute('data-fold');

  it('folds to the room, keeps the width named on the card, and folds again as the room changes', () => {
    const card = bar();
    const menu = at(document.createElement('div'), { left: 0, width: 0 });
    menu.setAttribute('data-toolbar-menu', '');
    document.body.append(menu);
    const named = vi.fn();
    window.addEventListener('strip-named-change', named);
    const { rerender } = render(<Probe card={card} />);
    expect(card.dataset.stripNaturalWidth).toBeDefined();
    expect(named).toHaveBeenCalled();
    expect(fold()).not.toBe('none');
    expect(observers[0]!.observed).toContain(menu);
    const wide = fold();
    view.width = 300;
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(fold()).not.toBe(wide);
    // Other kinds: the bar is drawn whole again to be measured.
    rerender(<Probe card={card} k="b" />);
    act(() => observers.at(-1)!.fit());
    expect(fold()).toBeDefined();
    window.removeEventListener('strip-named-change', named);
  });

  it('shows no fold when disabled, with no card, or before the bar is laid out', () => {
    const card = bar();
    render(<Probe card={card} enabled={false} />);
    expect(fold()).toBe('none');
    cleanup();
    const flat = at(document.createElement('div'), { left: 0, width: 0 });
    render(<Probe card={flat} />);
    expect(fold()).toBe('none');
    cleanup();
    vi.stubGlobal('ResizeObserver', undefined);
    render(<Probe card={bar()} />);
    expect(fold()).toBe('none');
  });
});
