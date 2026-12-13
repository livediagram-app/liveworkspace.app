// The Explainers diagram layouts (docs/specs/007-editor/pages-mode.md "Layouts"): Anatomy (an
// image whose parts leader lines name). (How It Works was removed with the old Steps layouts, Work Tracker 1745.) Same contract as page-layouts.ts:
// the page's content box in, uncoloured elements out, laid out in proportions of the box.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import { explainerHeading, leader, sizeToFit } from './page-layouts-set-explainers-parts';

// Each part: its name, a note, and where its marker sits on the image (shares of the image's
// width), top to bottom down each side.
const PARTS_LEFT = [
  ['Headline', 'Says what you do in eight words.', 0.3],
  ['Main button', 'One button, one clear verb.', 0.24],
  ['Benefits', 'Three outcomes, not ten features.', 0.34],
] as const;
const PARTS_RIGHT = [
  ['Hero image', 'The product, in real use.', 0.7],
  ['Social proof', 'A real customer, in their words.', 0.76],
  ['Footer', 'Pricing, answers and a second ask.', 0.66],
] as const;

function anatomy(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = explainerHeading(
    k,
    'Anatomy of a landing page',
    'Six parts that turn a visit into a sign-up.',
  );
  const top = head.top;
  // The image down the middle, a column of labels either side reading in towards it.
  const imgW = k.wide ? Math.min(W * 0.34, (H - top) * 0.8) : W * 0.3;
  const imgX = (W - imgW) / 2;
  const gap = u * 4;
  const colW = imgX - gap;
  const dot = u * 2.4;
  const mark = Math.min(u * 4.5, imgW * 0.1);
  const textW = colW - dot - u * 3;
  const nameSize = sizeToFit(
    textW,
    [...PARTS_LEFT, ...PARTS_RIGHT].map(([n]) => n),
  );
  const nameH = nameSize === 'lg' ? u * 7 : u * 5.5;
  const noteH = u * 13;
  const rowH = (H - top) / PARTS_LEFT.length;
  const els: Element[] = [...head.els, k.image(imgX, top, imgW, H - top)];
  const side = (parts: typeof PARTS_LEFT | typeof PARTS_RIGHT, left: boolean) =>
    parts.forEach(([name, note, at], i) => {
      const y = top + i * rowH + Math.max(0, (rowH - nameH - noteH) / 2);
      const lineY = y + nameH / 2;
      const align = left ? 'right' : 'left';
      const textX = left ? 0 : imgX + imgW + gap + dot + u * 3;
      const end = k.shape(
        'circle',
        left ? colW - dot : imgX + imgW + gap,
        lineY - dot / 2,
        dot,
        dot,
        {
          label: '',
        },
      );
      const spot = k.shape('circle', imgX + imgW * at - mark / 2, lineY - mark / 2, mark, mark, {
        label: '',
      });
      els.push(
        k.text(textX, y, textW, nameH, name, {
          textSize: nameSize,
          textBold: true,
          textAlignX: align,
          textAlignY: 'middle',
        }),
        k.text(textX, y + nameH + u, textW, noteH, note, { textAlignX: align }),
        end,
        spot,
        left ? leader(end.id, 'e', spot.id, 'w') : leader(spot.id, 'e', end.id, 'w'),
      );
    });
  side(PARTS_LEFT, true);
  side(PARTS_RIGHT, false);
  return els;
}

export const buildAnatomy = (b: LayoutBox) => anatomy(kit(b));
