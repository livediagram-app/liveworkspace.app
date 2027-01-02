import { useEffect, type RefObject } from 'react';
import { useLocalBesideTab } from '../../lib/split-presence';
import type { SelectionStore } from '../../lib/selection-store';
import { broadcastSelection, type WriteHoldSources } from '../../lib/selection-write-hold';

/** What presence sends: every product's room takes both. */
export type PresenceMessage = {
  kind: 'op';
  op:
    | { kind: 'select'; elementId: string | null; tabId: string; elementIds?: string[] }
    | { kind: 'tab-focus'; tabId: string; besideTabId?: string };
};

export interface PresenceBroadcastDeps {
  hydrated: boolean;
  itemId: string | null;
  // Every server-stored item has a room (each product's docs/specs/024-agents/agent-changesets.md "Rooms for
  // personal documents"); this is all a personal one ever hears from us.
  serverStored: boolean;
  // How many ids a `select` op may carry (each api-schema's maxIds).
  maxIds: number;
  // Read and followed here, not passed as values: the editor root never renders for a selection
  // (docs/specs/008-canvas/blueprints/selection-store.md "Above the canvas").
  selection: SelectionStore;
  activeId: string;
  roomRef: RefObject<{ send: (message: PresenceMessage) => void } | null>;
  // Where an element we let go of is read as still being written (selection-write-hold): absent, the lock ends
  // with the selection.
  writing?: WriteHoldSources;
}

// Every editor's app/<item>/[id]/usePresenceBroadcast.ts binds this to its own item and keeps its old path and names.
//
// Outbound realtime presence: our selection and active-tab focus, so peers render "Tom is working on
// this element" indicators and our avatar on the TabBar entry we're focused on, and so the api can
// refuse an agent changeset on an element we hold (each product's docs/specs/024-agents/agent-changesets.md "Held
// elements"). Both effects share one gate: the room is open and hydrated. Extracted from
// useEditorState as a cohesive slice.
export function usePresenceBroadcast({
  hydrated,
  itemId,
  serverStored,
  maxIds,
  selection,
  activeId,
  roomRef,
  writing,
}: PresenceBroadcastDeps) {
  // Sends the selection once the room is open, then on every change of it (including to nothing).
  // Peers learn the initial selection state via their own `select` ops when they happen, not from a
  // snapshot. Carries the active tab so peers scope the badge (and the docs/specs/007-editor/editor-app.md
  // selection lock) to the right tab (element ids alone aren't unique across tabs in older
  // items). The store notifies only on a real change.
  //
  // An element we let go of while our change to it has not landed stays in `elementIds` until it has
  // (docs/specs/007-editor/editor-app.md "Held until the holder's change lands"): a hold's release, or the
  // WRITE_HOLD_MAX_MS bound, sends the selection again without it. A tab switch starts afresh.
  useEffect(() => {
    if (!hydrated || !itemId || !serverStored) return;
    return broadcastSelection({
      selection,
      tabId: activeId,
      maxIds: maxIds,
      writing,
      send: (elementId, elementIds) =>
        roomRef.current?.send({
          kind: 'op',
          op: {
            kind: 'select',
            elementId,
            tabId: activeId,
            ...(elementIds.length > 0 ? { elementIds } : {}),
          },
        }),
    });
  }, [hydrated, itemId, serverStored, maxIds, selection, activeId, roomRef, writing]);

  // Fires both on initial room connect (when the dependencies first satisfy)
  // and on every local tab switch, carrying the tab in the other pane while
  // working side by side (docs/specs/007-editor/split-view.md "Presence").
  const besideTabId = useLocalBesideTab();
  useEffect(() => {
    if (!hydrated || !itemId || !serverStored) return;
    roomRef.current?.send({
      kind: 'op',
      op: { kind: 'tab-focus', tabId: activeId, ...(besideTabId ? { besideTabId } : {}) },
    });
  }, [hydrated, itemId, serverStored, activeId, besideTabId, roomRef]);
}
