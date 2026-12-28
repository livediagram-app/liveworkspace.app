import { drawnCountWithForm } from '@liveworkspace/model-core/drawn-count';

export { drawnCountOfData } from '@liveworkspace/model-core/drawn-count';

/** What a Dashboard's slots hold that is not an element of its tab (a note, another tab, a figure): kept in its
 *  layout (docs/specs/026-plan/plan-tabs.md "Dashboard tab"), so a Dashboard can hold nothing else. */
function dashboardCards(dashboard: unknown): number {
  const list = (v: unknown, key: string): unknown[] => {
    const items = (v as Record<string, unknown> | null | undefined)?.[key];
    return Array.isArray(items) ? items : [];
  };
  return list(dashboard, 'rows')
    .flatMap((row) => list(row, 'slots'))
    .filter((slot) => {
      const content = (slot as { content?: { type?: unknown } | null } | null)?.content;
      return !!content && typeof content === 'object' && content.type !== 'element';
    }).length;
}

/** What a tab has to draw: its elements, its form, and what its Dashboard shows. */
export function drawnCount(tab: {
  elements?: unknown;
  form?: unknown;
  dashboard?: unknown;
}): number {
  return drawnCountWithForm(tab) + dashboardCards(tab.dashboard);
}
