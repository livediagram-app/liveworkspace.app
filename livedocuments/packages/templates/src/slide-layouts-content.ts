// Full Image (Media) and Key Takeaway (Highlights) (docs/specs/007-editor/pages-mode.md "Slide layouts", "The other
// categories"), kept until their categories are rebuilt; the Content slides are slide-layouts-explain.ts. Pure
// builders on the slide kit, in units of the slide's height.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { card, slideType } from './slide-layout-kit';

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
