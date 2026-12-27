// A Rows board in exports, thumbnails and api or MCP images (docs/specs/026-plan/board-layouts.md "Everything else in
// Rows"): its header, then each section's bar (colour, name, count) over its rows, each row its tick circle, number,
// title and due date. A section's rows that do not fit are counted under it ("+3 more"), as a column's cards are.
import {
  boardShowsTicks,
  cardIsFaceDown,
  cardRef,
  dayLabel,
  finishedStatuses,
  itemStatus,
  itemTitle,
  normaliseBoardSetup,
  projectBoard,
  rowsDrawnSetup,
  typeHasRowField,
  typeIn,
  type IsDoneStatus,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { r2, xmlEscape } from '@liveworkspace/element-model/svg-render-primitives';
import { plural } from '@liveworkspace/model-core/plural';
import type { BoxedElement } from './index';
import type { CanvasSurface } from './colors';
import { planOwnColoursOf, planPalette } from './plan-palette';
import { PLAN_BOARD_PAD, type PlanBoardNames } from './plan-board-layout';
import { text, wrapLines } from './svg-render-face-kit';

type Shape = BoxedElement & { type: 'shape' };

const PAD = PLAN_BOARD_PAD;
const HEAD = 52;
const BAR = 32;
const ROW = 36;
const GAP = 10;
const NO_ITEMS: ReadonlyMap<string, Item> = new Map();

const fit = (s: string, width: number, size: number) => wrapLines(s, width, size, 1)[0] ?? '';

interface DrawnSection {
  name: string;
  colour: string | undefined;
  count: string;
  over?: boolean;
  items: readonly Item[];
}

function sectionsOf(
  el: Shape,
  items: ReadonlyMap<string, Item> | undefined,
  types: readonly ItemTypeDef[],
  plan: PlanBoardNames,
) {
  const full = normaliseBoardSetup(el.planBoard);
  if (!full) return null;
  const setup = rowsDrawnSetup(full);
  const projection = projectBoard(
    setup,
    items ?? NO_ITEMS,
    undefined,
    types,
    plan.statusNames,
    plan.itemsDone,
  );
  const sections: DrawnSection[] = projection.swimlanes
    ? projection.lanes.map((lane) => {
        const rows = projection.columns.flatMap(
          (c) => c.lanes.find((l) => l.laneKey === lane.key)?.items ?? [],
        );
        return {
          name: lane.label || 'None',
          colour: lane.colour,
          count: `${rows.length}`,
          items: rows,
        };
      })
    : projection.columns.map((c) => ({
        name: c.column.name,
        colour: c.column.color,
        count: c.column.wipLimit ? `${c.count} / ${c.column.wipLimit}` : `${c.count}`,
        over: c.overLimit,
        items: c.lanes[0]?.items ?? [],
      }));
  return { setup: full, projection, sections };
}

// The height that shows every row (a Board tab's image): never less than the board's own.
export function planRowsFitHeight(
  el: Shape,
  items: ReadonlyMap<string, Item> | undefined,
  types: readonly ItemTypeDef[],
  plan: PlanBoardNames = {},
): number {
  const drawn = sectionsOf(el, items, types, plan);
  if (!drawn) return el.height;
  const body = drawn.sections.reduce((h, s) => h + GAP + BAR + s.items.length * ROW, 0);
  return Math.max(el.height, Math.ceil(HEAD + body + PAD * 2));
}

export function svgPlanBoardRows(
  el: Shape,
  items: ReadonlyMap<string, Item> | undefined,
  surface: CanvasSurface,
  types: readonly ItemTypeDef[],
  viewerId = '',
  plan: PlanBoardNames = {},
): string | null {
  const drawn = sectionsOf(el, items, types, plan);
  if (!drawn) return null;
  const { setup, projection, sections } = drawn;
  const p = planPalette(surface, planOwnColoursOf(el));
  const ticks = boardShowsTicks(setup);
  // An All Cards or Archive board's one column holds every state, so the plan says which are done (plan-board.md "Done
  // columns").
  const own = new Set(finishedStatuses(setup));
  const isDone: IsDoneStatus =
    (setup.allCards || setup.archive) && plan.itemsDone
      ? plan.itemsDone
      : (s) => s !== undefined && own.has(s);
  const left = el.x + PAD;
  const width = el.width - PAD * 2;
  const bottom = el.y + el.height - PAD;
  const parts = [
    `<rect x="${r2(el.x)}" y="${r2(el.y)}" width="${r2(el.width)}" height="${r2(el.height)}" rx="12" fill="${p.surface}" stroke="${p.border}" stroke-width="1.5"/>`,
    text(left + 4, el.y + 32, fit(setup.title, el.width / 2, 18), {
      size: 18,
      color: p.text,
      weight: 700,
    }),
  ];
  if (items)
    parts.push(
      text(el.x + el.width - PAD - 4, el.y + 32, plural(projection.total, 'item'), {
        size: 12,
        color: p.muted,
        anchor: 'end',
      }),
    );
  let y = el.y + HEAD;
  for (const s of sections) {
    if (y + GAP + BAR > bottom) break;
    y += GAP;
    parts.push(
      `<rect x="${r2(left)}" y="${r2(y)}" width="${r2(width)}" height="${BAR}" rx="9" fill="${p.column}"/>`,
      `<rect x="${r2(left + 12)}" y="${r2(y + 11)}" width="10" height="10" rx="3" fill="${xmlEscape(s.colour ?? p.muted)}"/>`,
      text(left + 32, y + 21, fit(s.name, width - 80, 13), {
        size: 13,
        color: p.text,
        weight: 600,
      }),
      text(left + width - 12, y + 21, s.count, {
        size: 12,
        color: s.over ? p.warning : p.muted,
        anchor: 'end',
      }),
    );
    y += BAR;
    const room = Math.max(0, Math.floor((bottom - y) / ROW));
    const shown = s.items.length > room ? Math.max(0, room - 1) : s.items.length;
    for (const item of s.items.slice(0, shown)) {
      const ticked = isDone(itemStatus(item));
      const mid = y + ROW / 2;
      let x = left + 10;
      if (ticks) {
        parts.push(
          ticked
            ? `<circle cx="${r2(x + 9)}" cy="${r2(mid)}" r="9" fill="${p.focus}"/><path d="M${r2(x + 5)} ${r2(mid)}l3 3 5-6" fill="none" stroke="${p.surface}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
            : `<circle cx="${r2(x + 9)}" cy="${r2(mid)}" r="8" fill="none" stroke="${p.muted}" stroke-width="1.75"/>`,
        );
        x += 30;
      }
      const hidden = cardIsFaceDown(item, setup, viewerId);
      const ref = hidden ? null : cardRef(item, types);
      if (ref) {
        parts.push(text(x, mid + 4.5, ref, { size: 12, color: p.muted, weight: 600 }));
        x += ref.length * 7.2 + 12;
      }
      const day = item.fields['due'];
      const due =
        !hidden && typeof day === 'string' && typeHasRowField(typeIn(types, item.type), 'due')
          ? dayLabel(day)
          : '';
      const titleW = left + width - x - (due ? 96 : 12);
      const title = fit(hidden ? 'Hidden card' : itemTitle(item) || 'Untitled', titleW, 13.5);
      parts.push(text(x, mid + 4.5, title, { size: 13.5, color: ticked ? p.muted : p.text }));
      if (ticked)
        parts.push(
          `<line x1="${r2(x)}" y1="${r2(mid)}" x2="${r2(x + Math.min(titleW, title.length * 7))}" y2="${r2(mid)}" stroke="${p.muted}" stroke-width="1"/>`,
        );
      if (due)
        parts.push(
          text(left + width - 12, mid + 4.5, due, { size: 12, color: p.muted, anchor: 'end' }),
        );
      parts.push(
        `<line x1="${r2(left)}" y1="${r2(y + ROW)}" x2="${r2(left + width)}" y2="${r2(y + ROW)}" stroke="${p.border}" stroke-width="1"/>`,
      );
      y += ROW;
    }
    // With no room for even this line, the bar's own count says how many there are.
    if (room > 0 && shown < s.items.length) {
      parts.push(
        text(left + width / 2, y + 22, `+${s.items.length - shown} more`, {
          size: 12,
          color: p.muted,
          weight: 600,
          anchor: 'middle',
        }),
      );
      y += ROW;
    }
  }
  return parts.join('');
}
