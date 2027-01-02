// The strip a phone keeps across the top of its screen for its camera and its own status bar (docs/specs/
// 004-interface-design/device-preview.md "The strip under the camera"): the page's own ground, and nothing else. Cut to
// the screen's corners, it goes up with the page, so the page slides through where it was.
import { memo } from 'react';
import type { DeviceBodyGeometry } from '@liveworkspace/design-model/device-body';

/** How far the strip laps over the page's top, in screen px: the page's edge falls part way through a pixel at most
 *  zooms, and would show as a faint line. */
const SEAM = 0.5;

export const ScreenStrip = memo(function ScreenStrip({
  geometry: { screen, radii },
  strip,
  scale,
  slid = 0,
  ground,
}: {
  geometry: DeviceBodyGeometry;
  /** Its height, in the device's own px. */
  strip: number;
  /** Screen px to one of the device's. */
  scale: number;
  /** How far the page has gone up through it, in the device's px. */
  slid?: number;
  /** A CSS `background` (page-ground.ts). */
  ground: string | null;
}) {
  return (
    <div
      aria-hidden
      data-device-strip=""
      className="pointer-events-none absolute overflow-hidden"
      style={{
        left: screen.x * scale,
        top: screen.y * scale,
        width: screen.width * scale,
        height: strip * scale + SEAM,
        borderRadius: `${radii[0] * scale}px ${radii[1] * scale}px 0 0`,
      }}
    >
      <div
        className="h-full"
        style={{
          background: ground ?? undefined,
          transform: slid > 0.01 ? `translateY(${-slid * scale}px)` : undefined,
        }}
      />
    </div>
  );
});
