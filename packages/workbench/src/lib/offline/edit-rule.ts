// How an edit made over an older copy of a tab goes onto the copy stored now: the editor's own rule for two people in one
// tab (its rebase-local-edits.ts), told once by its autosave (hooks/persistence/useAutosaveCore.ts). The Offline store
// uses it where another tab of this browser saved the tab since (./offline-store-core), and has no editor to ask. Pages
// without an editor tell none, and never save over an open one's work.
export type EditRule = (stored: never, here: never, base: never) => unknown;

let rule: EditRule | null = null;

export function tellEditRule(of: EditRule | null): void {
  rule = of;
}

/** The tab with what changed between `base` and `here` put on `stored`; null with no rule to do it by. */
export function ontoStoredTab<Tab>(stored: Tab, here: Tab, base: Tab): Tab | null {
  return rule && ((rule as (...tabs: Tab[]) => unknown)(stored, here, base) as Tab);
}
