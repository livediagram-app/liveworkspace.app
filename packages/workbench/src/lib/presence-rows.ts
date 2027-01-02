// Pure aggregation of realtime presence state into the row shapes the
// editors render: per-tab presence buckets, remote cursor rows, laser-trail
// rows, and the per-element remote-selection map. This join logic (presence x tab-focus x idle, scoped
// to the active tab and filtered to live participants) is unit-testable
// without standing up the room. `now` and the last-seen map are passed in
// rather than read from Date.now() / a ref, keeping the functions pure. Each editor's lib/presence-rows.ts binds them to
// its own participant and item.
import type { LaserPoint } from './laser-buffer';
import { heldElementIds, type RemoteSelection } from './remote-selection';

type PresenceStatus = 'online' | 'away' | 'offline';

/** A participant, as far as a row reads one. */
export type PresentPerson = {
  id: string;
  name: string;
  color: string;
  status: PresenceStatus;
  lastActiveAt?: number;
  role?: string;
  // Their Google picture, when the roster carried one (an account session's view only).
  picture?: string;
};

// On a liveplanner Board or Sheet tab, the card or column the cursor is over (its lib/content-cursor.ts).
type CursorAnchor = { id: string; fx: number; fy: number };
type RemoteCursor = { tabId: string; x: number; y: number; anchor?: CursorAnchor };
export type CursorRow = {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  picture?: string;
  anchor?: CursorAnchor;
};
type LaserTrailRow<Config> = {
  participantId: string;
  color: string;
  points: LaserPoint[];
  // The pen this trail was drawn with (docs/specs/008-canvas/laser-panel.md). Absent for a peer on an
  // older client, which draws the original laser.
  config?: Config;
};
// `holds`: whether the selection locks the element against editing (docs/specs/013-workspace/share-roles.md): a
// Viewer only looks, so its selection shows its badge and holds nothing. A peer with no role (an older room) holds.
export type RemoteSelector = {
  id: string;
  name: string;
  color: string;
  holds: boolean;
  picture?: string;
};

// Group participants by the tab they're focused on, so each TabBar entry
// renders the right avatar dots. Always includes the local participant on
// their active tab; remote peers without a tab-focus op yet default to the
// first tab. Status is per-viewer (on my tab -> online, elsewhere -> away)
// unless idle has dragged them to away/offline. Returns an empty map for
// private (unshared) items.
//
// One person, one avatar (docs/specs/012-collaboration/collaborator-enhancements.md): the room mints an id per socket, so the
// same browser open in two tabs arrives as two peers. Every tab in a browser
// shares one collab key (`participantKey`), so connections are collapsed on
// it: our own other tabs are dropped (we already sit on our active tab), and
// a peer with several keeps only their most recently active connection,
// which is the tab they are actually looking at.
export type ParticipantsByTabInput<P> = {
  shareable: boolean;
  // A team item (docs/specs/013-workspace/team-shared-documents.md) is collaborative for its members even
  // with no share link, so tab presence shows there too.
  teamId: string | null;
  // An agent is present (docs/specs/024-agents/agent-presence.md): a personal item's stack shows too, so its
  // owner sees their agent.
  agentsPresent?: boolean;
  activeId: string;
  selfParticipant: P;
  tabs: { id: string }[];
  remoteTabFocus: Map<string, string>;
  // The tab in each person's other pane while they work side by side (docs/specs/007-editor/split-view.md
  // "Presence"): they show on that tab's pill too. Peers by id; ourselves apart.
  remoteBesideTabs?: ReadonlyMap<string, string>;
  selfBesideTabId?: string | null;
  livePresence: P[];
  livePresenceById: Map<string, P>;
  lastSeen: ReadonlyMap<string, number>;
  now: number;
};

/** `keyOf`: who a connection is, the same in every tab of one browser. `statusOf`: what an idle time reads as. Both are
 *  each product's lib/identity. */
export function buildParticipantsByTab<P extends PresentPerson>(
  input: ParticipantsByTabInput<P>,
  identity: { keyOf: (person: P) => string; statusOf: (idleMs: number) => PresenceStatus },
): Map<string, P[]> {
  const { keyOf: participantKey, statusOf: statusFromIdleMs } = identity;
  const {
    shareable,
    teamId,
    agentsPresent = false,
    activeId,
    selfParticipant,
    tabs,
    remoteTabFocus,
    remoteBesideTabs,
    selfBesideTabId = null,
    livePresence,
    livePresenceById,
    lastSeen,
    now,
  } = input;
  const map = new Map<string, P[]>();
  if (!shareable && !teamId && !agentsPresent) return map;
  map.set(activeId, [{ ...selfParticipant, status: 'online', lastActiveAt: now }]);
  if (selfBesideTabId && selfBesideTabId !== activeId)
    map.set(selfBesideTabId, [{ ...selfParticipant, status: 'online', lastActiveAt: now }]);
  const defaultTabId = tabs[0]?.id ?? activeId;
  const tabFocus = new Map<string, string>(remoteTabFocus);
  for (const p of livePresence) {
    if (p.id === selfParticipant.id) continue;
    if (!tabFocus.has(p.id)) tabFocus.set(p.id, defaultTabId);
  }
  const selfKey = participantKey(selfParticipant);
  const newestByKey = new Map<string, string>();
  for (const [id] of tabFocus) {
    const p = livePresenceById.get(id);
    if (!p || id === selfParticipant.id) continue;
    const key = participantKey(p);
    const held = newestByKey.get(key);
    if (held === undefined || (lastSeen.get(id) ?? now) > (lastSeen.get(held) ?? now)) {
      newestByKey.set(key, id);
    }
  }
  for (const [id, tabId] of tabFocus) {
    if (id === selfParticipant.id) continue;
    const p = livePresenceById.get(id);
    if (!p) continue;
    const key = participantKey(p);
    if (key === selfKey || newestByKey.get(key) !== id) continue;
    const lastActiveAt = lastSeen.get(id) ?? now;
    const idleStatus = statusFromIdleMs(now - lastActiveAt);
    const status =
      idleStatus === 'offline'
        ? 'offline'
        : idleStatus === 'away'
          ? 'away'
          : tabId === activeId
            ? 'online'
            : 'away';
    const withStatus: P = { ...p, status, lastActiveAt };
    const bucket = map.get(tabId);
    if (bucket) bucket.push(withStatus);
    else map.set(tabId, [withStatus]);
    // On screen beside it too: the same person, with the status that tab earns from our side.
    const besideTabId = remoteBesideTabs?.get(id);
    if (besideTabId && besideTabId !== tabId) {
      const besideStatus =
        idleStatus === 'online' && besideTabId === activeId
          ? 'online'
          : status === 'offline'
            ? 'offline'
            : 'away';
      const beside: P = { ...p, status: besideStatus, lastActiveAt };
      const besideBucket = map.get(besideTabId);
      if (besideBucket) besideBucket.push(beside);
      else map.set(besideTabId, [beside]);
    }
  }
  return map;
}

// Remote cursor rows joined with presence (fresh colour + name) and
// filtered to the active tab, dropping self + off-canvas (null) cursors, and the cursor of a peer who walks a
// character on the tab (`walkers`, livehuddle's): their character already shows them, so a cursor and its name pill
// beside it doubled every person (livehuddle's docs/specs/008-canvas/avatar-mode.md "Cursors while walking").
export function buildRemoteCursorRows(
  remoteCursors: ReadonlyMap<string, RemoteCursor | null>,
  livePresenceById: ReadonlyMap<string, PresentPerson>,
  selfId: string,
  activeId: string,
  walkers?: ReadonlySet<string>,
): CursorRow[] {
  const rows: CursorRow[] = [];
  for (const [id, pos] of remoteCursors) {
    if (!pos) continue;
    if (id === selfId) continue;
    if (pos.tabId !== activeId) continue;
    if (walkers?.has(id)) continue;
    const p = livePresenceById.get(id);
    if (!p) continue;
    rows.push({
      id,
      name: p.name,
      color: p.color,
      x: pos.x,
      y: pos.y,
      ...(p.picture ? { picture: p.picture } : {}),
      ...(pos.anchor ? { anchor: pos.anchor } : {}),
    });
  }
  return rows;
}

// Laser-trail rows for the overlay: the local trail first, then any peers
// whose latest sample is on the active tab and who are still present.
export function buildLaserTrailRows<Config>(input: {
  localLaserTrail: LaserPoint[];
  remoteLaserTrails: Map<string, { tabId: string; points: LaserPoint[]; config?: Config }>;
  livePresenceById: ReadonlyMap<string, PresentPerson>;
  selfId: string;
  selfColor: string;
  activeId: string;
  // Our own pen (docs/specs/008-canvas/laser-panel.md). Peers' pens arrive with their samples; ours is
  // read straight from the panel's state, so our trail never lags a change we
  // just made.
  selfLaserConfig?: Config;
}): LaserTrailRow<Config>[] {
  const {
    localLaserTrail,
    remoteLaserTrails,
    livePresenceById,
    selfId,
    selfColor,
    activeId,
    selfLaserConfig,
  } = input;
  const rows: LaserTrailRow<Config>[] = [];
  if (localLaserTrail.length > 0) {
    rows.push({
      participantId: selfId,
      color: selfColor,
      points: localLaserTrail,
      config: selfLaserConfig,
    });
  }
  for (const [id, entry] of remoteLaserTrails) {
    if (id === selfId) continue;
    if (entry.tabId !== activeId) continue;
    const p = livePresenceById.get(id);
    if (!p) continue;
    rows.push({ participantId: id, color: p.color, points: entry.points, config: entry.config });
  }
  return rows;
}

// Per-element map of which remote participants have it selected (for the
// on-element badges). Drops self + null (deselected) entries, and like
// cursors and lasers, entries scoped to a DIFFERENT tab: element ids
// aren't unique across tabs in older documents (tab duplication used to
// copy them verbatim), so an unscoped badge also LOCKED the same-id
// element on other tabs via each editor's selection lock.
export function buildRemoteSelectionsByElement(
  remoteSelections: ReadonlyMap<string, RemoteSelection>,
  livePresenceById: ReadonlyMap<string, PresentPerson>,
  selfId: string,
  activeTabId: string,
  // Whether a badge carries the peer's picture (livedesign's does).
  { pictures }: { pictures: boolean },
): Map<string, RemoteSelector[]> {
  const out = new Map<string, RemoteSelector[]>();
  for (const [participantId, selection] of remoteSelections) {
    const held = heldElementIds(selection);
    if (selection.tabId !== undefined && selection.tabId !== activeTabId) continue;
    if (participantId === selfId) continue;
    const participant = livePresenceById.get(participantId);
    if (!participant) continue;
    const selector: RemoteSelector = {
      id: participant.id,
      name: participant.name,
      color: participant.color,
      holds: participant.role !== 'view',
      ...(pictures && participant.picture ? { picture: participant.picture } : {}),
    };
    for (const elementId of held) {
      const list = out.get(elementId) ?? [];
      list.push(selector);
      out.set(elementId, list);
    }
  }
  return out;
}
