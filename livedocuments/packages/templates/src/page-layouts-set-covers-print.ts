// The Covers set's print fronts (docs/specs/007-editor/pages-mode.md "Layouts"): a magazine
// cover and a certificate. Same contract as
// page-layouts.ts: the page's content box in, uncoloured elements out, a tall page stacking and a
// wide one setting side by side.
import type { Element } from '@livedocuments/document';
import { kit, type Kit, type LayoutBox } from './page-layout-kit';
import { iconDisc } from './page-layout-parts';
import { slideType } from './slide-layout-kit';
import {
  doubleFrame,
  fitted,
  hairline,
  headline,
  kicker,
  KICKER_H,
} from './page-layouts-set-covers-parts';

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

// A certificate taller than this many times its width stacks its seal over its signatures.
const CERT_TALL_RATIO = 1.3;

function certificate(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  // Set as a landscape certificate unless the page is clearly taller than wide.
  const wide = k.wide || H < W * CERT_TALL_RATIO;
  const pad = u * 10;
  const innerW = W - 2 * pad;
  const cx = W / 2;
  const centred = { textAlignX: 'center' } as const;
  const reason =
    'For leading the Riverside clean-up and planting 1,200 trees with forty volunteers in 2026.';
  const seal = Math.min(u * 20, H * 0.16);
  // Wide: the two signatures either side of the seal. Tall: the seal on its own, the signatures
  // side by side under it.
  const sigW = wide ? Math.min(innerW * 0.34, u * 50) : (innerW - u * 6) / 2;
  const sigH = u * 16;
  const sigY = H - pad - sigH;
  const sealY = wide ? H - pad - seal : sigY - u * 4 - seal;
  // The heading: one tracked line when wide; "Certificate" set large over "of achievement" when tall.
  const headH = wide ? u * 7 : Math.min(u * 14, H * 0.1) + u * 7;
  const nameH = Math.min(u * 20, H * 0.15);
  const reasonH = wide ? u * 14 : u * 20;
  const blockH = headH + u * 4 + u * 7 + u * 3 + nameH + u * 6 + reasonH;
  const room = sealY - pad - u * 4;
  const y = pad + Math.max(0, (room - blockH) / 2);
  const presentedY = y + headH + u * 4;
  const nameY = presentedY + u * 10;
  const heading: Element[] = wide
    ? [kicker(k, pad, y, innerW, 'Certificate of achievement', { ...centred, textSize: 'lg' })]
    : [
        fitted(k, pad, y, innerW, headH - u * 7, 'CERTIFICATE', 'center', 0.08),
        kicker(k, pad, y + headH - u * KICKER_H, innerW, 'of achievement', centred),
      ];
  const signature = (x: number, name: string, role: string): Element[] => [
    k.text(x, sigY, sigW, u * 7, name, {
      textSize: 'lg',
      textItalic: true,
      ...centred,
      textAlignY: 'bottom',
    }),
    hairline(k, x, sigY + u * 8.5, sigW),
    k.text(x, sigY + u * 10, sigW, u * 6, role, { ...centred, textAlignY: 'middle' }),
  ];
  const sigInset = wide ? u * 4 : 0;
  return [
    ...doubleFrame(k),
    ...heading,
    k.text(pad, presentedY, innerW, u * 7, 'This is proudly presented to', {
      textSize: 'lg',
      textItalic: true,
      ...centred,
      textAlignY: 'middle',
    }),
    fitted(k, pad, nameY, innerW, nameH, 'Amara Okafor', 'center'),
    k.text(
      pad + (wide ? innerW * 0.08 : 0),
      nameY + nameH + u * 6,
      wide ? innerW * 0.84 : innerW,
      reasonH,
      reason,
      { textSize: 'lg', ...centred },
    ),
    ...signature(pad + sigInset, 'Sam Patel', 'Programme director'),
    ...iconDisc(k, cx - seal / 2, sealY, seal, 'award').els,
    ...signature(W - pad - sigInset - sigW, '14 Nov 2026', 'Date'),
  ];
}

export const buildMagazineCover = (b: LayoutBox) => magazineCover(kit(b));
export const buildCertificate = (b: LayoutBox) => certificate(kit(b));
