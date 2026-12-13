// The Covers set's print fronts (docs/specs/007-editor/pages-mode.md "Layouts"): a magazine
// cover. Same contract as
// page-layouts.ts: the page's content box in, uncoloured elements out, a tall page stacking and a
// wide one setting side by side.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import { slideType } from './slide-layout-kit';
import { fitted, hairline, headline, kicker } from './page-layouts-set-covers-parts';

// A masthead's tracking, in em.
const MASTHEAD_TRACKING = 0.12;

const COVER_LINES = [
  ['12 streets', 'that put people before cars'],
  ['Car-free cities', 'Do they work outside Paris?'],
  ['Plus', 'Night buses and pocket parks'],
] as const;

// A cover line's least room, in units.
const COVER_LINE_H = 15;

// The magazine's cover lines down a column: a bold kicker over its line, room for the kicker to take two lines.
function coverLines(k: Kit, x: number, y: number, w: number, h: number): Element[] {
  const { u } = k;
  // A square page is the largest in pixels for its units: its two lines are set in units, a bold line over a
  // quieter one, each pair the same height so the gaps between them match.
  if (k.box.height < k.box.width * 1.15 && !k.wide) {
    const rowH = h / 2;
    return COVER_LINES.slice(0, 2).flatMap(([lead, line], i) => {
      const ry = y + i * rowH;
      return [
        k.text(x, ry, w, u * 6, lead, { ...slideType(k, 4.2), textBold: true }),
        k.text(x, ry + u * 6.5, w, rowH - u * 8, line, slideType(k, 3.2)),
      ];
    });
  }
  // As many as get a row of COVER_LINE_H units each: three on most pages.
  const n = Math.max(1, Math.min(COVER_LINES.length, Math.floor(h / (u * COVER_LINE_H))));
  const rowH = h / n;
  return COVER_LINES.slice(0, n).flatMap(([lead, line], i) => {
    const ry = y + i * rowH;
    return [
      k.text(x, ry, w, u * 10, lead, { textSize: 'lg', textBold: true }),
      k.text(x, ry + u * 11, w, Math.max(u * 7, rowH - u * 12), line, {
        textSize: rowH > u * 30 ? 'lg' : 'md',
      }),
    ];
  });
}

function magazineCover(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const story = 'The quiet revolution in how cities move';
  const mastH = Math.min(W * 0.3, H * 0.2);
  const stripY = mastH + u * 2;
  const strip = [
    hairline(k, 0, stripY, W),
    kicker(k, 0, stripY + u * 1.5, W * 0.7, 'Issue 14 · Winter 2026'),
    kicker(k, W * 0.7, stripY + u * 1.5, W * 0.3, '£6.50', { textAlignX: 'right' }),
    hairline(k, 0, stripY + u * 8, W),
  ];
  const bodyY = stripY + u * 13;
  const masthead = fitted(k, 0, 0, W, mastH, 'ORBIT', 'center', MASTHEAD_TRACKING);
  if (k.wide) {
    const storyW = W * 0.3;
    const linesW = W * 0.24;
    const imgX = storyW + u * 6;
    const imgW = W - storyW - linesW - u * 12;
    const bodyH = H - bodyY;
    return [
      masthead,
      ...strip,
      kicker(k, 0, bodyY, storyW, 'Cover story'),
      headline(k, 0, bodyY + u * 7, storyW, bodyH * 0.55, story, 4),
      k.text(
        0,
        bodyY + u * 9 + bodyH * 0.55,
        storyW,
        bodyH * 0.45 - u * 9,
        'Inside the cities quietly rebuilding their streets.',
        {
          textSize: 'lg',
        },
      ),
      k.image(imgX, bodyY, imgW, bodyH),
      ...coverLines(k, W - linesW, bodyY, linesW, bodyH),
    ];
  }
  // Tall: the picture beside the cover lines, the cover story across the foot.
  const storyH = Math.min(u * 26, H * 0.2);
  const storyY = H - storyH;
  const bodyH = storyY - u * 12 - bodyY;
  const linesW = W * 0.4;
  return [
    masthead,
    ...strip,
    ...coverLines(k, 0, bodyY, linesW, bodyH),
    k.image(linesW + u * 5, bodyY, W - linesW - u * 5, bodyH),
    kicker(k, 0, storyY - u * 7, W, 'Cover story'),
    headline(k, 0, storyY, W, storyH, story, 2),
  ];
}

export const buildMagazineCover = (b: LayoutBox) => magazineCover(kit(b));
