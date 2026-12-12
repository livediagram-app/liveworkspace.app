// Slide copies of infographic layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Work Tracker 1728): the
// slide catalogue's own builders for its Steps and Time layouts, copied from the infographic ones they began as so each
// mode owns its layouts and a change to one never moves the other. Each stays until its category's card rebuilds it.
import { createPinnedArrow, type Element, type ShapeElement } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox, verticalSteps } from './page-layout-kit';
import { iconDisc, SOURCE_H, sourceLine } from './page-layout-parts';

const STEPS = [
  ['Plan', 'Agree the goal and who it is for.'],
  ['Build', 'Make the smallest thing that works.'],
  ['Launch', 'Put it in front of real people.'],
  ['Learn', 'Measure what happened, then go again.'],
] as const;

function process(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const head = heading(k, 'How it works', 'Four steps from idea to impact.');
  if (!k.wide) return [...head.els, ...verticalSteps(k, head.top, STEPS, (i) => `${i + 1}`)];
  const procH = u * 22;
  const colW = W / STEPS.length;
  return [
    ...head.els,
    k.shape('process', 0, head.top, W, procH, { processSteps: STEPS.map(([name]) => name) }),
    ...STEPS.map(([, note], i) =>
      k.text(i * colW + u, head.top + procH + u * 4, colW - u * 2, u * 24, note, {
        textAlignX: 'center',
      }),
    ),
    k.callout(0, k.box.height - u * 20, W, u * 20, {
      pageTitle: 'Why it works',
      label: 'Small steps, real feedback, and a loop that never stops.',
      textSize: 'md',
    }),
  ];
}

const MILESTONES = [
  ['2022', 'Founded', 'Two people and a spare room.'],
  ['2023', 'First customer', 'A local bakery, still with us.'],
  ['2024', 'Series A', 'Funding to build the team.'],
  ['2025', 'Went global', 'Customers in 48 countries.'],
  ['2026', 'What is next', 'Say where you are heading.'],
] as const;

function timeline(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const head = heading(k, 'Our journey', 'From a spare room to 48 countries.');
  if (!k.wide) {
    return [
      ...head.els,
      ...verticalSteps(
        k,
        head.top,
        MILESTONES.map(([, name, note]) => [name, note] as const),
        (i) => MILESTONES[i]![0],
        'md',
      ),
    ];
  }
  // One Timeline (docs/specs/009-elements/concept-graphics.md "Timeline"): each milestone's name, and its year as its
  // when, taking turns above and below the spine, in the room between the heading and the stats.
  const statsTop = k.box.height - u * 20;
  return [
    ...head.els,
    k.shape('timeline-rail', 0, head.top, W, Math.max(u * 30, statsTop - u * 4 - head.top), {
      conceptRows: MILESTONES.map(([year, name]) => ({ label: name, note: year })),
    }),
    k.shape('stat-row', 0, k.box.height - u * 20, W, u * 20, {
      borderRadius: 'md',
      stats: [
        { value: '4', caption: 'Years' },
        { value: '48', caption: 'Countries' },
        { value: '120', caption: 'People' },
      ],
    }),
  ];
}

// The room a source line takes at the page's foot, with the gap above it.
const FOOT = SOURCE_H + 4;

// Round the loop clockwise from the top left: a disc each, its icon, a name and a note.
const STAGES = [
  ['search', 'Notice', 'Spot what is not working.'],
  ['edit', 'Plan', 'Pick one change to try.'],
  ['zap', 'Act', 'Make the change, small.'],
  ['bar-chart', 'Check', 'Measure what happened.'],
] as const;

function cycle(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  // A page clearly taller than wide has room for a lead line; a square or wide one keeps the
  // height for the loop.
  const tall = H > W * 1.2;
  const head = tall
    ? heading(k, 'The improvement loop', 'Four stages, round and round.')
    : heading(k, 'The improvement loop');
  const nameH = u * 8;
  const noteH = u * 12;
  const textH = nameH + noteH;
  const roomH = H - head.top;
  // Side by side unless clearly taller than wide: the discs a compact square in the middle, each
  // stage's words out to its side. Tall: the words above the top discs and below the bottom ones.
  const beside = W >= H * 0.9;
  // Beside, the loop stays compact so the words either side keep their width; stacked, the loop
  // spans the page's halves and may run taller than wide on a long page.
  const d = beside
    ? Math.min(u * 22, roomH * 0.32, W * 0.19)
    : Math.min(W * 0.28, (roomH - 2 * textH - u * 14) / 2);
  const gapX = beside ? Math.min(d * 0.7, roomH - 2 * d) : W / 2 - d;
  const gapY = beside ? gapX : Math.min(gapX * 1.6, roomH - 2 * textH - u * 6 - 2 * d);
  const loopW = 2 * d + gapX;
  const loopH = 2 * d + gapY;
  const loopX = (W - loopW) / 2;
  const loopY = beside
    ? head.top + (roomH - loopH) / 2
    : head.top + (roomH - loopH - 2 * textH - u * 6) / 2 + textH + u * 3;
  // The discs: top left, top right, bottom right, bottom left.
  const at = [
    [loopX, loopY],
    [loopX + d + gapX, loopY],
    [loopX + d + gapX, loopY + d + gapY],
    [loopX, loopY + d + gapY],
  ] as const;
  const discs: ShapeElement[] = [];
  const els: Element[] = [];
  STAGES.forEach(([iconId, name, note], i) => {
    const [x, y] = at[i]!;
    const { disc, els: discEls } = iconDisc(k, x, y, d, iconId);
    discs.push(disc);
    els.push(...discEls);
    const left = i === 0 || i === 3;
    const top = i < 2;
    if (beside) {
      // Out to the side, level with the disc and reading away from the loop.
      const tw = loopX - u * 6;
      const tx = left ? 0 : loopX + loopW + u * 6;
      const ty = y + d / 2 - textH / 2;
      const align = left ? 'right' : 'left';
      els.push(
        k.text(tx, ty, tw, nameH, name, { textSize: 'lg', textBold: true, textAlignX: align }),
        k.text(tx, ty + nameH, tw, noteH, note, { textAlignX: align }),
      );
    } else {
      // Centred over a top disc or under a bottom one, across its half of the page.
      const tx = left ? 0 : W / 2;
      const ty = top ? y - u * 3 - textH : y + d + u * 3;
      const c = { textAlignX: 'center' } as const;
      els.push(
        k.text(tx, ty, W / 2, nameH, name, { textSize: 'lg', textBold: true, ...c }),
        k.text(tx + u * 2, ty + nameH, W / 2 - u * 4, noteH, note, c),
      );
    }
  });
  // The loop's middle: a turning arrow, sized to the gap between the discs.
  const mid = Math.min(gapX, gapY) * 0.6;
  const arrows = [
    createPinnedArrow(discs[0]!.id, 'e', discs[1]!.id, 'w'),
    createPinnedArrow(discs[1]!.id, 's', discs[2]!.id, 'n'),
    createPinnedArrow(discs[2]!.id, 'w', discs[3]!.id, 'e'),
    createPinnedArrow(discs[3]!.id, 'n', discs[0]!.id, 's'),
  ];
  return [
    ...head.els,
    ...els,
    k.shape('icon', W / 2 - mid / 2, loopY + loopH / 2 - mid / 2, mid, mid, {
      iconId: 'refresh-cw',
    }),
    ...arrows,
  ];
}

const FUNNEL = [
  ['Visited', '48,000'],
  ['Signed up', '12,000'],
  ['Tried it', '3,600'],
  ['Bought', '900'],
] as const;

// The share of each stage that goes on to the next.
const CONVERSIONS = ['25%', '30%', '25%'] as const;

// Each band this much of the widest narrower than the one above it.
const FUNNEL_STEP = 0.2;

function funnel(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'From visit to customer', 'Where people drop off, and how many stay.');
  // The bands centred down the left, each stage's count beside it in a column on the right, the
  // conversion between two bands in the gap that parts them.
  const countW = W * (k.wide ? 0.24 : 0.3);
  const funnelW = W - countW - u * 4;
  const gapH = u * 9;
  const n = FUNNEL.length;
  const bandH = (H - u * FOOT - head.top - gapH * (n - 1)) / n;
  const countH = Math.min(bandH * 0.8, u * 14);
  return [
    ...head.els,
    ...FUNNEL.flatMap(([name, count], i) => {
      const y = head.top + i * (bandH + gapH);
      const w = funnelW * (1 - i * FUNNEL_STEP);
      const els: Element[] = [
        k.shape('square', (funnelW - w) / 2, y, w, bandH, {
          label: name,
          textBold: true,
          textSize: 'lg',
          borderRadius: 'md',
        }),
        {
          ...k.title(W - countW, y + (bandH - countH) / 2, countW, countH, count),
          textAlignX: 'right',
        },
      ];
      if (i > 0) {
        els.push(
          k.text(0, y - gapH, funnelW, gapH, `${CONVERSIONS[i - 1]} go on`, {
            textAlignX: 'center',
            textAlignY: 'middle',
          }),
        );
      }
      return els;
    }),
    sourceLine(k, 'Source: say which months these counts cover.'),
  ];
}

export const slideProcess = (b: LayoutBox): Element[] => process(kit(b));
export const slideTimeline = (b: LayoutBox): Element[] => timeline(kit(b));
export const slideCycle = (b: LayoutBox): Element[] => cycle(kit(b));
export const slideFunnel = (b: LayoutBox): Element[] => funnel(kit(b));
