// Which item shows where on the new tab (extension.md "New tab"), as the Explorer's Home rules it: each item once, in
// the first section that claims it. Continue (with its runner-ups), then Pinned, then Live Now, then Recent. Pure, run
// once per answer of Home's read.
import type { ItemView, LiveCall } from '../shared/types';

/** Pinned's places, as the Explorer's (`PINS_MAX`). */
export const PINS_MAX = 6;
/** Continue's runner-ups, under it on a wide page. */
export const RUNNERS_MAX = 3;
export const LIVE_MAX = 6;

export type LiveRow = { kind: 'call'; call: LiveCall } | { kind: 'edit'; item: ItemView };

export type Sections = {
  continued: ItemView | null;
  runners: ItemView[];
  pins: ItemView[];
  live: LiveRow[];
  recent: ItemView[];
};

export function sections(home: {
  recent: ItemView[];
  pins: ItemView[];
  live: LiveCall[];
}): Sections {
  const pins = home.pins.slice(0, PINS_MAX);
  const pinned = new Set(pins.map((p) => p.id));
  // A pinned item is one click away already, so Continue skips it.
  const unpinned = home.recent.filter((i) => !pinned.has(i.id));
  const continued = unpinned[0] ?? null;
  const runners = unpinned.slice(1, 1 + RUNNERS_MAX);
  const shown = new Set([...pinned, ...unpinned.slice(0, 1 + RUNNERS_MAX).map((i) => i.id)]);

  const live: LiveRow[] = [];
  for (const call of home.live) {
    if (shown.has(call.itemId) || live.length >= LIVE_MAX) continue;
    shown.add(call.itemId);
    live.push({ kind: 'call', call });
  }
  for (const item of home.recent) {
    if (shown.has(item.id) || !item.editor || live.length >= LIVE_MAX) continue;
    shown.add(item.id);
    live.push({ kind: 'edit', item });
  }
  return {
    continued,
    runners,
    pins,
    live,
    recent: home.recent.filter((i) => !shown.has(i.id)),
  };
}
