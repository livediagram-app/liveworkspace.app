'use client';

import { useState } from 'react';
import { workbench } from '../../bindings';
import type { RevealBox, RevealKind, RevealStore } from '../../lib/changeset-reveals';
import { peerRevealItemsOf } from '../../lib/peer-reveals';
import { useLatest } from '../ui/useLatest';

// The editor's half of a peer's edit reveal (liveworkspace/docs/specs/011-workbench/peer-activity.md "A peer's edit
// shows where it lands"): who sent it, whether this person wants to see it, the old bounds of what it removes, and
// whether their drag preview already showed it. The room's op handler calls `receivePeerEdit` BEFORE it applies the
// op, so a removed element's box can still be read; the presence handler calls `setPeers` with every roster.

export type PeerRow = { id: string; name: string; color: string };

export type PeerEditFeedConfig = {
  store: () => RevealStore;
  // A live element's bounds on a tab, from the editor's tabs as they are now; null when it is not there.
  readBox: (tabId: string, elementId: string) => RevealBox | null;
  // Whether this peer's drag preview is live (their change that lands it pulses nothing).
  isDragging: (presenceId: string) => boolean;
  // Whether the setting is on (Settings > Collaborate > Highlight Others' Changes); read per op.
  enabled?: () => boolean;
};

export type PeerEditFeed = {
  receivePeerEdit: (from: string, op: unknown) => void;
  setPeers: (participants: readonly PeerRow[], selfId: string) => void;
  // A write the api relayed (a `system` op) that names its writer, as liveplanner's cards and sheet cells do: marked
  // under the writer's own name and colour. The caller has already left out this person's own writes.
  receiveWrite: (
    by: PeerRow,
    tabId: string,
    items: readonly { id: string; kind: RevealKind }[],
  ) => void;
};

/** The setting's stored key, shared by every editor (packages/settings COMMON_SETTING_KEYS). */
export const HIGHLIGHT_PEER_CHANGES_KEY = 'highlightPeerChanges';

export const highlightPeerChangesOn = (): boolean =>
  workbench.readPreferences().highlightPeerChanges !== false;

export function createPeerEditFeed(config: PeerEditFeedConfig): PeerEditFeed {
  const enabled = config.enabled ?? highlightPeerChangesOn;
  // Everyone in the room but us, by presence id: an op from anyone else (our own echo, an agent's `system`) is not
  // a person's edit to show.
  let peers = new Map<string, PeerRow>();
  return {
    setPeers(participants, selfId) {
      peers = new Map(participants.filter((p) => p.id !== selfId).map((p) => [p.id, p] as const));
    },
    receiveWrite(by, tabId, items) {
      if (items.length === 0 || !enabled()) return;
      config.store().addPeer({
        presenceId: `write:${by.id}`,
        tabId,
        color: by.color,
        name: by.name,
        items: [...items],
      });
    },
    receivePeerEdit(from, op) {
      if (from === 'system') return;
      const peer = peers.get(from);
      if (!peer) return;
      const found = peerRevealItemsOf(op);
      if (!found || !enabled()) return;
      const dragging = config.isDragging(from);
      const items = found.items
        .filter((item) => !(dragging && item.kind === 'changed'))
        .map((item) => {
          if (item.kind !== 'removed') return item;
          const box = config.readBox(found.tabId, item.id);
          return box ? { ...item, box } : item;
        });
      if (items.length === 0) return;
      config.store().addPeer({
        presenceId: from,
        tabId: found.tabId,
        color: peer.color,
        name: peer.name,
        items,
      });
    },
  };
}

/** The feed, made once per editor over its newest readers. */
export function usePeerEditReveals(opts: {
  store: RevealStore;
  readBox: PeerEditFeedConfig['readBox'];
  isDragging: PeerEditFeedConfig['isDragging'];
}): PeerEditFeed {
  const latest = useLatest(opts);
  const [feed] = useState(() =>
    createPeerEditFeed({
      store: () => latest.current.store,
      readBox: (tabId, id) => latest.current.readBox(tabId, id),
      isDragging: (id) => latest.current.isDragging(id),
    }),
  );
  return feed;
}
