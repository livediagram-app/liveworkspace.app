// A slide's animated backgrounds (docs/specs/007-editor/pages-mode.md "Animated backgrounds"): the colours a motion
// paints its moving parts in. Pure: the exports' still frame reads it.
import { hexToRgb, mixHex, rgbToHex, pageIsDark, shade, tint } from '@livesites/design';

// What a motion's parts are painted with, and the seeds that place them: one copy for every product,
// @liveworkspace/page-background/motion-paint. The paint is worked out here, from this product's colours.
import type { MotionPaint } from '@liveworkspace/page-background/motion-paint';

/** The colours a motion layer paints in, from its gradient. */
export function motionPaint(fill: { from: string; to: string }): MotionPaint {
  const mid = mixHex(fill.from, fill.to, 0.5);
  const dark = pageIsDark({ background: { fill: { kind: 'solid', color: mid } } });
  return {
    a: fill.from,
    b: fill.to,
    hi: dark ? tint(mid, 0.72) : '#ffffff',
    lo: dark ? shade(mid, 0.45) : shade(mid, 0.18),
    strength: dark ? 1 : 0.7,
    warm: hueTurned(fill.to, -42, dark ? 0.62 : 0.55),
    cool: hueTurned(fill.to, 48, dark ? 0.6 : 0.55),
  };
}

/** A colour turned `degrees` round the hue wheel, at saturation 0.75 and lightness `lightness`. */
function hueTurned(color: string, degrees: number, lightness: number): string {
  const rgb = hexToRgb(color);
  if (!rgb) return color;
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h = (((h * 60 + degrees) % 360) + 360) % 360;
  const s = 0.75;
  const c = (1 - Math.abs(2 * lightness - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lightness - c / 2;
  const [r1, g1, b1] =
    h < 60
      ? [c, x, 0]
      : h < 120
        ? [x, c, 0]
        : h < 180
          ? [0, c, x]
          : h < 240
            ? [0, x, c]
            : h < 300
              ? [x, 0, c]
              : [c, 0, x];
  return rgbToHex({ r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 });
}
