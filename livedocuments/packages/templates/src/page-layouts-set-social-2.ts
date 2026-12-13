// Social posts, part one (docs/specs/007-editor/pages-mode.md "Layouts"): a carousel's cover. Same contract as
// page-layouts.ts: the page's content box in, uncoloured elements out. Built first for Square, Portrait post (4:5) and
// Story (9:16) pages, a tall page stacking one big message down the page and a wide one setting it beside its arrow.
import type { Element } from '@livedocuments/document';
import type { Kit, LayoutBox } from './page-layout-kit';
import { iconDisc } from './page-layout-parts';
import {
  big,
  bigH,
  socialKit,
  handleRow,
  pill,
  pillW,
  spread,
  titleStack,
} from './page-layouts-set-social-parts';

// The handle row's height and the gap a column's parts keep, in units.
const FOOT = 9;
const GAP = 5;
// A page not much taller than wide (a square) keeps its parts closer, so its pictures keep room.
const COMPACT_GAP = 3.5;
const gapOf = (k: Kit) => k.u * (!k.wide && k.box.height < k.box.width * 1.15 ? COMPACT_GAP : GAP);

const centred = { textAlignX: 'center' } as const;

// --- Carousel Cover -------------------------------------------------------------------------

const HOOK_TALL = ['7 habits', 'of calm,', 'focused', 'teams'] as const;
const HOOK_WIDE = ['7 habits of', 'calm, focused', 'teams'] as const;
const HOOK_SUB = 'Number 4 changed how we run every meeting.';

function carouselCover(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const gap = u * GAP;
  const topH = u * FOOT;
  const kickerH = bigH(k, 4.2);
  // The handle on the left, which slide this is on the right.
  const count = '1 / 7';
  const countW = pillW(k, count, 'lg');
  const top = [...handleRow(k, 0, topH), pill(k, W - countW, 0, countW, topH, count, 'lg')];
  const kicker = (x: number, y: number, w: number) =>
    k.text(x, y, w, kickerH, 'SAVE THIS FOR LATER', { ...big(k, 4.2), textBold: true });
  if (k.wide) {
    // The hook across the left, a big swipe cue on the right.
    const colW = W * 0.68;
    const subH = bigH(k, 4.6, 2);
    const room = H - topH - kickerH - subH - gap * 4;
    const hook = titleStack(k, 0, 0, colW, room, HOOK_WIDE);
    const ys = spread(0, H, [topH, kickerH, hook.h, subH], gap);
    const d = Math.min(W - colW - u * 10, H * 0.4);
    const discX = W - d;
    const discY = topH + (H - topH - d - bigH(k, 4.6)) / 2;
    return [
      ...top,
      kicker(0, ys[1]!, colW),
      ...titleStack(k, 0, ys[2]!, colW, room, HOOK_WIDE).els,
      k.text(0, H - subH, colW, subH, HOOK_SUB, big(k, 4.6)),
      ...iconDisc(k, discX, discY, d, 'arrow-right').els,
      k.text(discX, discY + d + u * 2, d, bigH(k, 4.6), 'Swipe', {
        ...big(k, 4.6),
        textBold: true,
        ...centred,
      }),
    ];
  }
  // Tall: the hook as big as the page allows, a line that teases the inside, and a swipe
  // cue at the foot pointing on.
  const lines = H > W * 1.15 ? HOOK_TALL : HOOK_WIDE;
  const subH = bigH(k, 4.8, 2);
  const cueD = u * 14;
  const tight = gapOf(k);
  const room = H - topH - kickerH - subH - cueD - tight * 4;
  const hook = titleStack(k, 0, 0, W, room, lines);
  const ys = spread(0, H, [topH, kickerH, hook.h, subH, cueD], tight);
  const cueW = W * 0.5;
  return [
    ...top,
    kicker(0, ys[1]!, W),
    ...titleStack(k, 0, ys[2]!, W, room, lines).els,
    k.text(0, ys[3]!, W * 0.9, subH, HOOK_SUB, big(k, 4.8)),
    k.text(W - cueD - u * 4 - cueW, H - cueD, cueW, cueD, 'Swipe for all 7', {
      ...big(k, 4.8),
      textBold: true,
      textAlignX: 'right',
      textAlignY: 'middle',
    }),
    ...iconDisc(k, W - cueD, H - cueD, cueD, 'arrow-right').els,
  ];
}

export const buildCarouselCover = (b: LayoutBox) => carouselCover(socialKit(b));
