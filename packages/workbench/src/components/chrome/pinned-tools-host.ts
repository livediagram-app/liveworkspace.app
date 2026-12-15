'use client';

// Where an editor hands the shared chrome its `pinnedTools` preference (liveworkspace/docs/specs/004-index/
// footer-tools-menu.md "Pinning a tool"; blueprint FM13): the value its preferences hold, and a writer that builds the
// next value on the freshest copy and saves it through the app's own store. The editor view publishes it once
// (usePublishPinnedTools); Tools and the pinned bar, in different trees, read it here, as they read the Tools door.
// Tools offers pins only while an editor publishes, so the Explorer's bottom bar, with no pinned bar to fill, draws none.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { ChromeToolsItem } from './ChromeToolsMenu';
import { useToolsMode } from './tools-bar-store';
import { pinnedToolIds, readPinnedTools, setToolPinned, type PinnedTools } from './tool-pins';

/** Builds the next value from the stored one (read fresh by the app, so a write another tab made since survives). */
export type PinnedToolsWrite = (next: (stored: unknown) => PinnedTools) => void;
type PinnedToolsHost = { pins: unknown; write: PinnedToolsWrite };

let host: PinnedToolsHost | null = null;
const listeners = new Set<() => void>();
function setHost(next: PinnedToolsHost | null) {
  host = next;
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** An editor's writer: the next value built on its freshest copy, written whole through its own store as `ownerId`
 *  (which saves it to the account, or keeps it in this browser before anyone is known). */
export function pinnedToolsWriter<P extends { pinnedTools?: unknown }>(
  read: () => P,
  write: (prefs: P, ownerId?: string | null) => void,
  ownerId: string | null | undefined,
): PinnedToolsWrite {
  return (next) => {
    const prefs = read();
    write({ ...prefs, pinnedTools: next(prefs.pinnedTools) }, ownerId ?? null);
  };
}

/** Offers pins while the editor is mounted: its `pinnedTools` as stored (its live preferences, so the bar follows other
 *  tabs too), its `readUserPreferences` and `writeUserPreferences`, and whose they are. `pinning: false` is an app that
 *  offers no pins at all (liveknowledge, footer-tools-menu.md "liveknowledge is the exception"): its Tools draws no pin
 *  and no line, and it has no pinned bar. */
export function usePublishPinnedTools<P extends { pinnedTools?: unknown }>({
  pins,
  read,
  write,
  ownerId,
  pinning = true,
}: {
  pins: unknown;
  read: () => P;
  write: (prefs: P, ownerId?: string | null) => void;
  ownerId: string | null | undefined;
  pinning?: boolean;
}): void {
  const writer = useMemo(() => pinnedToolsWriter(read, write, ownerId), [read, write, ownerId]);
  useEffect(() => {
    if (!pinning) return;
    const mine = { pins, write: writer };
    setHost(mine);
    return () => {
      if (host === mine) setHost(null);
    };
  }, [pins, writer, pinning]);
}

/** The pins of the mode showing, over the tools offered here; null while no editor offers pins. */
export type ToolPins = {
  /** The pinned tools' ids, in the bar's order (offered or not: the caller keeps those offered). */
  ids: readonly string[];
  isPinned: (id: string) => boolean;
  setPinned: (item: Pick<ChromeToolsItem, 'id' | 'pinnedByDefault'>, pinned: boolean) => void;
};

export function useToolPins(offered: readonly ChromeToolsItem[]): ToolPins | null {
  const current = useSyncExternalStore(
    subscribe,
    () => host,
    () => null,
  );
  const mode = useToolsMode();
  // Defaults are the tools offered here that ask to start pinned, in the corner's old order (`cornerOrder`); one string
  // so the memo holds across renders.
  const defaults = defaultPinIds(offered).join('\n');
  return useMemo(() => {
    if (!current) return null;
    const ids = pinnedToolIds(
      readPinnedTools(current.pins)[mode],
      defaults ? defaults.split('\n') : [],
    );
    return {
      ids,
      isPinned: (id) => ids.includes(id),
      setPinned: (item, pinned) =>
        current.write((stored) =>
          setToolPinned(readPinnedTools(stored), mode, item.id, pinned, !!item.pinnedByDefault),
        ),
    };
  }, [current, mode, defaults]);
}

/** The tools that start pinned, by `cornerOrder` (ties in the order offered). */
export function defaultPinIds(offered: readonly ChromeToolsItem[]): string[] {
  return offered
    .filter((i) => i.pinnedByDefault)
    .map((item, at) => ({ item, at }))
    .sort((a, b) => (a.item.cornerOrder ?? 0) - (b.item.cornerOrder ?? 0) || a.at - b.at)
    .map(({ item }) => item.id);
}

/** Test seam: no editor offering pins. */
export function __resetPinnedToolsHost(): void {
  setHost(null);
}
