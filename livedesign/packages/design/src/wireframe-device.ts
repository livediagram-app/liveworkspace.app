// The shared wireframe devices, and how the page panel offers them.
import {
  type DeviceGeometry,
  WIREFRAME_DEVICES,
  type WireframeDeviceClass,
  type WireframeDeviceId,
  type WireframeFrameLook,
} from '@liveworkspace/design-model/wireframe-device';
import type { Rect } from '@liveworkspace/design-model/wireframe-frame-paint';

export * from '@liveworkspace/design-model/wireframe-device';

export const WIREFRAME_FRAME_LOOKS: readonly WireframeFrameLook[] = [
  'theme',
  'dark',
  'light',
  'outline',
];

export const WIREFRAME_FRAME_LOOK_LABEL: Record<WireframeFrameLook, string> = {
  theme: 'Theme',
  dark: 'Dark',
  light: 'Light',
  outline: 'Outline',
};

export const WIREFRAME_DEVICE_IDS = Object.keys(WIREFRAME_DEVICES) as WireframeDeviceId[];

// The device tiles' groups, in order (the Device popover, Choose a Device).
export const WIREFRAME_DEVICE_GROUPS: readonly {
  deviceClass: WireframeDeviceClass;
  label: string;
  devices: readonly WireframeDeviceId[];
}[] = [
  { deviceClass: 'phone', label: 'Phones', devices: ['iphone', 'iphone-duo', 'android'] },
  { deviceClass: 'tablet', label: 'Tablets', devices: ['ipad', 'android-tablet'] },
  { deviceClass: 'computer', label: 'Computers', devices: ['laptop', 'desktop', 'browser'] },
  { deviceClass: 'watch', label: 'Watch', devices: ['watch'] },
];

// The gutter each side of the safe area, by class (docs/specs/007-editor/wireframe-pages.md
// "The screen"): the room a screen's content keeps from its edges.
export const WIREFRAME_GUTTER: Record<WireframeDeviceClass, number> = {
  phone: 16,
  tablet: 24,
  computer: 32,
  // A watch face's corners are deep: its content keeps further in.
  watch: 12,
};

/** The screen's safe area: the screen less the system bars (while shown) and the class's gutter,
 *  from the page's top-left. */
export function deviceSafeArea(g: DeviceGeometry, systemBars: boolean): Rect {
  const gutter = WIREFRAME_GUTTER[WIREFRAME_DEVICES[g.device].deviceClass];
  const b = systemBars ? g.bars : { top: 0, right: 0, bottom: 0, left: 0 };
  // A turned phone's camera side is kept clear with or without the bars: the camera is always there.
  const camera = g.landscape ? g.bars.left : 0;
  const left = Math.max(b.left, camera) + gutter;
  const top = b.top + gutter;
  return {
    x: g.screen.x + left,
    y: g.screen.y + top,
    width: Math.max(0, g.screen.width - left - b.right - gutter),
    height: Math.max(0, g.screen.height - top - b.bottom - gutter),
  };
}
