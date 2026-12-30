// The shared New Page Background, and a page starting on it.
import type { PageBackground } from '@liveworkspace/design-model/page';
import {
  type DefaultTab,
  newPageBackgroundOf,
} from '@liveworkspace/design-model/tab-new-page-background';

export * from '@liveworkspace/design-model/tab-new-page-background';

/** The tab with its new-page background patched (a fill or pattern given as undefined clears that part, leaving the
 *  plain paper `{}` when both go), or cleared with `null`, so new pages carry over the page before again. The same
 *  tab when nothing changes. */
export function withNewPageBackground<T extends DefaultTab>(
  tab: T,
  patch: Partial<PageBackground> | null,
): T {
  const was = newPageBackgroundOf(tab);
  const merged =
    patch === null ? undefined : newPageBackgroundOf({ newPageBackground: { ...was, ...patch } });
  if (merged && JSON.stringify(merged) === JSON.stringify(was)) return tab;
  if (!merged && tab.newPageBackground === undefined) return tab;
  const { newPageBackground: _drop, ...rest } = tab;
  return (merged ? { ...rest, newPageBackground: merged } : rest) as T;
}
