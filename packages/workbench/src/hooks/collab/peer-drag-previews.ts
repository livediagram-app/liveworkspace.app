// Collaborators' live drags (docs/specs/008-canvas/drag-preview.md "Live movement for collaborators"): a peer's
// `drag-preview` op becomes their preview in the editor's drag-preview store, drawn without writing anything. It
// ends on their end message, when their real change arrives, when they leave, or after PEER_PREVIEW_EXPIRY_MS without
// a message. Only a writer's preview is drawn. One copy for every editor
// (liveworkspace/docs/specs/011-workbench/peer-activity.md "One presence code"): each binds its own patch parsers and
// drag-preview store once, in its hooks/collab/peer-drag-previews.ts.

import { debugLog } from '../../lib/debug-log';

export const PEER_PREVIEW_EXPIRY_MS = 2000;

/** The part of a `drag-preview` op this reads; each editor's op has these fields. */
export type PeerDragPreviewOp = {
  kind?: string;
  tabId?: unknown;
  patches?: unknown;
  ride?: unknown;
  end?: boolean;
  landed?: boolean;
};

export type PeerDragPreviewConfig<Patch, Ride extends { patches: Patch[] }> = {
  parsePatches: (raw: unknown) => Patch[] | null;
  // A very large move carries one shared offset (`ride`) in place of a patch per element; absent where the editor
  // sends none.
  parseRide?: (raw: unknown) => Ride | null;
  setPeerPreview: (presenceId: string, tabId: string, patches: Patch[], ride?: Ride) => void;
  clearPeerPreview: (presenceId: string) => void;
  peerPreviewIds: () => string[];
  // Whose preview is drawn, by their relayed role: an Editor's (the default), or also a Participant's where
  // the product lets one move things (liveknowledge).
  canDrag?: (role: string | undefined) => boolean;
};

export type PeerDragPreviews = {
  receivePeerDragPreview: (
    presenceId: string,
    op: PeerDragPreviewOp,
    roleOf: (presenceId: string) => string | undefined,
  ) => void;
  endPeerDragPreview: (presenceId: string) => void;
  prunePeerDragPreviews: (present: ReadonlySet<string>) => void;
  /** Whether this peer has a live preview now: their change that lands it needs no reveal of its own. */
  isDragging: (presenceId: string) => boolean;
  resetPeerDragPreviewsForTests: () => void;
};

const editorOnly = (role: string | undefined) => role === 'edit';

export function createPeerDragPreviews<Patch, Ride extends { patches: Patch[] }>(
  config: PeerDragPreviewConfig<Patch, Ride>,
): PeerDragPreviews {
  const { parsePatches, parseRide, setPeerPreview, clearPeerPreview, peerPreviewIds } = config;
  const canDrag = config.canDrag ?? editorOnly;
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const warned = new Set<string>();

  const stop = (presenceId: string) => {
    const timer = timers.get(presenceId);
    if (timer !== undefined) clearTimeout(timer);
    timers.delete(presenceId);
    clearPeerPreview(presenceId);
  };

  const warnOnce = (presenceId: string, message: string) => {
    const key = `${message}:${presenceId}`;
    if (warned.has(key)) return;
    warned.add(key);
    debugLog(message, { presenceId });
  };

  // (Re)starts a peer preview's expiry.
  const arm = (presenceId: string) => {
    const timer = timers.get(presenceId);
    if (timer !== undefined) clearTimeout(timer);
    timers.set(
      presenceId,
      setTimeout(() => {
        debugLog('[drag-preview] peer expired', { presenceId });
        stop(presenceId);
      }, PEER_PREVIEW_EXPIRY_MS),
    );
  };

  return {
    receivePeerDragPreview(presenceId, op, roleOf) {
      if (!canDrag(roleOf(presenceId))) {
        warnOnce(presenceId, '[drag-preview] peer ignored');
        return;
      }
      if (op.end) {
        // A landed drag stays drawn until its real change arrives (endPeerDragPreview), so the elements never jump
        // back while the dragger's save is on its way; the expiry still applies.
        if (op.landed && timers.has(presenceId)) arm(presenceId);
        else stop(presenceId);
        return;
      }
      const tabId = typeof op.tabId === 'string' ? op.tabId : null;
      const ride = tabId !== null && op.ride !== undefined && parseRide ? parseRide(op.ride) : null;
      const patches = ride
        ? ride.patches
        : tabId !== null && op.ride === undefined
          ? parsePatches(op.patches)
          : null;
      if (!patches || tabId === null) {
        warnOnce(presenceId, '[drag-preview] bad op');
        return;
      }
      setPeerPreview(presenceId, tabId, patches, ride ?? undefined);
      arm(presenceId);
    },
    // The dragger's real change has arrived: their preview has done its job.
    endPeerDragPreview(presenceId) {
      if (timers.has(presenceId)) stop(presenceId);
    },
    // Peers who left take their previews with them.
    prunePeerDragPreviews(present) {
      for (const id of peerPreviewIds()) if (!present.has(id)) stop(id);
    },
    isDragging: (presenceId) => timers.has(presenceId),
    resetPeerDragPreviewsForTests() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      warned.clear();
    },
  };
}
