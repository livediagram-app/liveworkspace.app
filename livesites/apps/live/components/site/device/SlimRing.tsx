'use client';
// The ring round the page on a phone's own editor (docs/specs/004-interface-design/device-preview.md "On a phone's
// editor"): 10 px on screen whatever the device, inside the 12 px the canvas keeps at each side, the whole of a page
// as long as it is. Part of the page's own layer, so it moves with it, and no stand, base or camera.
import { useAppearance } from '@livesites/ui';
import { BODY_METALS, bodyShadow } from '@liveworkspace/design-model/device-body-finish';
import type { ShownBody } from './shown-body';

export const SLIM_RING = 10;
const METAL = 3;

export function SlimRing({ body, zoom }: { body: ShownBody; zoom: number }) {
  const { appearance } = useAppearance();
  const finish = appearance === 'dark' ? 'graphite' : 'silver';
  const m = BODY_METALS[finish];
  const px = (n: number) => `${n / zoom}px`;
  const round = (out: number) =>
    body.geometry.radii.map((r) => `${Math.max(r, 4) + out / zoom}px`).join(' ');
  return (
    <div
      aria-hidden
      data-device-ring=""
      className="pointer-events-none absolute"
      style={{
        inset: px(-SLIM_RING),
        borderRadius: round(SLIM_RING),
        border: `${px(METAL)} solid ${m.mid}`,
        boxShadow: `0 0 0 ${px(0.8)} ${m.line}, ${bodyShadow(finish)}`,
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          borderRadius: round(SLIM_RING - METAL),
          border: `${px(SLIM_RING - METAL)} solid #0b0d10`,
          boxShadow: `0 0 0 ${px(0.6)} ${m.highlight}`,
        }}
      />
    </div>
  );
}
