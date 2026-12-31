// Pure aggregation of realtime presence state into the row shapes the
// editor renders: per-tab presence buckets and remote cursor rows. Lifted out of
// useEditorState so this join logic (presence x tab-focus x idle, scoped
// to the active tab and filtered to live participants) is unit-testable
// without standing up the room. `now` and the last-seen map are passed in
// rather than read from Date.now() / a ref, keeping the functions pure.
import {
  participantKey,
  statusFromIdleMs,
  type Participant,
} from '@liveworkspace/workbench/lib/identity';
// Row shapes the builders below return. Module-private: only this file's own
// functions name them, so they carry no `export` (consumers get the inferred
// return types).
type CursorRow = {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  picture?: string;
};
// Group participants by the tab they're focused on, so each TabBar entry
// renders the right avatar dots. Always includes the local participant on
// their active tab; remote peers without a tab-focus op yet default to the
// first tab. Status is per-viewer (on my tab -> online, elsewhere -> away)
// unless idle has dragged them to away/offline. Returns an empty map for
// private (unshared) sites.
//
// One person, one avatar (docs/specs/012-collaboration/collaborator-enhancements.md): the room mints an id per socket, so the
// same browser open in two tabs arrives as two peers. Every tab in a browser
// shares one collab key (`participantKey`), so connections are collapsed on
// it: our own other tabs are dropped (we already sit on our active tab), and
// a peer with several keeps only their most recently active connection,
// which is the tab they are actually looking at.
export function buildParticipantsByTab(input: {
  siteShareable: boolean;
  // A team site (docs/specs/013-workspace/team-shared-sites.md) is collaborative for its members even
  // with no share link, so tab presence shows there too.
  siteTeamId: string | null;
  // An agent is present (docs/specs/024-agents/agent-presence.md): a personal site's stack shows too, so its
  // owner sees their agent.
  agentsPresent?: boolean;
  activeId: string;
  selfParticipant: Participant;
  tabs: { id: string }[];
  remoteTabFocus: Map<string, string>;
  // The tab in each person's other pane while they work side by side (docs/specs/007-editor/split-view.md
  // "Presence"): they show on that tab's pill too. Peers by id; ourselves apart.
  remoteBesideTabs?: ReadonlyMap<string, string>;
  selfBesideTabId?: string | null;
  livePresence: Participant[];
  livePresenceById: Map<string, Participant>;
  lastSeen: ReadonlyMap<string, number>;
  now: number;
}): Map<string, Participant[]> {
  const {
    siteShareable,
    siteTeamId,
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
  const map = new Map<string, Participant[]>();
  if (!siteShareable && !siteTeamId && !agentsPresent) return map;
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
    const withStatus: Participant = { ...p, status, lastActiveAt };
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
      const beside: Participant = { ...p, status: besideStatus, lastActiveAt };
      const besideBucket = map.get(besideTabId);
      if (besideBucket) besideBucket.push(beside);
      else map.set(besideTabId, [beside]);
    }
  }
  return map;
}

// Remote cursor rows joined with presence (fresh colour + name) and
// filtered to the active tab, dropping self + off-canvas (null) cursors.
export function buildRemoteCursorRows(
  remoteCursors: Map<string, { tabId: string; x: number; y: number } | null>,
  livePresenceById: Map<string, Participant>,
  selfId: string,
  activeId: string,
): CursorRow[] {
  const rows: CursorRow[] = [];
  for (const [id, pos] of remoteCursors) {
    if (!pos) continue;
    if (id === selfId) continue;
    if (pos.tabId !== activeId) continue;
    const p = livePresenceById.get(id);
    if (!p) continue;
    rows.push({
      id,
      name: p.name,
      color: p.color,
      x: pos.x,
      y: pos.y,
      ...(p.picture ? { picture: p.picture } : {}),
    });
  }
  return rows;
}
