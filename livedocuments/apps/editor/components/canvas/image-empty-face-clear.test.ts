import { describe, expect, it } from 'vitest';
import {
  imageFaceRect,
  layOutPages,
  newSlidePage,
  SLIDE_PAGE_SIZE_IDS,
  type Element,
} from '@livedocuments/document';
import { buildPageLayout, SLIDE_LAYOUTS } from '@livedocuments/templates';
import { imageEmptyFaceSize } from '@liveworkspace/workbench/components/canvas/image-placeholder-look';

// docs/specs/009-elements/images.md "Placeholder rendering" (Work Tracker 1732): a freshly placed layout's empty
// frames show their face (No image yet and its Select Image button) where it can be seen and pressed. Whatever a
// layout lays over a frame (a scrim panel and its headline, a caption strip, a label pill), nothing drawn above the
// frame covers the face, so a press on Select Image reaches the button, not the words on top.
type Rect = { x: number; y: number; width: number; height: number };

const overlaps = (a: Rect, b: Rect) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 0.5 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 0.5;

/** Where an empty frame's face lands on the page, as ImageEmptyFace draws it for an Editor: centred in its part. */
function faceOn(el: Element & { type: 'image' }): Rect {
  const at = imageFaceRect(el.emptyFaceArea, el.width, el.height);
  const size = imageEmptyFaceSize(at.width, at.height, {
    canPick: true,
    round: el.borderRadius === 'full',
  });
  return {
    x: el.x + at.x + (at.width - size.width) / 2,
    y: el.y + at.y + (at.height - size.height) / 2,
    width: size.width,
    height: size.height,
  };
}

describe('an empty frame’s face on a placed slide layout', () => {
  for (const size of SLIDE_PAGE_SIZE_IDS) {
    const [page] = layOutPages([newSlidePage('s', size)]);
    for (const layout of SLIDE_LAYOUTS) {
      const els = buildPageLayout(layout.id, page!);
      if (!els.some((el) => el.type === 'image' && !el.imageId)) continue;
      it(`stays clear of what ${layout.id} lays over it on a ${size} slide`, () => {
        els.forEach((el, i) => {
          if (el.type !== 'image' || el.imageId) return;
          const face = faceOn(el);
          // The face fits its frame.
          expect(face.x).toBeGreaterThanOrEqual(el.x - 0.5);
          expect(face.y).toBeGreaterThanOrEqual(el.y - 0.5);
          expect(face.x + face.width).toBeLessThanOrEqual(el.x + el.width + 0.5);
          expect(face.y + face.height).toBeLessThanOrEqual(el.y + el.height + 0.5);
          // Nothing drawn above the frame covers it.
          const above = els.slice(i + 1).filter((o) => o.type !== 'arrow' && overlaps(face, o));
          expect(
            above.map((o) => `${o.type} ${'label' in o ? (o.label ?? '') : ''}`.trim()),
            `${el.id}`,
          ).toEqual([]);
        });
      });
    }
  }
});
