// Keeps which row and column is which in every canvas table, from each state of the tabs to the next
// (liveworkspace/docs/specs/011-workbench/undo-with-others.md "Tables"; @liveworkspace/element-model/table-tracks): each
// edit made here and each peer's op is one step, so an undo snapshot many steps old still knows its rows in the present.
import { followTracks, type GridFields } from '@liveworkspace/element-model/table-tracks';

type Item = { id: string; type?: unknown; cells?: unknown };
type Tabs = readonly { id: string; elements?: readonly Item[] }[];

const isTable = (el: Item | undefined): el is Item & GridFields =>
  el?.type === 'table' && Array.isArray(el.cells);

const withId = <T extends { id: string }>(list: readonly T[], i: number, id: string) =>
  list[i]?.id === id ? list[i] : list.find((x) => x.id === id);

/** Follows each table of `was` into `now`, the tabs one step later. Anything but a list of tabs is left alone. Costs one
 *  look at each element of a tab that changed, and the cells of a table whose cells did. */
export function followTables(was: unknown, now: unknown): void {
  if (was === now || !Array.isArray(was) || !Array.isArray(now)) return;
  (now as Tabs).forEach((tab, i) => {
    const before = withId(was as Tabs, i, tab.id)?.elements;
    if (!before || !tab.elements || before === tab.elements) return;
    tab.elements.forEach((el, k) => {
      if (el === before[k] || !isTable(el)) return;
      const table = withId(before, k, el.id);
      if (isTable(table)) followTracks(table, el);
    });
  });
}
