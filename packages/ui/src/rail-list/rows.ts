// The arrow keys of a list laid out in rows and columns (liveworkspace/docs/specs/010-site/blueprints/site.md "The
// categories"). A control the arrows reach carries `data-arrow`, its value naming which of its row's controls it is, and
// each line of controls is a `data-arrow-row` (a row of one control is both). Anything in an unseen list is `inert`, so it is never a stop.

const ROW = '[data-arrow-row]';
const CONTROL = '[data-arrow]';

export const rowsIn = (region: HTMLElement | null): HTMLElement[] =>
  Array.from(region?.querySelectorAll<HTMLElement>(ROW) ?? []).filter(
    (row) => !row.closest('[inert],[hidden]'),
  );

/** The control a move into `row` lands on: the same one of its row as `kind`, else the chosen one (a bar of tabs), else
 *  the first. */
export function controlIn(row: HTMLElement | undefined, kind = ''): HTMLElement | null {
  if (!row || row.matches(CONTROL)) return row ?? null;
  return (
    (kind && row.querySelector<HTMLElement>(`[data-arrow="${kind}"]`)) ||
    row.querySelector<HTMLElement>('[data-arrow-current]') ||
    row.querySelector<HTMLElement>(CONTROL)
  );
}

export const arrowControl = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>(CONTROL) : null;

export const isPlainKey = (e: { altKey: boolean; ctrlKey: boolean; metaKey: boolean }): boolean =>
  !e.altKey && !e.ctrlKey && !e.metaKey;

/** Up or Down from `from` through `rows`, round at the ends; null for another key, or outside the rows. */
export function moveInRows(
  rows: HTMLElement[],
  from: HTMLElement,
  key: string,
): HTMLElement | null {
  const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
  const at = rows.findIndex((row) => row.contains(from));
  if (!step || at < 0) return null;
  return controlIn(rows[(at + step + rows.length) % rows.length], from.dataset['arrow']);
}
