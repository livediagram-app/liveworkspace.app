import { describe, expect, it } from 'vitest';
import {
  CUSTOM_DEVICE,
  DEFAULT_FRAME,
  DEVICES,
  frameBreakpoint,
  frameSize,
  type FrameDevice,
} from '../devices';
import { PREVIEW_ROOM, previewFrameFor, previewOffers, previewView } from './preview-device';

const on = (device: string, landscape = false): FrameDevice => ({
  ...DEFAULT_FRAME,
  device,
  landscape,
});
const CAMERA_IN_SCREEN = new Set([
  'iphone-17',
  'iphone-17-pro-max',
  'iphone-17e',
  'iphone-duo-folded',
  'pixel-10',
  'fold7-folded',
  'galaxy-s25',
  'fold7-open',
]);
const desk = { width: 1440, height: 900 };
const pocket = { width: 390, height: 844 };
const view = (frame: FrameDevice, o: Partial<Parameters<typeof previewView>[0]> = {}) =>
  previewView({ frame, full: false, phone: false, window: desk, ...o });

describe('previewView', () => {
  it('draws every device at its exact screen, whole in the window and never enlarged', () => {
    for (const d of DEVICES)
      for (const landscape of [false, true]) {
        const frame = on(d.id, landscape);
        const v = view(frame);
        const size = frameSize(frame);
        const { reach, strip } = v.body!;
        // The width is the device's whatever its strip, so the layout and the breakpoint are.
        expect({ width: v.width, height: v.height! + strip }, d.id).toEqual(size);
        expect(v.shown, d.id).toBe(frameBreakpoint(frame));
        expect(strip > 0, d.id).toBe(!landscape && CAMERA_IN_SCREEN.has(d.id));
        expect(v.scale).toBeLessThanOrEqual(1);
        expect((v.width! + reach.left + reach.right) * v.scale).toBeLessThanOrEqual(
          desk.width - 2 * PREVIEW_ROOM.side + 0.01,
        );
        expect((size.height + reach.top + reach.bottom) * v.scale).toBeLessThanOrEqual(
          desk.height - PREVIEW_ROOM.top - PREVIEW_ROOM.bottom + 0.01,
        );
      }
    expect(view(on('iphone-se'), { window: { width: 3000, height: 3000 } }).scale).toBe(1);
  });

  it('has no body at Custom, on a phone or across the full window', () => {
    const custom = { ...on(CUSTOM_DEVICE), custom: { width: 1100, height: 800 } };
    expect(view(custom)).toMatchObject({ width: 1100, height: null, body: null, scale: 1 });
    // One the window can't hold is the whole window, and the bar says whose layout that is.
    expect(view(custom, { window: { width: 900, height: 800 } })).toMatchObject({
      width: null,
      shown: 'tablet',
    });
    expect(view(on('iphone-17'), { phone: true, window: pocket })).toMatchObject({
      width: null,
      body: null,
      shown: 'phone',
    });
    expect(view(on('iphone-17'), { full: true })).toMatchObject({
      width: null,
      body: null,
      shown: 'desktop',
    });
  });

  it('holds what was picked until the window is measured', () => {
    expect(view(on('ipad'), { window: { width: 0, height: 0 } })).toMatchObject({
      width: 820,
      scale: 1,
      shown: 'tablet',
    });
  });
});

describe('the bar’s three', () => {
  it('show the device picked in its own breakpoint, and the others’ defaults', () => {
    expect(previewFrameFor('phone', on('iphone-se')).device).toBe('iphone-se');
    expect(previewFrameFor('tablet', on('iphone-se')).device).toBe('ipad-pro-11');
    expect(previewFrameFor('desktop', on('iphone-se')).device).toBe('desktop');
  });

  it('are all offered where a body can be scaled, and on a phone only its own', () => {
    const bands = ['desktop', 'tablet', 'phone'] as const;
    const small = { width: 700, height: 500 };
    expect(bands.map((b) => previewOffers(b, on('iphone-17'), small, false))).toEqual([
      true,
      true,
      true,
    ]);
    expect(bands.map((b) => previewOffers(b, on('iphone-17'), pocket, true))).toEqual([
      false,
      false,
      true,
    ]);
  });
});
