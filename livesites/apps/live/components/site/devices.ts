// The devices the canvas draws a page on (docs/specs/004-interface-design/device-preview.md): each a CSS size in
// portrait, the breakpoint its width falls in, and what a frame is drawn at for a device, its orientation and a
// custom size. Pure: the selector, the canvas, the keys and the store read it.
import { BREAKPOINT_MAX_WIDTH, type Breakpoint } from '@livesites/design/site';

/** What a device's glyph draws. */
export type DeviceKind = 'monitor' | 'laptop' | 'tablet' | 'phone' | 'foldable';

export type Device = {
  id: string;
  label: string;
  /** CSS px, portrait (a monitor's are its only orientation). */
  width: number;
  height: number;
  kind: DeviceKind;
  /** Whether it turns: a monitor or a laptop does not. */
  turns: boolean;
};

/** Every device, sources in device-preview.md "The devices". The menu sorts each band widest first. */
export const DEVICES: readonly Device[] = [
  { id: 'ultrawide', label: 'Ultrawide', width: 2560, height: 1080, kind: 'monitor', turns: false },
  {
    id: 'widescreen',
    label: 'Widescreen',
    width: 1920,
    height: 1080,
    kind: 'monitor',
    turns: false,
  },
  { id: 'desktop', label: 'Desktop', width: 1440, height: 900, kind: 'monitor', turns: false },
  { id: 'laptop', label: 'Laptop', width: 1280, height: 800, kind: 'laptop', turns: false },
  {
    id: 'ipad-pro-13',
    label: 'iPad Pro 13″',
    width: 1032,
    height: 1376,
    kind: 'tablet',
    turns: true,
  },
  {
    id: 'ipad-pro-11',
    label: 'iPad Pro 11″',
    width: 834,
    height: 1210,
    kind: 'tablet',
    turns: true,
  },
  { id: 'ipad', label: 'iPad', width: 820, height: 1180, kind: 'tablet', turns: true },
  {
    id: 'fold7-open',
    label: 'Galaxy Z Fold7, Open',
    width: 750,
    height: 832,
    kind: 'foldable',
    turns: true,
  },
  { id: 'ipad-mini', label: 'iPad mini', width: 744, height: 1133, kind: 'tablet', turns: true },
  {
    id: 'iphone-duo-open',
    label: 'iPhone Duo, Open',
    width: 669,
    height: 951,
    kind: 'foldable',
    turns: true,
  },
  {
    id: 'iphone-duo-folded',
    label: 'iPhone Duo, Folded',
    width: 466,
    height: 678,
    kind: 'phone',
    turns: true,
  },
  {
    id: 'iphone-17-pro-max',
    label: 'iPhone 17 Pro Max',
    width: 440,
    height: 956,
    kind: 'phone',
    turns: true,
  },
  { id: 'pixel-10', label: 'Pixel 10', width: 412, height: 924, kind: 'phone', turns: true },
  {
    id: 'fold7-folded',
    label: 'Galaxy Z Fold7, Folded',
    width: 411,
    height: 960,
    kind: 'phone',
    turns: true,
  },
  { id: 'iphone-17', label: 'iPhone 17', width: 402, height: 874, kind: 'phone', turns: true },
  { id: 'iphone-17e', label: 'iPhone 17e', width: 390, height: 844, kind: 'phone', turns: true },
  { id: 'iphone-se', label: 'iPhone SE', width: 375, height: 667, kind: 'phone', turns: true },
  { id: 'galaxy-s25', label: 'Galaxy S25', width: 360, height: 780, kind: 'phone', turns: true },
];

export const CUSTOM_DEVICE = 'custom';

/** The device each breakpoint's key (1, 2, 3) and Show command shows: the breakpoints' own widths. */
export const DEFAULT_DEVICE: Readonly<Record<Breakpoint, string>> = {
  desktop: 'desktop',
  tablet: 'ipad-pro-11',
  phone: 'iphone-17',
};

/** A custom size's bounds, CSS px: a small phone to a 4K monitor's width, and a tall page's first screen. */
export const CUSTOM_LIMITS = {
  minWidth: 320,
  maxWidth: 3840,
  minHeight: 320,
  maxHeight: 4000,
} as const;

/** What the frame shows: a device (or Custom with its size), and whether turned to landscape. */
export type FrameDevice = {
  device: string;
  landscape: boolean;
  custom: { width: number; height: number };
};

export const DEFAULT_FRAME: FrameDevice = {
  device: DEFAULT_DEVICE.desktop,
  landscape: false,
  custom: { width: 1100, height: 800 },
};

export const deviceById = (id: string): Device | undefined => DEVICES.find((d) => d.id === id);

/** The breakpoint a page `width` CSS px wide is laid out at (the container queries' own thresholds). */
export function breakpointOfWidth(width: number): Breakpoint {
  if (width <= BREAKPOINT_MAX_WIDTH.phone) return 'phone';
  if (width <= BREAKPOINT_MAX_WIDTH.tablet) return 'tablet';
  return 'desktop';
}

const clamp = (n: number, lo: number, hi: number) =>
  Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : lo;

/** A custom size kept within CUSTOM_LIMITS. */
export function clampCustom(size: { width: number; height: number }): {
  width: number;
  height: number;
} {
  return {
    width: clamp(size.width, CUSTOM_LIMITS.minWidth, CUSTOM_LIMITS.maxWidth),
    height: clamp(size.height, CUSTOM_LIMITS.minHeight, CUSTOM_LIMITS.maxHeight),
  };
}

/** A device's size at an orientation: a device that does not turn keeps its own. */
export function deviceSize(d: Device, landscape: boolean): { width: number; height: number } {
  return landscape && d.turns
    ? { width: d.height, height: d.width }
    : { width: d.width, height: d.height };
}

/** The CSS size the frame is drawn at. An unknown device reads as Desktop. */
export function frameSize(f: FrameDevice): { width: number; height: number } {
  if (f.device === CUSTOM_DEVICE) return clampCustom(f.custom);
  const d = deviceById(f.device) ?? deviceById(DEFAULT_DEVICE.desktop)!;
  return deviceSize(d, f.landscape);
}

export const frameBreakpoint = (f: FrameDevice): Breakpoint =>
  breakpointOfWidth(frameSize(f).width);

/** The device's name as the frame's line and the selector say it. */
export function frameDeviceLabel(f: FrameDevice): string {
  if (f.device === CUSTOM_DEVICE) return 'Custom';
  return deviceById(f.device)?.label ?? 'Desktop';
}

/** The devices in a breakpoint's band at an orientation, widest first. */
export function devicesIn(bp: Breakpoint, landscape: boolean): Device[] {
  return DEVICES.filter((d) => breakpointOfWidth(deviceSize(d, landscape).width) === bp).sort(
    (a, b) => deviceSize(b, landscape).width - deviceSize(a, landscape).width,
  );
}

/** The frame a breakpoint's key shows: its default device in portrait. */
export function defaultFrameFor(bp: Breakpoint, from: FrameDevice): FrameDevice {
  return { ...from, device: DEFAULT_DEVICE[bp], landscape: false };
}

/** A stored frame, read defensively: an old remembered breakpoint ('desktop', 'tablet', 'phone') reads as its
 *  default device; anything unreadable as null. */
export function parseFrame(raw: string | null): FrameDevice | null {
  if (!raw) return null;
  if (raw === 'desktop' || raw === 'tablet' || raw === 'phone')
    return { ...DEFAULT_FRAME, device: DEFAULT_DEVICE[raw] };
  try {
    const v = JSON.parse(raw) as Partial<FrameDevice> | null;
    if (!v || typeof v !== 'object' || typeof v.device !== 'string') return null;
    if (v.device !== CUSTOM_DEVICE && !deviceById(v.device)) return null;
    const c = v.custom && typeof v.custom === 'object' ? v.custom : DEFAULT_FRAME.custom;
    return {
      device: v.device,
      landscape: v.landscape === true,
      custom: clampCustom({ width: Number(c.width), height: Number(c.height) }),
    };
  } catch {
    return null;
  }
}
