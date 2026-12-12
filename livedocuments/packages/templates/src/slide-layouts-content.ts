// Full Image (Media) and Key Takeaway (Highlights) (docs/specs/007-editor/pages-mode.md "Slide layouts", "The other
// categories"), kept until their categories are rebuilt; the Content slides are slide-layouts-explain.ts. Pure
// builders on the slide kit, in units of the slide's height.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { bullets, card, eyebrow, slideType } from './slide-layout-kit';

/** A picture filling the slide, with a caption card over its lower left. */
export function fullImageSlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const cardW = Math.min(W * 0.58, u * 92);
  const cardH = u * 30;
  const x = u * 5;
  const y = H - cardH - u * 5;
  const pad = u * 5;
  return [
    k.image(0, 0, W, H),
    card(k, x, y, cardW, cardH),
    k.title(x + pad, y + pad, cardW - 2 * pad, u * 10, 'Where it all started'),
    k.text(
      x + pad,
      y + pad + u * 12,
      cardW - 2 * pad,
      cardH - 2 * pad - u * 12,
      'One line on what to notice in this picture.',
      slideType(k, 3.8),
    ),
  ];
}

/** The one thing to remember, large on a card, and three points that back it. */
export function takeawaySlide(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const cardW = W * 0.5;
  const pad = u * 7;
  const x = cardW + u * 8;
  const w = W - x;
  return [
    card(k, 0, 0, cardW, H),
    eyebrow(k, pad, pad, cardW - 2 * pad, 'KEY TAKEAWAY'),
    k.text(
      pad,
      pad + u * 14,
      cardW - 2 * pad,
      H - 2 * pad - u * 14,
      'Small teams that ship weekly learn four times faster.',
      {
        ...slideType(k, 7),
        textBold: true,
      },
    ),
    k.text(x, H * 0.12, w, u * 9, 'Why we think so', { ...slideType(k, 5), textBold: true }),
    ...bullets(
      k,
      x,
      H * 0.12 + u * 13,
      w,
      H * 0.88 - u * 13,
      [
        'Feedback arrives in days, not quarters',
        'Smaller bets mean cheaper mistakes',
        'Momentum keeps the team close',
      ],
      4,
    ),
  ];
}
