// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { viewIsCentredOn } from '@liveworkspace/workbench/lib/focus-audience';
import {
  cardTarget,
  centreInPage,
  focusPressMessage,
  panCentring,
  targetElementIn,
} from './plan-focus';

// docs/specs/012-collaboration/bring-focus.md "Where it takes you": on a board, the card the presser chose, in the
// middle of your view, wherever it stands on your screen.

const page = (over: Partial<{ scrollLeft: number; scrollTop: number; scale: number }> = {}) => {
  const scale = over.scale ?? 1;
  return {
    scrollLeft: over.scrollLeft ?? 0,
    scrollTop: over.scrollTop ?? 0,
    offsetWidth: 800,
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 800 * scale, height: 600 * scale }),
  };
};

describe('Bring Focus on a plan (lib/plan-focus.ts)', () => {
  it("finds a card's middle in the page's content, its scroll included", () => {
    const card = { left: 300, top: 250, width: 200, height: 100 };
    expect(centreInPage(page(), card)).toEqual({ x: 300, y: 250 });
    expect(centreInPage(page({ scrollLeft: 1200, scrollTop: 40 }), card)).toEqual({
      x: 1500,
      y: 290,
    });
  });

  it("reads a zoomed Sheet's screen box back in its layout px", () => {
    // At 200%, 200 screen px from the page's left are 100 layout px.
    const cell = { left: 300, top: 250, width: 100, height: 40 };
    expect(centreInPage(page({ scale: 2 }), cell)).toEqual({ x: 125, y: 110 });
  });

  it('pans a point to the middle of a view, which then counts as already there', () => {
    const size = { width: 600, height: 400 };
    const pan = panCentring({ x: 1500, y: 290 }, size);
    expect(pan).toEqual({ x: -1200, y: -90 });
    expect(viewIsCentredOn({ size, pan, zoom: 1 }, { x: 1500, y: 290 })).toBe(true);
    expect(viewIsCentredOn({ size, pan, zoom: 1 }, { x: 1800, y: 290 })).toBe(false);
  });

  it('names a card, and finds it on this screen', () => {
    document.body.innerHTML = '<div id="body"><div data-plan-card="c 1"></div></div>';
    const body = document.getElementById('body')!;
    expect(cardTarget('c 1')).toBe('card:c 1');
    expect(targetElementIn(body, cardTarget('c 1'))).not.toBeNull();
    expect(targetElementIn(body, cardTarget('gone'))).toBeNull();
    // A target this build does not know is no element: the presser's point is centred instead.
    expect(targetElementIn(body, 'cell:s1:B2')).toBeNull();
  });

  it('tells the presser what the press did', () => {
    expect(focusPressMessage('alone', 0)).toBe('Nobody else is on this plan right now');
    expect(focusPressMessage('already-there', 0)).toBe('Everyone else is already looking at it');
    expect(focusPressMessage('asked', 1)).toBe('Asked 1 person to come and look');
    expect(focusPressMessage('asked', 3)).toBe('Asked 3 people to come and look');
  });
});
