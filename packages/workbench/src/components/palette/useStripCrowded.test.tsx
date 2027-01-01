// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRef } from 'react';
import {
  railGiveOf,
  STRIP_RAIL_GIVES,
  stripGapAlign,
  useStripCrowded,
  useStripCrowding,
  type StripCrowding,
} from './useStripCrowded';

// docs/specs/007-editor/toolbar-layout.md "The category bar": a strip too wide to centre between the menu card's
// sides sits at the right instead of running under the card.

let fire: () => void = () => {};
const MENU_RIGHT = 185;

beforeEach(() => {
  globalThis.ResizeObserver = class {
    constructor(cb: () => void) {
      fire = cb;
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  const menu = document.createElement('div');
  menu.setAttribute('data-toolbar-menu', '');
  vi.spyOn(menu, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(12, 12, MENU_RIGHT - 12, 44),
  );
  document.body.append(menu);
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

function Strip({
  width,
  enabled = true,
  onCrowded,
}: {
  width: number;
  enabled?: boolean;
  onCrowded: (c: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  onCrowded(useStripCrowded(ref, enabled));
  return (
    <div
      ref={(el) => {
        ref.current = el;
        if (el) el.getBoundingClientRect = () => new DOMRect(0, 12, width, 50);
      }}
    />
  );
}

const at = (w: number) => {
  vi.stubGlobal('innerWidth', w);
  act(() => fire());
};

describe('useStripCrowded', () => {
  it('is crowded on a tablet, where the glyph strip is wider than the centred room', () => {
    vi.stubGlobal('innerWidth', 768);
    const seen: boolean[] = [];
    // Room: 768 less (185 + 8) on each side = 382; the strip is 425.
    render(<Strip width={425} onCrowded={(c) => seen.push(c)} />);
    expect(seen.at(-1)).toBe(true);
  });

  it('centres again once the window has room', () => {
    vi.stubGlobal('innerWidth', 768);
    const seen: boolean[] = [];
    render(<Strip width={425} onCrowded={(c) => seen.push(c)} />);
    at(1280);
    expect(seen.at(-1)).toBe(false);
  });

  it('is never crowded where it is off (a phone, whose strip sits beside the card)', () => {
    vi.stubGlobal('innerWidth', 390);
    const seen: boolean[] = [];
    render(<Strip width={425} enabled={false} onCrowded={(c) => seen.push(c)} />);
    expect(seen.every((c) => !c)).toBe(true);
  });
});

function Crowding({
  width,
  enabled = true,
  onSeen,
}: {
  width: number;
  enabled?: boolean;
  onSeen: (s: StripCrowding) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  onSeen(useStripCrowding(ref, enabled));
  return (
    <div
      ref={(el) => {
        ref.current = el;
        if (el) el.getBoundingClientRect = () => new DOMRect(0, 12, width, 50);
      }}
    />
  );
}

describe('useStripCrowding', () => {
  it('says where a crowded strip starts clear of the menu card: its right edge and the side space', () => {
    vi.stubGlobal('innerWidth', 790);
    const seen: StripCrowding[] = [];
    // An article's docked formatting, 660 wide, in a 790px window: crowded, and it starts 185 + 16 in.
    render(<Crowding width={660} onSeen={(s) => seen.push(s)} />);
    expect(seen.at(-1)).toEqual({
      crowded: true,
      shifted: false,
      clear: 201,
      clearRight: 0,
      least: 0,
    });
  });

  it('keeps the same answer when nothing changed, and is off where disabled', () => {
    vi.stubGlobal('innerWidth', 1580);
    const seen: StripCrowding[] = [];
    render(<Crowding width={660} onSeen={(s) => seen.push(s)} />);
    const before = seen.at(-1);
    at(1580);
    expect(seen.at(-1)).toBe(before);
    expect(before).toEqual({ crowded: false, shifted: false, clear: 201, clearRight: 0, least: 0 });
    const off: StripCrowding[] = [];
    render(<Crowding width={660} enabled={false} onSeen={(s) => off.push(s)} />);
    expect(off.every((s) => !s.crowded && s.clear === 0)).toBe(true);
  });

  it('clears nothing with no menu card', () => {
    document.querySelector('[data-toolbar-menu]')?.remove();
    vi.stubGlobal('innerWidth', 790);
    const seen: StripCrowding[] = [];
    render(<Crowding width={900} onSeen={(s) => seen.push(s)} />);
    expect(seen.at(-1)).toEqual({
      crowded: true,
      shifted: false,
      clear: 0,
      clearRight: 0,
      least: 0,
    });
  });
});

describe('stripGapAlign', () => {
  it('centres a strip that fits its gap, and ends a wider one at the gap’s right', () => {
    expect(stripGapAlign(false)).toBe('center');
    expect(stripGapAlign(true)).toBe('flex-end');
  });
});

// Work Tracker 2181: an article's formatting, a photo page's tools and the avatar palette scroll where they run short.
describe('railGiveOf', () => {
  // A 4px padded card: a 60px control, a rail drawn `rail` wide holding 400px, and a 36px Search.
  const card = (rail: number, { gives = true, copy = false, width = 0 } = {}) => {
    const el = document.createElement('div');
    if (gives) el.setAttribute(STRIP_RAIL_GIVES, '');
    const part = (left: number, w: number) => {
      const child = document.createElement('div');
      child.getBoundingClientRect = () => new DOMRect(left, 12, w, 36);
      el.append(child);
      return child;
    };
    part(104, 60);
    const middle = part(166, rail);
    middle.setAttribute('data-strip-rail', '');
    Object.defineProperty(middle, 'scrollWidth', { value: 400 });
    part(168 + rail, 36);
    if (copy) part(0, 2000).setAttribute('inert', '');
    el.getBoundingClientRect = () => new DOMRect(100, 12, width || rail + 108, 44);
    return el;
  };

  it('reads the same whole, scrolling, or squeezed under its own controls', () => {
    const whole = { natural: 508, least: 152 };
    expect(railGiveOf(card(400))).toEqual(whole);
    expect(railGiveOf(card(90))).toEqual(whole);
    expect(railGiveOf(card(0, { width: 50 }))).toEqual(whole);
  });

  it('leaves out a still copy of another strip laid over it', () => {
    expect(railGiveOf(card(90, { copy: true }))).toEqual({ natural: 508, least: 152 });
  });

  it('is in screen px at any scale', () => {
    const el = card(400);
    Object.defineProperty(el, 'offsetWidth', { value: 254 });
    expect(railGiveOf(el)).toEqual({ natural: 108 + 800, least: 108 + 88 });
  });

  it('is nothing for a strip that folds, or one with no rail', () => {
    expect(railGiveOf(card(90, { gives: false }))).toBeNull();
    const bare = card(90);
    bare.querySelector('[data-strip-rail]')!.remove();
    expect(railGiveOf(bare)).toBeNull();
  });

  it('keeps a strip crowded while its rail gives way, and says how far it may shrink', () => {
    vi.stubGlobal('innerWidth', 790);
    const seen: StripCrowding[] = [];
    const el = card(90);
    function Rail() {
      const ref = useRef<HTMLElement | null>(el);
      seen.push(useStripCrowding(ref, true));
      return null;
    }
    render(<Rail />);
    // Drawn 198px wide it would fit; its 508px would not.
    expect(seen.at(-1)).toMatchObject({ crowded: true, least: 152 });
    at(2000);
    expect(seen.at(-1)).toMatchObject({ crowded: false });
  });
});

describe('a strip that draws its card afresh', () => {
  it('is measured by the card on screen, not the one that went', () => {
    vi.stubGlobal('innerWidth', 790);
    const seen: StripCrowding[] = [];
    function Redrawn({ width }: { width: number }) {
      const ref = useRef<HTMLDivElement>(null);
      seen.push(useStripCrowding(ref, true));
      return (
        <div
          key={width}
          ref={(el) => {
            ref.current = el;
            if (el) el.getBoundingClientRect = () => new DOMRect(0, 12, width, 50);
          }}
        />
      );
    }
    const { rerender } = render(<Redrawn width={660} />);
    expect(seen.at(-1)!.crowded).toBe(true);
    rerender(<Redrawn width={100} />);
    expect(seen.at(-1)!.crowded).toBe(false);
  });
});
