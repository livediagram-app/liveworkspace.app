// The device held on the canvas and the page that slides through it (device-preview.md "The device stays, the page
// moves"), and which body each device has.
import { describe, expect, it } from 'vitest';
import { cameraInScreen, deviceBody } from '@liveworkspace/design-model/device-body';
import { CUSTOM_DEVICE, DEFAULT_FRAME, DEVICES, frameSize, type FrameDevice } from '../devices';
import {
  FOOTROOM,
  HEADROOM,
  LABEL_BAND,
  STAND_FOOTROOM,
  dimStrips,
  furthest,
  heldTop,
  heldZoom,
  offsetForScroll,
  screenful,
  scrollToShow,
  stageOf,
  startTop,
  stepScroll,
  underCamera,
} from './device-hold';
import { shownBody } from './shown-body';

const on = (device: string, landscape = false): FrameDevice => ({
  ...DEFAULT_FRAME,
  device,
  landscape,
});
const everyWay = DEVICES.flatMap((d) => [on(d.id), on(d.id, true)]);
const phone = shownBody(on('iphone-17'))!;
const canvas = { width: 1440, height: 900 };
const clearance = 100;
/** What iPhone 17 shows of a page at once: its screen less the strip. */
const SHOWS = 874 - 62;
/** The view with the page `scroll` px past its start. */
const at = (scroll: number, zoom = 0.75, pageHeight = 5000, body = phone) => {
  const start = startTop(body, zoom, clearance);
  return stageOf({
    view: { zoom, offset: { x: 300, y: offsetForScroll(scroll, start, zoom, canvas.height) } },
    canvas,
    clearance,
    body,
    pageHeight,
  });
};

describe('the body a frame is shown in', () => {
  it('is there for every device, its screen exactly the frame’s, and not for Custom', () => {
    for (const frame of everyWay) {
      const body = shownBody(frame);
      expect(body, frame.device).not.toBeNull();
      const { width, height } = body!.geometry.screen;
      expect({ width, height }, frame.device).toEqual(frameSize(frame));
      expect(shownBody(frame)).toBe(body);
    }
    expect(shownBody(on(CUSTOM_DEVICE))).toBeNull();
    for (const d of DEVICES) expect(deviceBody(d.id)!.turns, d.id).toBe(d.turns);
  });
});

describe('the hold', () => {
  it('keeps the screen at one height while the page slides, at every zoom', () => {
    for (const zoom of [0.4, 0.75, 1, 2]) {
      const tops = [0, 1, 900, 2600, 5000 - SHOWS].map((s) => at(s, zoom));
      for (const [i, t] of tops.entries()) {
        expect(t.screenTop).toBeCloseTo(heldTop(zoom, clearance, 15), 6);
        expect(t.scroll).toBeCloseTo([0, 1, 900, 2600, 5000 - SHOWS][i]!, 6);
        expect(t.most).toBe(5000 - SHOWS);
      }
    }
  });

  it('goes with the page past its start and its end, so neither leaves the screen', () => {
    const before = at(-80);
    expect(before.scroll).toBe(0);
    expect(before.screenTop + 62 * 0.75).toBeCloseTo(before.page.top, 6);
    const after = at(5000 - SHOWS + 80);
    expect(after.scroll).toBeCloseTo(5000 - SHOWS, 6);
    expect(after.screenTop + 874 * 0.75).toBeCloseTo(after.page.bottom, 6);
  });

  it('takes a page shorter than the screen as a screen of it', () => {
    const s = at(0, 0.75, 300);
    expect(s.most).toBe(0);
    expect(s.page.bottom - s.page.top).toBeCloseTo(SHOWS * 0.75, 6);
    // Down from the strip's foot to the screen's.
    expect(s.page.bottom).toBeCloseTo(s.screenTop + 874 * 0.75, 6);
  });

  it('moves across with the page', () => {
    const left = at(0).page.left;
    const s = stageOf({
      view: { zoom: 1, offset: { x: 340, y: 0 } },
      canvas,
      clearance,
      body: phone,
      pageHeight: 900,
    });
    expect(s.page.left).toBe(340);
    expect(left).not.toBe(s.page.left);
    expect(s.page.top).toBe(LABEL_BAND);
  });

  it('fits the whole of every body in the room, both ways up, and never past 100%', () => {
    for (const frame of everyWay) {
      const body = shownBody(frame)!;
      const zoom = heldZoom({ body, roomWidth: 1100, canvasHeight: 900, clearance });
      expect(zoom).toBeLessThanOrEqual(1);
      const { reach, size } = body;
      expect((reach.left + size.width + reach.right) * zoom).toBeLessThanOrEqual(1100.01);
      const foot = heldTop(zoom, clearance, reach.top) + (size.height + reach.bottom) * zoom;
      expect(foot).toBeLessThanOrEqual(900 - STAND_FOOTROOM + 1);
      const edge = heldTop(zoom, clearance, reach.top) + (size.height + body.edge) * zoom;
      expect(edge).toBeLessThanOrEqual(900 - FOOTROOM + 1);
    }
    expect(heldZoom({ body: phone, roomWidth: 3000, canvasHeight: 3000, clearance })).toBe(1);
    expect(heldTop(1, 100, 15)).toBe(100 + HEADROOM + 15);
  });

  it('lets a body zoomed past the canvas bring the page’s last words into view', () => {
    const s = at(0, 2);
    expect(s.seen).toBeLessThan(SHOWS);
    expect(furthest(s, SHOWS)).toBeCloseTo(5000 - s.seen, 6);
    expect(s.lowestFoot).toBeCloseTo(900 - FOOTROOM - 15 * 2, 6);
  });
});

describe('the strip under the camera', () => {
  const STRIPS: Record<string, number> = {
    'iphone-17': 62,
    'iphone-17-pro-max': 62,
    'iphone-17e': 44,
    'iphone-duo-folded': 58,
    'pixel-10': 52,
    'fold7-folded': 48,
    'galaxy-s25': 43,
    'fold7-open': 46,
  };

  it('starts the page clear of the camera on every device upright, and at the screen’s top turned', () => {
    for (const frame of everyWay) {
      const body = shownBody(frame)!;
      const strip = frame.landscape ? 0 : (STRIPS[frame.device] ?? 0);
      expect([body.strip, body.view], frame.device).toEqual([strip, body.size.height - strip]);
      for (const zoom of [0.4, 1, 2]) {
        const s = at(0, zoom, 5000, body);
        expect(s.page.top).toBeCloseTo(s.screenTop + strip * zoom, 6);
        const camera = cameraInScreen(body.geometry);
        if (camera && !frame.landscape)
          expect(s.page.top).toBeGreaterThan(s.screenTop + (camera.y + camera.height) * zoom);
      }
    }
  });

  it('ends every page at the screen’s foot, a strip or none', () => {
    for (const frame of everyWay) {
      const body = shownBody(frame)!;
      const s = at(5000 - body.view, 0.3, 5000, body);
      expect(s.scroll, frame.device).toBeCloseTo(s.most, 6);
      expect(s.page.bottom).toBeCloseTo(s.screenTop + body.size.height * 0.3, 6);
      expect(screenful(s, body.view).at).toBe(screenful(s, body.view).of - 1);
    }
  });

  it('leaves the page’s place in the world the same on every device', () => {
    // The offset alone differs: the page's top is the same world point, so a pin or a cursor stays on its words.
    const world = everyWay.map((frame) => {
      const view = { zoom: 0.5, offset: { x: 10, y: -200 } };
      const s = stageOf({ view, canvas, clearance, body: shownBody(frame)!, pageHeight: 9000 });
      return [s.page.left, s.page.top];
    });
    expect(new Set(world.map(String)).size).toBe(1);
  });
});

describe('a press on the dimmed page', () => {
  const stage = { scroll: 1000, most: 4000, seen: 874, strip: 62 };

  it('does nothing for what was pressed on the screen', () => {
    expect(scrollToShow({ top: 900, height: 400 }, 1100, stage, 874)).toBeNull();
    // Nor for what had slid up under the camera, which is on the screen too.
    expect(scrollToShow({ top: 900, height: 400 }, 940, stage, 874)).toBeNull();
    expect(scrollToShow({ top: 900, height: 400 }, 937, stage, 874)).not.toBeNull();
  });

  it('brings what fits wholly on, by the shortest way', () => {
    expect(scrollToShow({ top: 2000, height: 300 }, 2100, stage, 874)).toBe(2300 + 24 - 874);
    expect(scrollToShow({ top: 500, height: 300 }, 600, stage, 874)).toBe(476);
    expect(scrollToShow({ top: 0, height: 70 }, 20, stage, 874)).toBe(0);
    expect(scrollToShow({ top: 4800, height: 74 }, 4850, stage, 874)).toBe(4000);
  });

  it('brings what is taller than the screen on where it was pressed', () => {
    const to = scrollToShow({ top: 1900, height: 2000 }, 2900, stage, 874)!;
    expect(to).toBe(2900 - 437);
    expect(scrollToShow({ top: 1900, height: 2000 }, 1910, stage, 874)).toBe(1900);
  });
});

describe('the screens of a long page', () => {
  it('counts them, and the last is the page’s end', () => {
    expect(screenful({ scroll: 0, most: 0 }, 800)).toEqual({ at: 0, of: 1 });
    expect(screenful({ scroll: 0, most: 1800 }, 800)).toEqual({ at: 0, of: 4 });
    expect(screenful({ scroll: 820, most: 1800 }, 800)).toEqual({ at: 1, of: 4 });
    expect(screenful({ scroll: 1700, most: 1800 }, 800)).toEqual({ at: 2, of: 4 });
    expect(screenful({ scroll: 1800, most: 1800 }, 800)).toEqual({ at: 3, of: 4 });
  });

  it('steps through every one and back, and onto a whole one from between', () => {
    const walk = (by: 1 | -1, from: number) => {
      const seen = [from];
      for (let i = 0; i < 6; i++) {
        const next = stepScroll({ scroll: seen.at(-1)!, most: 1800 }, 800, by);
        if (next === seen.at(-1)) break;
        seen.push(next);
      }
      return seen;
    };
    expect(walk(1, 0)).toEqual([0, 800, 1600, 1800]);
    expect(walk(-1, 1800)).toEqual([1800, 1600, 800, 0]);
    expect(stepScroll({ scroll: 1000, most: 1800 }, 800, 1)).toBe(1600);
    expect(stepScroll({ scroll: 1000, most: 1800 }, 800, -1)).toBe(800);
  });
});

describe('the dimming', () => {
  it('covers the page on the canvas, all but the selected section', () => {
    expect(dimStrips({ top: -500, bottom: 3000 }, 900, null)).toEqual([{ top: 0, height: 900 }]);
    expect(dimStrips({ top: 100, bottom: 700 }, 900, null)).toEqual([{ top: 100, height: 600 }]);
    expect(dimStrips({ top: -500, bottom: 3000 }, 900, { top: 50, bottom: 400 })).toEqual([
      { top: 0, height: 50 },
      { top: 400, height: 500 },
    ]);
    expect(dimStrips({ top: -500, bottom: 3000 }, 900, { top: -100, bottom: 1000 })).toEqual([]);
    // One scrolled out of sight takes nothing away.
    expect(dimStrips({ top: -500, bottom: 3000 }, 900, { top: -400, bottom: -100 })).toEqual([
      { top: 0, height: 900 },
    ]);
  });
});

it('knows what reaches under the camera as the page slides', () => {
  const camera = { x: 138, y: 14, width: 125, height: 37 };
  const words = { top: 620, left: 20, width: 360, height: 40 };
  expect(underCamera(words, camera, 0)).toBe(false);
  expect(underCamera(words, camera, 600)).toBe(true);
  expect(underCamera({ ...words, width: 80 }, camera, 600)).toBe(false);
});
