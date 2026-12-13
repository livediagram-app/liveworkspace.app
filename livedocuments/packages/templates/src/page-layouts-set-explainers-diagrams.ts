// The Explainers diagram layouts (docs/specs/007-editor/pages-mode.md "Layouts"): How It Works (an image with numbered hotspots and their
// key). Same contract as page-layouts.ts:
// the page's content box in, uncoloured elements out, laid out in proportions of the box.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import { sourceLine } from './page-layout-parts';
import { explainerHeading, FOOT } from './page-layouts-set-explainers-parts';

// The heat pump's loop, in order, and where each step's hotspot sits on the image (shares of its
// width and height).
const HEAT_STEPS = [
  ['Absorb', 'A fan draws outdoor air over the coil. Even at -10°C, it holds heat.', 0.2, 0.32],
  ['Compress', 'The compressor squeezes the refrigerant, lifting it to about 50°C.', 0.4, 0.74],
  ['Release', 'The hot refrigerant warms the water that runs to your radiators.', 0.8, 0.38],
  ['Expand', 'A valve drops the pressure, the refrigerant chills, and round it goes.', 0.58, 0.2],
] as const;

function howItWorks(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = explainerHeading(
    k,
    'How a heat pump works',
    'It moves heat from outdoor air, indoors.',
  );
  const top = head.top;
  const bottom = H - u * FOOT;
  // The image, a numbered hotspot on it for each step.
  const image = (x: number, y: number, w: number, h: number) => {
    const m = Math.min(u * 9, w * 0.13, h * 0.2);
    return [
      k.image(x, y, w, h),
      ...HEAT_STEPS.map(([, , ax, ay], i) =>
        // Step numbers (docs/specs/009-elements/step-number.md) marking the picture.
        k.shape('step', x + w * ax - m / 2, y + h * ay - m / 2, m, m, {
          label: `${i + 1}`,
          textBold: true,
          chipLook: 'solid',
        }),
      ),
    ];
  };
  // The key: a numbered disc, the step's name and its note, the steps in `cols` columns.
  const key = (x: number, y: number, w: number, h: number, cols: number) => {
    const gapX = u * 5;
    const cellW = (w - gapX * (cols - 1)) / cols;
    const rows = HEAT_STEPS.length / cols;
    const cellH = h / rows;
    const d = Math.min(u * 8, cellH * 0.38);
    return HEAT_STEPS.flatMap(([name, note], i) => {
      const cx = x + (i % cols) * (cellW + gapX);
      const cy = y + Math.floor(i / cols) * cellH;
      const tx = cx + d + u * 4;
      return [
        k.shape('step', cx, cy, d, d, { label: `${i + 1}`, textBold: true, chipLook: 'solid' }),
        k.text(tx, cy, cx + cellW - tx, d, name, {
          textSize: 'lg',
          textBold: true,
          textAlignY: 'middle',
        }),
        k.text(tx, cy + d + u, cx + cellW - tx, cellH - d - u * 2, note),
      ];
    });
  };
  // The one figure that sells it: heat out for electricity in.
  const figure = (x: number, y: number, w: number, h: number) => [
    k.title(x, y, w * 0.3, h, '3x'),
    k.text(x + w * 0.34, y, w * 0.66, h, 'the heat out, for each unit of electricity in', {
      textSize: 'lg',
      textAlignY: 'middle',
    }),
  ];
  const source = sourceLine(k, 'Source: say whose test figures these are, and when.');
  const figH = u * 14;
  // Side by side unless the page is clearly taller than wide: the image over the figure on the
  // left, the key down the right.
  if (W >= H * 0.77) {
    const imgW = W * 0.48;
    const colX = imgW + u * 6;
    const imgH = bottom - top - figH - u * 4;
    return [
      ...head.els,
      ...image(0, top, imgW, imgH),
      ...figure(0, top + imgH + u * 4, imgW, figH),
      ...key(colX, top, W - colX, bottom - top, 1),
      source,
    ];
  }
  // Tall: the image across the top, the key two by two under it, the figure at the foot.
  const keyH = Math.min(u * 56, (bottom - top) * 0.46);
  const figY = bottom - figH;
  const keyY = figY - u * 5 - keyH;
  return [
    ...head.els,
    ...image(0, top, W, keyY - u * 5 - top),
    ...key(0, keyY, W, keyH, 2),
    ...figure(0, figY, W, figH),
    source,
  ];
}

// The hub idea and the six that make it up: an icon, a name and a note each.
export const buildHowItWorks = (b: LayoutBox) => howItWorks(kit(b));
