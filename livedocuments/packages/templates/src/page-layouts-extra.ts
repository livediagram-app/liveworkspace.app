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

const DETAILS = [
  ['calendar', 'Saturday 14 November'],
  ['clock', '6pm until late'],
  ['flag', 'The Old Library, Market Street'],
] as const;

function eventPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const ctaH = u * 20;
  const titleW = k.wide ? W * 0.52 : W;
  const intro = [
    k.text(0, 0, titleW, u * 6, "YOU'RE INVITED", { textBold: true }),
    k.title(0, u * 7, titleW, u * 18, 'Summer Meetup'),
  ];
  const rows = (x: number, y: number, w: number, rowH: number) =>
    DETAILS.flatMap(([iconId, line], i) => {
      const ry = y + i * rowH;
      const icon = Math.min(u * 9, rowH * 0.7);
      return [
        k.shape('icon', x, ry, icon, icon, { iconId }),
        k.text(x + icon + u * 4, ry, w - icon - u * 4, icon, line, {
          textSize: 'lg',
          textAlignY: 'middle',
        }),
      ];
    });
  const cta = k.shape('banner', 0, H - ctaH, W, ctaH, {
    label: 'Save your spot',
    pageSubtitle: 'Reply by 1 November',
  });
  if (k.wide) {
    const imgX = W * 0.56;
    return [
      ...intro,
      ...rows(0, u * 30, titleW, (H - ctaH - u * 34) / DETAILS.length),
      k.image(imgX, 0, W - imgX, H - ctaH - u * 5),
      cta,
    ];
  }
  const imgY = u * 28;
  const imgH = (H - ctaH - imgY) * 0.5;
  const rowsY = imgY + imgH + u * 6;
  return [
    ...intro,
    k.image(0, imgY, W, imgH),
    ...rows(0, rowsY, W, (H - ctaH - u * 5 - rowsY) / DETAILS.length),
    cta,
  ];
}

// The builders by id, for the catalogue in page-layouts.ts.
export const buildTeam = (b: LayoutBox) => teamPage(kit(b));
export const buildChecklist = (b: LayoutBox) => checklistPage(kit(b));
export const buildEvent = (b: LayoutBox) => eventPage(kit(b));
