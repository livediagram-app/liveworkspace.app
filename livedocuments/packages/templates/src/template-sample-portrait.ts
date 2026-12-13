// A template's sample portrait (template-builders-layout-decks.ts): a picture frame drawn from shapes, since a
// template carries no picture bytes of its own.
import type { Element } from '@livedocuments/document';
import { kit } from './page-layout-kit';

// The sample portrait's own colours, as a picture's are (the layout gallery's sample sky): a sky-blue backdrop and
// the head and shoulders of a person in near white, the familiar avatar, the same on any theme and page.
const PORTRAIT_BACKDROP = '#7cb9f2';
const PORTRAIT_FIGURE = '#f1f7fe';
// In a round frame (Team) the figure sits inside the disc: this share of its width in from each side, and this share
// of its height up from its foot, where the disc narrows.
const ROUND_PORTRAIT_INSET = 0.16;
const ROUND_PORTRAIT_LIFT = 0.08;

/** A picture frame drawn as a portrait from shapes: its box as a rounded backdrop (a disc for a round frame), a head,
 *  and shoulders at its foot, the figure centred and kept inside the frame whatever its shape. */
export function samplePortrait(frame: {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius?: string;
}): Element[] {
  const k = kit({ x: frame.x, y: frame.y, width: frame.width, height: frame.height });
  const round = frame.borderRadius === 'full';
  // A round frame keeps the figure inside the disc: inset from its sides and lifted off its foot.
  const inset = round ? frame.width * ROUND_PORTRAIT_INSET : 0;
  const w = frame.width - 2 * inset;
  const h = frame.height - (round ? frame.height * ROUND_PORTRAIT_LIFT : 0);
  const head = Math.min(w * 0.36, h * 0.24);
  const shouldersW = Math.min(w * 0.74, head * 2.2);
  const shouldersH = Math.min(h * 0.24, head * 0.95);
  const plain = { label: '', strokeColor: 'transparent', strokeWidth: 'none' as const };
  return [
    k.shape(round ? 'circle' : 'square', 0, 0, frame.width, frame.height, {
      ...plain,
      fillColor: PORTRAIT_BACKDROP,
      ...(round ? {} : { borderRadius: 'lg' as const }),
    }),
    k.shape('circle', inset + (w - head) / 2, h - shouldersH - head * 1.1, head, head, {
      ...plain,
      fillColor: PORTRAIT_FIGURE,
    }),
    k.shape('square', inset + (w - shouldersW) / 2, h - shouldersH, shouldersW, shouldersH, {
      ...plain,
      fillColor: PORTRAIT_FIGURE,
      borderRadius: 'full',
    }),
  ];
}
