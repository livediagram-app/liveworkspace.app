// Home's motion (motion.ts): a slide cut short by the next change starts from where it had got to, and places are
// judged by layout, never by a piece's slide or drag, so a drag passing several places never flings the pieces away
// (the flicker where everything vanished while dragging a pin).
import { act, fireEvent, render } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startDrag } from './drag-session';
import { layoutRect, useFlip, usePointerDrag } from './motion';

type Box = { x: number; y: number };
// Each piece's layout place, and the translate it wears now (a slide in flight); its box on screen is both.
const layout = new Map<string, Box>();
const wearing = new Map<string, Box>();

function rectOf(el: Element): DOMRect {
  const key = (el as HTMLElement).dataset.flip;
  const at = key ? layout.get(key)! : { x: 0, y: 0 };
  const s = key ? (wearing.get(key) ?? { x: 0, y: 0 }) : { x: 0, y: 0 };
  return new DOMRect(at.x + s.x, at.y + s.y, 100, 100);
}

function Pieces({ order }: { order: string }) {
  const root = useRef<HTMLDivElement>(null);
  useFlip(root, [order]);
  return (
    <div ref={root}>
      {order.split(',').map((k) => (
        <div key={k} data-flip={k} />
      ))}
    </div>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  layout.clear();
  wearing.clear();
});

function stub() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this);
  });
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element) => {
    const s = wearing.get((el as HTMLElement).dataset.flip ?? '');
    return { transform: s ? `matrix(1, 0, 0, 1, ${s.x}, ${s.y})` : 'none' } as CSSStyleDeclaration;
  });
  // The slides useFlip starts share one cancel; a CSS animation a piece wears (the first load's fan-in) has its own.
  const cancel = vi.fn();
  const cssCancel = vi.fn();
  const animate = vi.fn<(keyframes: Keyframe[], options?: KeyframeAnimationOptions) => unknown>(
    () => ({ cancel }),
  );
  Object.assign(HTMLElement.prototype, {
    animate,
    getAnimations: () => [{ cancel: cssCancel }],
  });
  return { animate, cancel, cssCancel };
}

describe('useFlip', () => {
  it('starts a cut-short slide from where it had got to, and never compounds', () => {
    const { animate, cancel, cssCancel } = stub();
    layout.set('a', { x: 0, y: 0 }).set('b', { x: 200, y: 0 });
    const { rerender } = render(<Pieces order="a,b" />);
    expect(animate).not.toHaveBeenCalled();

    // Swap: each slides from its old place.
    layout.set('a', { x: 200, y: 0 }).set('b', { x: 0, y: 0 });
    rerender(<Pieces order="b,a" />);
    expect(animate).toHaveBeenCalledTimes(2);
    expect(animate.mock.calls.map((c) => c[0][0]?.transform)).toEqual([
      'translate(200px, 0px)',
      'translate(-200px, 0px)',
    ]);

    // Swap back half way: `a` shows at 100 (layout 200, wearing -100) and must start from there, 100 from its
    // place at 0, not from its box on screen read as a layout place.
    animate.mockClear();
    wearing.set('a', { x: -100, y: 0 }).set('b', { x: 100, y: 0 });
    layout.set('a', { x: 0, y: 0 }).set('b', { x: 200, y: 0 });
    rerender(<Pieces order="a,b" />);
    expect(cancel).toHaveBeenCalled();
    // The fan-in a piece wears plays on: only the hook's own slides are cut short.
    expect(cssCancel).not.toHaveBeenCalled();
    const from = animate.mock.calls.map((c) => c[0][0]?.transform);
    expect(from).toEqual(['translate(100px, 0px)', 'translate(-100px, 0px)']);
  });
});

// One piece dragged from the left column to the right, which draws it anew there (React keeps no element across parents).
function Columns({ onDrop }: { onDrop: (place: string | null) => void }) {
  const [at, setAt] = useState('left');
  const root = useRef<HTMLDivElement>(null);
  const find = () => root.current?.querySelector<HTMLElement>('[data-flip="a"]') ?? null;
  const begin = usePointerDrag<string>({
    arranging: true,
    over: (p) => (p.x > 100 ? 'right' : 'left'),
    onOver: (place) => place && setAt(place),
    onDrop,
  });
  const markPlaces = useFlip(root, [at]);
  const piece = (
    <div key="a" data-flip="a" onPointerDown={(e) => begin(startDrag, e, find()!, find)} />
  );
  return (
    <div ref={root} data-testid="root" onClick={markPlaces}>
      <div>{at === 'left' ? piece : null}</div>
      <div>{at === 'right' ? piece : null}</div>
    </div>
  );
}

describe('usePointerDrag', () => {
  it('goes on with the piece as another column draws it anew, never sliding it, and lets go of that one', () => {
    const { animate } = stub();
    layout.set('a', { x: 0, y: 0 });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => {
      fn(0);
      return 0;
    });
    const onDrop = vi.fn();
    render(<Columns onDrop={onDrop} />);
    const piece = () => document.querySelector<HTMLElement>('[data-flip="a"]')!;
    const first = piece();
    fireEvent.pointerDown(first, { button: 0, clientX: 10, clientY: 10 });
    expect(first.dataset.dragging).toBe('');
    fireEvent.pointerMove(window, { clientX: 150, clientY: 20 });
    const second = piece();
    expect(second).not.toBe(first);
    expect(second.dataset.dragging).toBe('');
    expect(second.style.transform).toBe('translate(140px, 10px) scale(1.02)');
    expect(animate).not.toHaveBeenCalled();
    fireEvent.pointerMove(window, { clientX: 160, clientY: 20 });
    expect(second.style.transform).toBe('translate(150px, 10px) scale(1.02)');
    fireEvent.pointerUp(window);
    expect(onDrop).toHaveBeenCalledExactlyOnceWith('right');
    expect(second.dataset.dragging).toBeUndefined();
    expect(second.style.transform).toBe('');
  });
});

describe('taking the places again before a change', () => {
  it('slides from where the pieces are, not from where they were at the last change', () => {
    const { animate } = stub();
    layout.set('a', { x: 0, y: 0 });
    function Marked({ order }: { order: string }) {
      const root = useRef<HTMLDivElement>(null);
      const markPlaces = useFlip(root, [order]);
      return (
        <div ref={root} onClick={markPlaces} data-testid="marked">
          <div data-flip="a" />
        </div>
      );
    }
    const { rerender, getByTestId } = render(<Marked order="1" />);
    // A list over it loaded and pushed it down; nothing changed the order.
    layout.set('a', { x: 0, y: 300 });
    act(() => getByTestId('marked').click());
    layout.set('a', { x: 0, y: 340 });
    rerender(<Marked order="2" />);
    expect(animate.mock.calls.map((c) => c[0][0]?.transform)).toEqual(['translate(0px, -40px)']);
  });
});

describe('layoutRect', () => {
  it('leaves out the translate a piece wears', () => {
    stub();
    layout.set('a', { x: 40, y: 60 });
    wearing.set('a', { x: 300, y: -500 });
    const el = document.createElement('div');
    el.dataset.flip = 'a';
    const r = layoutRect(el);
    expect([r.left, r.top]).toEqual([40, 60]);
  });
});
