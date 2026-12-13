// More page layouts (docs/specs/007-editor/pages-mode.md "Layouts"): a team, a
// facts grid and an event poster. Same contract as page-layouts.ts: the page's
// content box in, uncoloured elements out, a tall page stacking and a wide one setting side by side.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';

// An avatar: a round image placeholder.
function avatar(k: Kit, x: number, y: number, d: number): Element {
  return { ...k.image(x, y, d, d), borderRadius: 'full', aspectLocked: true };
}

const TEAM = [
  ['Amara Okafor', 'Chief executive'],
  ['Tom Reyes', 'Engineering'],
  ['Lena Fischer', 'Design'],
  ['Sam Patel', 'Sales'],
  ['Mia Chen', 'Operations'],
  ['Jon Ade', 'Support'],
] as const;

function teamPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Meet the team', 'The people behind the work.');
  // Three across unless the page is clearly taller than wide (a square takes three).
  const cols = W >= H * 0.9 ? 3 : 2;
  const rows = TEAM.length / cols;
  const cellW = W / cols;
  const cellH = (H - head.top) / rows;
  const d = Math.min(cellW * 0.5, cellH - u * 17, u * 28);
  return [
    ...head.els,
    ...TEAM.flatMap(([name, role], i) => {
      const x = (i % cols) * cellW;
      const y = head.top + Math.floor(i / cols) * cellH;
      return [
        avatar(k, x + (cellW - d) / 2, y, d),
        k.text(x, y + d + u * 3, cellW, u * 7, name, {
          textSize: 'lg',
          textBold: true,
          textAlignX: 'center',
        }),
        k.text(x, y + d + u * 10, cellW, u * 6, role, { textAlignX: 'center' }),
      ];
    }),
  ];
}

const FACTS = [
  ['users', '12k', 'People reached'],
  ['trending-up', '+38%', 'Growth this year'],
  ['clock', '4 min', 'Average reply'],
  ['star', '4.9', 'Average rating'],
  ['heart', '96%', 'Would recommend'],
  ['award', '7', 'Awards won'],
] as const;

function factsGridPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'By the numbers', 'Six facts worth knowing.');
  // Three across unless the page is clearly taller than wide (a square takes three).
  const cols = W >= H * 0.9 ? 3 : 2;
  const rows = FACTS.length / cols;
  const gap = u * 4;
  const cardW = (W - gap * (cols - 1)) / cols;
  const cardH = (H - head.top - gap * (rows - 1)) / rows;
  const pad = u * 4;
  const icon = Math.min(u * 10, cardH * 0.22);
  const figureH = Math.min(cardH * 0.34, u * 18);
  return [
    ...head.els,
    ...FACTS.flatMap(([iconId, figure, caption], i) => {
      const x = (i % cols) * (cardW + gap);
      const y = head.top + Math.floor(i / cols) * (cardH + gap);
      return [
        k.shape('square', x, y, cardW, cardH, { borderRadius: 'lg', label: '' }),
        k.shape('icon', x + pad, y + pad, icon, icon, { iconId }),
        k.title(x + pad, y + pad + icon + u * 2, cardW - 2 * pad, figureH, figure),
        k.text(x + pad, y + pad + icon + figureH + u * 3, cardW - 2 * pad, u * 7, caption),
      ];
    }),
  ];
}

// The builders by id, for the catalogue in page-layouts.ts.
export const buildTeam = (b: LayoutBox) => teamPage(kit(b));
export const buildFactsGrid = (b: LayoutBox) => factsGridPage(kit(b));
