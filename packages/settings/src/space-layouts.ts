// A person's Dashboard layouts for their spaces (liveworkspace/docs/specs/004-index/one-explorer.md "One set of
// widgets", owner 2026-12-12): one `all` scope key, `spaceLayouts`, a map from a space (`personal` for My Work, else
// the team's id) to the widgets in each of the Dashboard's three columns, top to bottom. Each person arranges their own
// view of a team; a space with no entry shows its default. Pure data: bounded on read and on write, whatever is stored.

export const SPACE_LAYOUTS_KEY = 'spaceLayouts';

/** My Work's entry in the map. */
export const PERSONAL_SPACE = 'personal';

/** The Dashboard's columns, left to right. */
export const SPACE_COLUMNS = 3;

/** How many spaces keep a layout; the least recently saved go first past it. */
export const SPACE_LAYOUTS_MAX = 60;
/** How many widgets one column holds, and how long a widget id may be. */
export const SPACE_COLUMN_MAX = 16;
export const SPACE_WIDGET_ID_MAX = 64;

export type SpaceLayout = { columns: [string[], string[], string[]]; at: number };
export type SpaceLayouts = Record<string, SpaceLayout>;

const SPACE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const WIDGET_ID = /^[a-z][a-z-]*(?::[A-Za-z0-9_-]{1,56})?$/;

/** One stored layout, cleaned: three columns of known-looking ids, each once; null when it isn't one. */
export function readSpaceLayout(value: unknown): SpaceLayout | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as { columns?: unknown; at?: unknown };
  if (!Array.isArray(raw.columns)) return null;
  const seen = new Set<string>();
  const columns: [string[], string[], string[]] = [[], [], []];
  for (let c = 0; c < SPACE_COLUMNS; c++) {
    const list = raw.columns[c];
    if (!Array.isArray(list)) continue;
    for (const id of list) {
      if (columns[c]!.length >= SPACE_COLUMN_MAX) break;
      if (typeof id !== 'string' || id.length > SPACE_WIDGET_ID_MAX || !WIDGET_ID.test(id))
        continue;
      if (seen.has(id)) continue;
      seen.add(id);
      columns[c]!.push(id);
    }
  }
  return { columns, at: typeof raw.at === 'number' && Number.isFinite(raw.at) ? raw.at : 0 };
}

/** The stored map, cleaned and bounded (the newest SPACE_LAYOUTS_MAX). */
export function readSpaceLayouts(value: unknown): SpaceLayouts {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const entries: [string, SpaceLayout][] = [];
  for (const [space, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!SPACE_ID.test(space)) continue;
    const layout = readSpaceLayout(raw);
    if (layout) entries.push([space, layout]);
  }
  entries.sort((a, b) => b[1].at - a[1].at);
  return Object.fromEntries(entries.slice(0, SPACE_LAYOUTS_MAX));
}

/** The map with one space's layout saved (or removed, `null`: Reset), ready to write. */
export function withSpaceLayout(
  layouts: SpaceLayouts,
  space: string,
  columns: readonly (readonly string[])[] | null,
  at: number,
): SpaceLayouts {
  const next: SpaceLayouts = { ...readSpaceLayouts(layouts) };
  delete next[space];
  if (columns) {
    const layout = readSpaceLayout({ columns, at });
    if (layout) next[space] = layout;
  }
  return readSpaceLayouts(next);
}
