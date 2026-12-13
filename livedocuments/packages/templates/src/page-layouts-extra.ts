// More page layouts (docs/specs/007-editor/pages-mode.md "Layouts"): a team, a
// checklist and an event poster. Same contract as page-layouts.ts: the page's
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

const CHECKS = [
  ['Agree the date and the goal', true],
  ['Write the announcement', true],
  ['Design the page', true],
  ['Test with five real people', false],
  ['Brief the support team', false],
  ['Hit publish', false],
] as const;

// Each item a row at page type size: a ticked circle when done, an empty ring when not.
function checklistPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Launch checklist', 'Everything to tick off before the big day.');
  const barH = u * 5;
  const listH = H - head.top - barH - u * 14;
  const rowH = Math.min(u * 20, listH / CHECKS.length);
  const mark = Math.min(u * 9, rowH * 0.6);
  const done = CHECKS.filter(([, d]) => d).length;
  return [
    ...head.els,
    ...CHECKS.flatMap(([line, isDone], i) => {
      const y = head.top + i * rowH;
      return [
        isDone
          ? k.shape('icon', 0, y, mark, mark, { iconId: 'check-circle' })
          : k.shape('circle', mark * 0.08, y + mark * 0.08, mark * 0.84, mark * 0.84, {
              label: '',
            }),
        k.text(mark + u * 5, y, W - mark - u * 5, mark, line, {
          textSize: 'lg',
          textAlignY: 'middle',
        }),
      ];
    }),
    k.text(0, H - barH - u * 8, W, u * 6, `${done} of ${CHECKS.length} done`, { textBold: true }),
    k.shape('progress-bar', 0, H - barH, W, barH, {
      progress: Math.round((done / CHECKS.length) * 100),
    }),
  ];
}

export const buildTeam = (b: LayoutBox) => teamPage(kit(b));
export const buildChecklist = (b: LayoutBox) => checklistPage(kit(b));
