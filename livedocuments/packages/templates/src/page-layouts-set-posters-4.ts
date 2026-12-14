// Posters layouts, part three (docs/specs/007-editor/pages-mode.md "Layouts"): a travel
// poster. Pure builders on the shared kit: the page's content
// box in, uncoloured elements out, a tall page stacking and a squarer or wide one side by side.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import { faceClear } from './slide-layout-kit';
import {
  centredTitle,
  column,
  eyebrow,
  fitTitle,
  hairline,
  isSplit,
} from './page-layouts-set-posters-kit';

const centre = { textAlignX: 'center' } as const;

const TRAVEL_FACTS = [
  ['sun', '300', 'sunny days'],
  ['map-pin', '7', 'hills to climb'],
  ['clock', '2h 40', 'from London'],
] as const;

// The destination's three facts: across in a row, or (`down`) one under another, each an icon
// beside its figure, the caption under the figure.
function travelFacts(k: Kit, x: number, y: number, w: number, h: number, down = false) {
  const { u } = k;
  const n = TRAVEL_FACTS.length;
  const cw = down ? w : w / n;
  const ch = down ? h / n : h;
  const icon = Math.min(u * 8, ch * 0.4);
  const figH = Math.min(u * 11, ch * 0.5);
  return TRAVEL_FACTS.flatMap(([iconId, figure, caption], i): Element[] => {
    const cx = x + (down ? 0 : i * cw);
    const cy = y + (down ? i * ch : 0);
    const tx = cx + icon + u * 3;
    const tw = cw - icon - u * 4;
    return [
      k.shape('icon', cx, cy + (figH - icon) / 2, icon, icon, { iconId }),
      fitTitle(k, tx, cy, tw, figH, figure),
      k.text(
        tx,
        cy + figH,
        tw,
        Math.max(u * 5, ch - figH),
        caption,
        down && ch >= u * 12 ? { textSize: 'lg' } : {},
      ),
    ];
  });
}

// The offer as a round stamp: a disc with the fare set large, laid over the photo's corner.
function fareStamp(k: Kit, x: number, y: number, d: number): Element[] {
  return [
    k.shape('circle', x, y, d, d, { label: '' }),
    eyebrow(k, x, y + d * 0.2, d, 'FLY FROM', { ...centre, letterSpacing: 0.15 }),
    centredTitle(k, x + d * 0.15, y + d * 0.36, d * 0.7, d * 0.36, '£79'),
  ];
}

// The foot: a hairline, where to book on the left and by when on the right.
function travelFoot(k: Kit, x: number, y: number, w: number): Element[] {
  const { u } = k;
  const site = 'skyway.com/lisbon';
  const by = 'Book by 31 January';
  // A narrow column stacks the two; a wide one sets them at either end.
  if (w < u * 80) {
    return [
      hairline(k, x, y, w, u * 0.8),
      k.text(x, y + u * 3, w, u * 6, site, { textBold: true, textSize: 'lg' }),
      k.text(x, y + u * 10, w, u * 6, by, { textSize: 'lg' }),
    ];
  }
  return [
    hairline(k, x, y, w, u * 0.8),
    k.text(x, y + u * 3, w * 0.6, u * 6, site, { textBold: true, textSize: 'lg' }),
    k.text(x + w * 0.4, y + u * 3, w * 0.6, u * 6, by, { textSize: 'lg', textAlignX: 'right' }),
  ];
}

function travel(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const footH = u * 10;
  if (isSplit(k)) {
    // The name across the top, the photo down the left with the stamp on its corner, the line
    // and the facts down the right, the foot under them.
    const titleH = u * 20;
    const top = u * 6 + titleH + u * 5;
    const imgW = W * 0.56;
    const rightX = imgW + u * 8;
    const rightW = W - rightX;
    const d = Math.min(u * 30, (H - top) * 0.45);
    return [
      eyebrow(k, 0, 0, W, 'VISIT'),
      fitTitle(k, 0, u * 6, W, titleH, 'LISBON'),
      // The empty frame's face (No image yet, Select Image) held above the stamp, so the stamp never covers it.
      faceClear(k, k.image(0, top, imgW, H - top), 0, top, imgW, H - top - d - u * 5),
      ...fareStamp(k, imgW - d * 0.8, H - d - u * 3, d),
      ...column(
        top,
        H - top,
        [
          {
            h: u * 12,
            draw: (y, h) => [
              k.text(rightX, y, rightW, h, 'Seven hills, one ocean and endless light', {
                textSize: 'lg',
              }),
            ],
          },
          {
            h: u * 30,
            grow: 1,
            max: u * 48,
            draw: (y, h) => travelFacts(k, rightX, y, rightW, h, true),
          },
          { h: rightW < u * 80 ? u * 17 : footH, draw: (y) => travelFoot(k, rightX, y, rightW) },
        ],
        u * 5,
      ),
    ];
  }
  const d = Math.min(u * 30, W * 0.3);
  let stamp: Element[] = [];
  const body = column(
    0,
    H,
    [
      {
        h: u * 30,
        grow: 1,
        draw: (y, h) => {
          stamp = fareStamp(k, W - d - u * 4, y + h - d * 0.6, d);
          return [faceClear(k, k.image(0, y, W, h), 0, y, W, h - d * 0.6 - u * 2)];
        },
      },
      { h: u * 6, gap: u * 5, draw: (y) => [eyebrow(k, 0, y, W - d, 'VISIT')] },
      {
        h: u * 20,
        grow: 0.25,
        max: u * 28,
        gap: u * 1,
        draw: (y, h) => [fitTitle(k, 0, y, W - d - u * 8, h, 'LISBON')],
      },
      {
        h: u * 7,
        gap: u * 1,
        draw: (y, h) => [
          k.text(0, y, W, h, 'Seven hills, one ocean and endless light', { textSize: 'lg' }),
        ],
      },
      { h: u * 18, gap: u * 6, draw: (y, h) => travelFacts(k, 0, y, W, h) },
      { h: footH, gap: u * 5, draw: (y) => travelFoot(k, 0, y, W) },
    ],
    u * 4,
  );
  return [...body, ...stamp];
}

export const buildTravel = (b: LayoutBox) => travel(kit(b));
