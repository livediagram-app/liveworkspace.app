// The last revision the editor knows for each tab (docs/specs/013-workspace/blueprints/
// workbench-embeds.md "The selection reference"): what its loads and the changesets relayed to it
// noted (the changeset-seen map), or what its own saves were answered with, whichever is later. Kept
// apart from changeset-seen, which says which changesets this editor has applied: a save's revision
// may include changesets the api merged that the editor has not received yet.
import { useCallback, useEffect, useRef } from 'react';
import { onLeftServer } from '../../lib/offline/item-moves';

export function useTabRevisions(seen: ReadonlyMap<string, number>) {
  const savedRef = useRef(new Map<string, number>());
  useEffect(() => onLeftServer(() => savedRef.current.clear()), []);
  const noteSaved = useCallback((tabId: string, rev: number) => {
    const saved = savedRef.current;
    if ((saved.get(tabId) ?? -1) < rev) saved.set(tabId, rev);
  }, []);
  // The latest revision this editor's own saves wrote, read by a resync (olderThanOwnSave): a fetched copy older
  // than it predates an edit the baseline may already hold. Stable; read when called.
  const savedRevOf = useCallback((tabId: string) => savedRef.current.get(tabId), []);
  // Read when a message is built, never during render.
  const revOf = useCallback(
    (tabId: string) => Math.max(seen.get(tabId) ?? 0, savedRef.current.get(tabId) ?? 0),
    [seen],
  );
  // Reads one tab again and puts the unsaved edits here on top (useRoomResync), true once it is on screen: filled by
  // the resync, which is composed after the autosave that calls it when a save is refused for a newer stored copy.
  const catchUpRef = useRef<((tabId: string) => Promise<boolean>) | null>(null);
  return { revOf, noteSaved, savedRevOf, catchUpRef };
}
