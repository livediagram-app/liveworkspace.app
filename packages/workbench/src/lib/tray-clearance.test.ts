// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { holdTrayClearance, placeTrayClearance, underAny, UNDER_TRAY_ATTR } from './tray-clearance';

const rect = (left: number, top: number, width: number, height: number) =>
  ({
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    x: left,
    y: top,
  }) as DOMRect;

function card(attr: string, box: DOMRect): HTMLElement {
  const el = document.createElement('div');
  el.setAttribute(attr, '');
  el.getBoundingClientRect = () => box;
  document.body.append(el);
  return el;
}

describe('the palette tray and the page cards under it', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('counts a card overlapping the tray, or touching it, as under it, and one beside it as not', () => {
    const tray = { left: 600, right: 940, top: 70, bottom: 106 };
    expect(underAny({ left: 620, right: 712, top: 84, bottom: 118 }, [tray])).toBe(true);
    expect(underAny({ left: 620, right: 712, top: 107, bottom: 140 }, [tray])).toBe(true);
    expect(underAny({ left: 1010, right: 1092, top: 84, bottom: 118 }, [tray])).toBe(false);
    expect(underAny({ left: 620, right: 712, top: 200, bottom: 234 }, [])).toBe(false);
  });

  it('marks the label the tray covers while it shows, and gives it back once the tray goes', () => {
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => (f(0), 1));
    const label = card('data-page-label', rect(620, 84, 92, 34));
    const layout = card('data-page-title-bar', rect(1010, 84, 82, 34));
    const tray = card('data-palette-tray', rect(615, 70, 323, 36));
    const release = holdTrayClearance();
    expect(label.hasAttribute(UNDER_TRAY_ATTR)).toBe(true);
    expect(layout.hasAttribute(UNDER_TRAY_ATTR)).toBe(false);
    tray.remove();
    placeTrayClearance();
    expect(label.hasAttribute(UNDER_TRAY_ATTR)).toBe(false);
    document.body.append(tray);
    placeTrayClearance();
    release();
    expect(label.hasAttribute(UNDER_TRAY_ATTR)).toBe(false);
    vi.unstubAllGlobals();
  });
});
