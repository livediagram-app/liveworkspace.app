// Add as a connected tab's memory (liveworkspace/docs/specs/004-index/connected-tabs.md "Linked from a Send to",
// "Remembered", Work Tracker 1677): how the person last left the switch and Both ways for each kind of destination, in
// this browser, so the next send there starts the same. Both start on the first time. A per-viewer convenience: an
// unreadable or full storage forgets, never fails.

export const LINK_TABS_MEMORY_KEY = 'liveworkspace:link-tabs:v1';

/** The kinds of destination a picker remembers for: Send To's four tiles, and Send to Diagram. */
export type LinkTabsDestination = 'plan' | 'knowledge' | 'diagram' | 'slides' | 'infographic';

export type LinkTabsChoice = { on: boolean; both: boolean };

export const LINK_TABS_FIRST: LinkTabsChoice = { on: true, both: true };

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const storage = (): Store | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

const isChoice = (v: unknown): v is LinkTabsChoice =>
  !!v &&
  typeof v === 'object' &&
  typeof (v as LinkTabsChoice).on === 'boolean' &&
  typeof (v as LinkTabsChoice).both === 'boolean';

function readAll(store: Store | null): Record<string, unknown> {
  try {
    const raw = store?.getItem(LINK_TABS_MEMORY_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** How the switches were last left for `destination`, or the first time's. */
export function recallLinkTabs(
  destination: LinkTabsDestination,
  store: Store | null = storage(),
): LinkTabsChoice {
  const held = readAll(store)[destination];
  return isChoice(held) ? { on: held.on, both: held.both } : LINK_TABS_FIRST;
}

/** Keeps how the switches were left for `destination`. */
export function rememberLinkTabs(
  destination: LinkTabsDestination,
  choice: LinkTabsChoice,
  store: Store | null = storage(),
): void {
  const all = readAll(store);
  all[destination] = { on: choice.on, both: choice.both };
  try {
    store?.setItem(LINK_TABS_MEMORY_KEY, JSON.stringify(all));
  } catch {
    // Full or blocked: forgotten.
  }
}
