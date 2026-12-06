// A start is for a new canvas, or one opened empty, never one whose tabs were taken away mid-session
// (livediagram/docs/specs/007-editor/start-diagramming.md "When it shows"). The usual case: a canvas whose only tab was
// a connected tab, whose file went to the Trash, so the index gave it an empty "Tab 1"
// (liveworkspace/docs/specs/004-index/connected-tabs.md "When the file goes to the Trash"). A room's tab list (or a
// resync's) that keeps none of the tabs this editor had saved and brings new ones closes the new ones' starts for this
// session: the palette tray still offers them, and the next visit shows them as on any empty canvas.
import { closeEmptyCardForSession } from '../canvas/empty-card-dismissed';

type HasId = { readonly id: string };

// The tabs that arrived in place of every saved one: none while any saved tab is kept, or before anything was saved
// (a list that lands as the canvas loads). Linear in the two lists.
export function replacementTabIds(saved: readonly HasId[], list: readonly HasId[]): string[] {
  if (saved.length === 0) return [];
  const listed = new Set(list.map((t) => t.id));
  if (saved.some((t) => listed.has(t.id))) return [];
  return list.map((t) => t.id);
}

// Closes the starts of those tabs, every key a tab's start is closed under (one per mode), for this session.
export function closeStartsOnReplacedTabs(
  saved: readonly HasId[],
  list: readonly HasId[],
  startKeysOf: (tabId: string) => readonly string[],
): void {
  for (const id of replacementTabIds(saved, list)) {
    for (const key of startKeysOf(id)) closeEmptyCardForSession(key);
  }
}
