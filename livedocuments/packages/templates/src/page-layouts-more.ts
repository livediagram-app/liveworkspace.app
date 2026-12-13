// Further page layouts (docs/specs/007-editor/pages-mode.md "Layouts"): a poster, a roadmap
// and a profile. Same contract as page-layouts.ts: the page's content box in, uncoloured elements out, a
// tall page stacking and a wide one setting side by side.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';

function poster(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const lines = (x: number, y: number, w: number) => [
    k.title(x, y, w, u * 16, 'Make it bold'),
    // The lead takes the room left above the footer, so the two never meet.
    k.text(
      x,
      y + u * 18,
      w,
      Math.max(u * 6, Math.min(u * 16, H - u * 8 - (y + u * 18))),
      'One line that makes people stop and look twice.',
      { textSize: 'lg' },
    ),
    k.text(x, H - u * 6, w, u * 6, 'livedocuments.app · 2026', { textBold: true }),
  ];
  if (k.wide) {
    const imgW = W * 0.55;
    return [k.image(0, 0, imgW, H), ...lines(imgW + u * 6, H * 0.3, W - imgW - u * 6)];
  }
  return [k.image(0, 0, W, H * 0.58), ...lines(0, H * 0.62, W)];
}

const ROADMAP = [
  ['Now', ['Faster sign-up', 'Dark mode', 'Team billing']],
  ['Next', ['Mobile app', 'Templates library', 'Single sign-on']],
  ['Later', ['Offline mode', 'Public API', 'Integrations']],
] as const;

function roadmap(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Roadmap', 'What we are working on, and what comes after.');
  const gap = u * 4;
  const colW = (W - gap * 2) / 3;
  const headerH = u * 12;
  const cardsTop = head.top + headerH + u * 4;
  const cardH = Math.min(u * 22, (H - cardsTop) / 3 - u * 4);
  return [
    ...head.els,
    ...ROADMAP.flatMap(([stage, items], c) => {
      const x = c * (colW + gap);
      return [
        k.shape('square', x, head.top, colW, headerH, {
          label: stage,
          textBold: true,
          textSize: 'lg',
          borderRadius: 'md',
        }),
        ...items.map((item, r) =>
          k.shape('square', x, cardsTop + r * (cardH + u * 4), colW, cardH, {
            label: item,
            borderRadius: 'md',
          }),
        ),
      ];
    }),
  ];
}

function profile(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const d = Math.min(u * 40, (k.wide ? H : W) * 0.4);
  const stats = (y: number, x = 0, w = W) =>
    k.shape('stat-row', x, y, w, u * 20, {
      borderRadius: 'md',
      stats: [
        { value: '12', caption: 'Years in design' },
        { value: '40+', caption: 'Products shipped' },
        { value: '3', caption: 'Countries' },
      ],
    });
  const bio = 'Two or three lines on who this person is, what they do and what they care about.';
  if (k.wide) {
    const x = d + u * 8;
    return [
      { ...k.image(0, (H - d) / 2, d, d), borderRadius: 'full', aspectLocked: true },
      k.title(x, H * 0.12, W - x, u * 14, 'Alex Morgan'),
      k.text(x, H * 0.12 + u * 15, W - x, u * 8, 'Head of Product, Acme', { textSize: 'lg' }),
      k.text(x, H * 0.12 + u * 26, W - x, u * 20, bio),
      stats(H - u * 20, x, W - x),
    ] as Element[];
  }
  return [
    { ...k.image((W - d) / 2, 0, d, d), borderRadius: 'full', aspectLocked: true },
    k.title(0, d + u * 6, W, u * 14, 'Alex Morgan'),
    k.text(0, d + u * 21, W, u * 8, 'Head of Product, Acme', { textSize: 'lg' }),
    k.text(0, d + u * 32, W, u * 24, bio, { textSize: 'lg' }),
    stats(H - u * 20),
  ] as Element[];
}

export const buildPoster = (b: LayoutBox) => poster(kit(b));
export const buildRoadmap = (b: LayoutBox) => roadmap(kit(b));
export const buildProfile = (b: LayoutBox) => profile(kit(b));
