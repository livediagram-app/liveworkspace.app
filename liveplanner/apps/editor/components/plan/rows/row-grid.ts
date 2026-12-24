// A Rows board's grid (docs/specs/026-plan/board-layouts.md "What a row shows", "On a phone"; blueprint board-layouts.md
// "Presentation and UX"): the places of a row, left to right, and the column template each width draws them with, wide
// (over 1,000 px), mid (600 to 1,000 px) and narrow (under 600 px), read by container queries. Pure.
import {
  ROW_LEAD_FIELDS,
  isRowBuiltIn,
  type CustomFieldKind,
  type ItemTypeDef,
} from '@liveplanner/items';

// Where a row field draws: before the title (a lead field) or after it, and at which widths.
export interface RowPlace {
  field: string;
  lead: boolean;
  // Shown at the mid width (else hidden there); every place hides at the narrow width, where the meta line takes over.
  mid: boolean;
}

export interface RowGrid {
  places: RowPlace[];
  wide: string;
  mid: string;
  narrow: string;
  // The meta line under the title at the narrow width: priority, number, the first other row field, the due date.
  meta: string[];
  // Whether the assignee's disc sits at the narrow row's right.
  disc: boolean;
}

const TICK_PX = 36;
const TITLE = 'minmax(0,1fr)';

// Each built-in's width, wide and mid.
const BUILT_IN_PX: Readonly<Record<string, [number, number]>> = {
  key: [74, 66],
  priority: [24, 24],
  type: [84, 74],
  assignee: [34, 30],
  status: [120, 104],
  start: [92, 84],
  due: [92, 84],
  estimate: [64, 56],
  labels: [140, 120],
  repeat: [92, 84],
};

// A custom field's width by its kind, wide and mid.
function customPx(kind: CustomFieldKind | undefined): [number, number] {
  switch (kind) {
    case 'number':
    case 'currency':
    case 'percent':
    case 'rating':
    case 'duration':
    case 'checkbox':
      return [72, 64];
    case 'date':
      return [92, 84];
    case 'datetime':
    case 'daterange':
      return [128, 112];
    case 'person':
      return [34, 30];
    default:
      return [168, 120];
  }
}

const isDate = (field: string, kind: CustomFieldKind | undefined) =>
  field === 'start' || field === 'due' || kind === 'date' || kind === 'datetime';

// The custom field's kind, as the first of `types` that has it defines it.
export function rowFieldKind(
  field: string,
  types: readonly ItemTypeDef[],
): CustomFieldKind | undefined {
  for (const t of types) {
    const c = t.custom?.find((f) => f.id === field);
    if (c) return c.kind;
  }
  return undefined;
}

export function rowGrid(
  fields: readonly string[],
  types: readonly ItemTypeDef[],
  ticks: boolean,
): RowGrid {
  const lead = fields.filter((f) => ROW_LEAD_FIELDS.includes(f));
  const rest = fields.filter((f) => !ROW_LEAD_FIELDS.includes(f));
  // At the mid width: the first two after the title that are neither a date nor the assignee, then the due date and
  // the assignee.
  const others = rest.filter(
    (f) => f !== 'assignee' && !isDate(f, isRowBuiltIn(f) ? undefined : rowFieldKind(f, types)),
  );
  const midOthers = new Set(others.slice(0, 2));
  const places: RowPlace[] = [
    ...lead.map((field) => ({ field, lead: true, mid: true })),
    ...rest.map((field) => ({
      field,
      lead: false,
      mid: midOthers.has(field) || field === 'due' || field === 'assignee',
    })),
  ];
  const px = (f: string) => (isRowBuiltIn(f) ? BUILT_IN_PX[f]! : customPx(rowFieldKind(f, types)));
  const trackOf = (p: RowPlace, at: 0 | 1) => `${px(p.field)[at]}px`;
  const tick = ticks ? [`${TICK_PX}px`] : [];
  const leadPlaces = places.filter((p) => p.lead);
  const restPlaces = places.filter((p) => !p.lead);
  const wide = [
    ...tick,
    ...leadPlaces.map((p) => trackOf(p, 0)),
    TITLE,
    ...restPlaces.map((p) => trackOf(p, 0)),
  ];
  const mid = [
    ...tick,
    ...leadPlaces.map((p) => trackOf(p, 1)),
    TITLE,
    ...restPlaces.filter((p) => p.mid).map((p) => trackOf(p, 1)),
  ];
  const disc = fields.includes('assignee');
  const narrow = [...tick, TITLE, ...(disc ? ['28px'] : [])];
  const firstOther = others[0];
  const meta = [
    ...(fields.includes('priority') ? ['priority'] : []),
    ...(fields.includes('key') ? ['key'] : []),
    ...(firstOther ? [firstOther] : []),
    ...(fields.includes('due') ? ['due'] : []),
  ];
  return { places, wide: wide.join(' '), mid: mid.join(' '), narrow: narrow.join(' '), meta, disc };
}
