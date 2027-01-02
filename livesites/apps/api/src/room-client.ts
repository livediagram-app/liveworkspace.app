import {
  ledgerCommentAuthors,
  mergeLedgerIntoTab,
  type ElementDelta,
  type Tab,
  type TabLedger,
} from '@livesites/design';
import {
  AGENT_PRESENCE_ACTIVITY_TTL_MS,
  ROOM_RELAY_TIMEOUT_MS,
  ROOM_SELECTIONS_TIMEOUT_MS,
  type ChangesetRoomOp,
  type ComponentRoomOp,
  type RoomOp,
} from '@livesites/api-schema';
import type { AgentPresenceWrite } from '@liveworkspace/api-kit/room-agent-presence';
import {
  createRoomClient,
  roomMutationInit,
  type RoomSelection,
} from '@liveworkspace/api-kit/room-client';
import type { Env } from './types';

// The worker's calls into a site's realtime room (docs/specs/012-collaboration/collab-race-hardening.md): reading its
// collaboration ledger to merge a save, and handing it a change the api made. The calls live once in
// @liveworkspace/api-kit/room-client; this binds them to the site's room, its `siteId` and its `site-meta` op.
const room = createRoomClient<Env, 'siteId', Tab, TabLedger>({
  // Every server-stored site has a room (docs/specs/024-agents/agent-changesets.md "Rooms for personal sites"):
  // an agent is a second writer even on a site nobody else can open.
  roomStub: (env, siteId) => env.SITE_ROOM.get(env.SITE_ROOM.idFromName(siteId)),
  idKey: 'siteId',
  metaKind: 'site-meta',
  relayTimeoutMs: ROOM_RELAY_TIMEOUT_MS,
  selectionsTimeoutMs: ROOM_SELECTIONS_TIMEOUT_MS,
  activityTtlMs: AGENT_PRESENCE_ACTIVITY_TTL_MS,
  mergeLedgerIntoTab,
  ledgerCommentAuthors,
});

export { parseRoomCursor, RoomUnavailableError } from '@liveworkspace/api-kit/room-client';
export type { RoomSelection };

// A room call that gives up after `ms`: the api never waits on a room longer than that.
export const roomFetch: (
  env: Env,
  siteId: string,
  path: string,
  init: RequestInit | undefined,
  ms: number,
) => Promise<Response> = room.roomFetch;

// Merge the room's collaboration ledger into a tab a client is saving (collab-race-hardening.md phase 3): the fetch
// runs alongside the save's own reads, and the apply folds in only what the saver had not seen.
export const fetchRoomLedger = room.fetchRoomLedger;
export const applyRoomLedger = room.applyRoomLedger;

// A change the api itself wrote (a view-role visitor's comment), as the `el-delta` an editor's own sends.
export const relayElementDelta: (
  env: Env,
  siteId: string,
  tabId: string,
  elementId: string,
  delta: ElementDelta,
) => Promise<boolean> = room.relayElementDelta;

// One changeset into the room's ordered stream (docs/specs/024-agents/agent-changesets.md "The write path" step 7).
export const relayChangeset: (env: Env, siteId: string, op: ChangesetRoomOp) => Promise<boolean> =
  room.relayChangeset;

// One main of the component library as a write stored it (docs/specs/009-elements/components.md "Sharing,
// collaboration and storage"), into the room's ordered stream like a changeset: sequenced, kept for catch-up, sent to
// everyone (a tab-scoped session only when its tab is in `tabIds`, room-scope.ts). It never fails the write: the
// library already holds the main, and an editor reads it again on an instance it cannot draw.
export async function relayComponent(
  env: Env,
  siteId: string,
  op: ComponentRoomOp,
): Promise<boolean> {
  const fields = { siteId, componentId: op.component.id };
  try {
    const res = await roomFetch(
      env,
      siteId,
      '/mutation',
      roomMutationInit(op),
      ROOM_RELAY_TIMEOUT_MS,
    );
    if (res.ok) return true;
    console.warn('[components] relay-failed', { ...fields, error: `status ${res.status}` });
  } catch (err) {
    console.warn('[components] relay-failed', { ...fields, error: String(err) });
  }
  return false;
}

// A site an agent renamed, as the site-meta op an editor's own rename sends.
export const relaySiteRename: (
  env: Env,
  siteId: string,
  name: string,
  tabs: readonly {
    id: string;
    name: string;
    orderIndex: number;
    folder?: string;
    folderColor?: string;
  }[],
) => Promise<boolean> = room.relayItemRename;

// A tab the api renamed (CS42), as the same tab-meta op an editor's own rename sends.
export const relayTabRename: (
  env: Env,
  siteId: string,
  tabId: string,
  name: string,
) => Promise<boolean> = room.relayTabRename;

// A tab saved with no room open to say so: everyone reads it as stored.
export const relayTabSaved: (
  env: Env,
  siteId: string,
  tabId: string,
  rev: number,
) => Promise<boolean> = room.relayTabSaved;

// The ops an editor's own edit sends, for a write an agent made (its site changes, a restyle, a section's thread). Each
// logged under the caller's tag; answers how many reached the room.
export const relayRoomOps: (
  env: Env,
  siteId: string,
  ops: readonly RoomOp[],
  tag: string,
) => Promise<number> = room.relayRoomOps;

// Every selection on the tab (docs/specs/024-agents/agent-changesets.md "Held elements"); null when the room cannot
// answer in time.
export const readRoomSelections = room.readRoomSelections;

// Tell every socket in a site's room that a share link changed: revoked or rescoped
// (docs/specs/013-workspace/tab-scoped-share-links.md).
export const broadcastShareOp = room.broadcastShareOp;

// Agent presence in the room (docs/specs/024-agents/blueprints/agent-presence.md "Room").
type AgentPresenceRoomWrite = AgentPresenceWrite & { siteId: string };

export const putAgentPresence: (
  env: Env,
  write: AgentPresenceRoomWrite,
) => Promise<
  { ok: true; expiresAt: number; created: boolean } | { ok: false; error: 'agent_presence_full' }
> = room.putAgentPresence;

export const deleteAgentPresence: (
  env: Env,
  siteId: string,
  tokenId: string,
  tabId: string,
) => Promise<boolean> = room.deleteAgentPresence;

// A token's changeset or read refreshes its presence on the tab for the activity window (spec "Presence").
export const refreshAgentPresence: (
  env: Env,
  write: Omit<AgentPresenceRoomWrite, 'mode' | 'status' | 'focus' | 'ttlMs'>,
) => Promise<void> = room.refreshAgentPresence;
