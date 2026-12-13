// Social posts, part two (docs/specs/007-editor/pages-mode.md "Layouts"): a
// behind-the-scenes mosaic and a giveaway. Same contract as page-layouts.ts:
// the page's content box in, uncoloured elements out, built first for Square, Portrait post (4:5)
// and Story (9:16) pages, a tall page stacking and a wide one setting the picture beside the words.
import type { Element } from '@livedocuments/document';
import type { Kit, LayoutBox } from './page-layout-kit';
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

const FOOT = 9;
const GAP = 5;
// A page not much taller than wide (a square) keeps its parts closer, so its pictures keep room.
const COMPACT_GAP = 3.5;
const isSquare = (k: Kit) => !k.wide && k.box.height < k.box.width * 1.15;
const centred = { textAlignX: 'center' } as const;

// A filled disc with a word or figure set large in it, centred: a price, "VS", "WIN".
function badge(k: Kit, kind: 'circle' | 'star', x: number, y: number, d: number, word: string) {
  // A star's body is smaller than its box, so its word sits in a smaller middle.
  const inner = kind === 'star' ? d * 0.36 : d * 0.66;
  const h = inner * 0.62;
  return [
    k.shape(kind, x, y, d, d, { label: '' }),
    ...titleStack(k, x + (d - inner) / 2, y + (d - h) / 2, inner, h, [word], 'center').els,
  ];
}

// --- Behind the Scenes ----------------------------------------------------------------------

const BTS_TAG = 'BEHIND THE SCENES';
const BTS_TITLE = ['How a tote', 'gets made'] as const;
const BTS_STEPS = ['Cutting', 'Stitching', 'Packing'] as const;
const BTS_LINE = 'Three people, one workshop in Leeds, about two hours a bag.';

function behindTheScenes(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const gap = u * GAP;
  const footH = u * FOOT;
  const tagH = u * 8;
  const chipH = u * 9;
  // A photo with its step named on a chip in its lower left corner.
  const photo = (x: number, y: number, w: number, h: number, i: number) => {
    const label = `${i + 1}. ${BTS_STEPS[i]}`;
    return [
      k.image(x, y, w, h),
      pill(k, x + u * 3, y + h - chipH - u * 3, Math.min(pillW(k, label), w - u * 6), chipH, label),
    ];
  };
  if (k.wide) {
    // The title down the left, the photos as a mosaic on the right: one large, two stacked.
    const colW = W * 0.34;
    const bottom = H - footH - gap;
    const title = titleStack(k, 0, 0, colW, bottom * 0.4, BTS_TITLE);
    const lineH = bigH(k, 4.2, 3);
    const blockH = tagH + u * 4 + title.h + u * 4 + lineH;
    const y = Math.max(0, (bottom - blockH) / 2);
    const gx = colW + u * 8;
    const gw = W - gx;
    const bigW = (gw - u * 3) * 0.56;
    const smallW = gw - bigW - u * 3;
    const smallH = (H - u * 3) / 2;
    return [
      pill(k, 0, y, pillW(k, BTS_TAG), tagH, BTS_TAG),
      ...titleStack(k, 0, y + tagH + u * 4, colW, bottom * 0.4, BTS_TITLE).els,
      k.text(0, y + tagH + title.h + u * 8, colW, lineH, BTS_LINE, big(k, 4.2)),
      ...photo(gx, 0, bigW, H, 0),
      ...photo(gx + bigW + u * 3, 0, smallW, smallH, 1),
      ...photo(gx + bigW + u * 3, smallH + u * 3, smallW, smallH, 2),
      ...handleRow(k, H - footH, footH, undefined, 0, colW),
    ];
  }
  // Tall: the tag and title, a line, the photos as a mosaic (one across the top, two below) and
  // the handle at the foot. A square page keeps the title smaller and skips the line, so the
  // photos keep their room.
  const square = H < W * 1.15;
  const lineH = square ? 0 : bigH(k, 4.4, 2);
  const titleMax = square ? u * 17 : u * 26;
  const title = titleStack(k, 0, 0, W, titleMax, BTS_TITLE);
  const gridY = tagH + u * 3 + title.h + (square ? 0 : u * 2 + lineH) + gap;
  const gridH = H - gridY - footH - gap;
  const bigH2 = (gridH - u * 3) * 0.58;
  const smallH = gridH - bigH2 - u * 3;
  const smallW = (W - u * 3) / 2;
  return [
    pill(k, 0, 0, pillW(k, BTS_TAG), tagH, BTS_TAG),
    ...titleStack(k, 0, tagH + u * 3, W, titleMax, BTS_TITLE).els,
    ...(square ? [] : [k.text(0, tagH + u * 5 + title.h, W, lineH, BTS_LINE, big(k, 4.4))]),
    ...photo(0, gridY, W, bigH2, 0),
    ...photo(0, gridY + bigH2 + u * 3, smallW, smallH, 1),
    ...photo(smallW + u * 3, gridY + bigH2 + u * 3, smallW, smallH, 2),
    ...handleRow(k, H - footH, footH, { iconId: 'eye', label: 'Full story in bio' }),
  ];
}

// --- Giveaway -------------------------------------------------------------------------------

const PRIZE = 'Win a weekend for two in the Lake District';
const ENTER = ['Follow @northwind', 'Like this post', 'Tag a friend'] as const;
const TERMS = 'Ends Friday 21 November, 6pm. UK only. Full terms in bio.';

function giveaway(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const gap = u * GAP;
  const howH = bigH(k, 4.4);
  const termsH = Math.max(u * 6, 30);
  const disc = u * 10;
  const star = (x: number, y: number, d: number) => badge(k, 'star', x, y, d, 'WIN');
  const how = (x: number, y: number, w: number, align: 'left' | 'center') =>
    k.text(x, y, w, howH, 'How to enter', {
      ...big(k, 4.4),
      textBold: true,
      textAlignX: align,
    });
  const step = (x: number, y: number, i: number) =>
    // A Step number (docs/specs/009-elements/step-number.md) in the theme's accent.
    k.shape('step', x, y, disc, disc, { label: `${i + 1}`, textBold: true, chipLook: 'solid' });
  if (k.wide) {
    // The offer and how to enter down the left, the prize on the right with its star.
    const colW = W * 0.46;
    const prizeH = bigH(k, 4.6, 2);
    const rowH = Math.max(disc, bigH(k, 4));
    const title = titleStack(k, 0, 0, colW, H * 0.24, ['GIVEAWAY']);
    const stepsH = ENTER.length * rowH + (ENTER.length - 1) * u * 3;
    const ys = spread(0, H, [title.h, prizeH, howH, stepsH, termsH], gap);
    const imgX = W * 0.52;
    const d = Math.min((W - imgX) * 0.36, H * 0.34);
    return [
      ...titleStack(k, 0, ys[0]!, colW, H * 0.24, ['GIVEAWAY']).els,
      k.text(0, ys[1]!, colW, prizeH, PRIZE, big(k, 4.6)),
      how(0, ys[2]!, colW, 'left'),
      ...ENTER.flatMap((line, i) => {
        const y = ys[3]! + i * (rowH + u * 3);
        return [
          step(0, y + (rowH - disc) / 2, i),
          k.text(disc + u * 4, y, colW - disc - u * 4, rowH, line, {
            ...big(k, 4),
            textAlignY: 'middle',
          }),
        ];
      }),
      k.text(0, H - termsH, colW, termsH, TERMS, { textAlignY: 'middle' }),
      k.image(imgX, 0, W - imgX, H),
      ...star(W - d - u * 3, u * 3, d),
    ];
  }
  // Tall: the word, the prize, its picture with a star on it, three steps across, the small print.
  const sq = isSquare(k);
  const tight = sq ? u * COMPACT_GAP : gap;
  const prizeH = bigH(k, 4.6, sq ? 1 : 2);
  const titleMax = sq ? u * 14 : u * 22;
  const title = titleStack(k, 0, 0, W, titleMax, ['GIVEAWAY'], 'center');
  const stepH = disc + u * 2 + bigH(k, 3.6, 2);
  const imgH = H - title.h - prizeH - howH - stepH - termsH - tight * 5 - u * 2;
  const ys = spread(0, H, [title.h, prizeH, imgH, howH, stepH, termsH], tight);
  const d = Math.min(W * 0.32, imgH * 0.6);
  const colW = W / 3;
  return [
    ...titleStack(k, 0, ys[0]!, W, titleMax, ['GIVEAWAY'], 'center').els,
    k.text(W * 0.05, ys[1]!, W * 0.9, prizeH, PRIZE, { ...big(k, 4.6), ...centred }),
    k.image(0, ys[2]!, W, imgH),
    ...star(W - d - u * 3, ys[2]! + u * 3, d),
    how(0, ys[3]!, W, 'center'),
    ...ENTER.flatMap((line, i) => [
      step(i * colW + (colW - disc) / 2, ys[4]!, i),
      k.text(i * colW + u, ys[4]! + disc + u * 2, colW - u * 2, bigH(k, 3.6, 2), line, {
        ...big(k, 3.6),
        ...centred,
      }),
    ]),
    k.text(0, H - termsH, W, termsH, TERMS, { ...centred, textAlignY: 'middle' }),
  ];
}

export const buildBehindTheScenes = (b: LayoutBox) => behindTheScenes(socialKit(b));
export const buildGiveaway = (b: LayoutBox) => giveaway(socialKit(b));
