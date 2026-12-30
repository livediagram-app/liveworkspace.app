// Agent changesets (docs/specs/024-agents/agent-changesets.md): the constants, headers, id
// pattern, error codes and wire types the api, the MCP, the CLI and the editor share
// (docs/specs/024-agents/blueprints/agent-changesets.md, CS35).

import type { ElementOp, Tab } from '@livesites/design';
import { MAX_TAB_BYTES } from '@liveworkspace/api-schema/tab-size';
import { TRASH_DAYS_MAX } from './trash';

// ---------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------

// Under the room's 256 KiB frame cap with room for the op's metadata.
export const CHANGESET_RELAY_MAX_BYTES = 192 * 1024;
// How far back a save without `X-Changeset-Seen` (a bundle older than changesets) is merged.
export const CHANGESET_MERGE_WINDOW_MS = 10 * 60 * 1000;
// Matches the Trash: an agent's work can be undone as long as a delete can.
export const CHANGESET_RETENTION_DAYS = TRASH_DAYS_MAX;
export const CHANGESET_RETENTION_MS = CHANGESET_RETENTION_DAYS * 24 * 60 * 60 * 1000;
// The outline in the author's colour.
export const CHANGESET_REVEAL_MS = 1500;
// Changesets from one token within this share one toast.
export const CHANGESET_TOAST_COALESCE_MS = 10_000;
// One D1 row per part: `MAX_TAB_BYTES`, so every part row fits D1's 2,000,000 bytes (CS43).
export const CHANGESET_PART_MAX_BYTES = MAX_TAB_BYTES;
// Records a save's merge reads at once (CS18).
export const CHANGESET_MERGE_PAGE = 20;
export const CHANGESET_LIST_DEFAULT = 20;
export const CHANGESET_LIST_MAX = 100;
export const CHANGESET_ID_LENGTH = 10;
// The room calls the api awaits (CS20).
export const ROOM_SELECTIONS_TIMEOUT_MS = 1500;
export const ROOM_RELAY_TIMEOUT_MS = 2000;
// A `select` op names at most this many ids (CS38).
export const MAX_SELECTION_IDS = 500;
// A tab save repeats a lost compare-and-swap once (CS4).
export const TAB_SAVE_CAS_ATTEMPTS = 2;

// ---------------------------------------------------------------------
// Headers and ids
// ---------------------------------------------------------------------

// The highest changeset revision an editor has applied to the tab it saves.
export const CHANGESET_SEEN_HEADER = 'X-Changeset-Seen';
// Which surface sent a request: `mcp`, `cli` or `editor`; absent means a plain API caller (CS25).
export const CLIENT_HEADER = 'X-Livesites-Client';
// The agent's client name an MCP call carries ("Claude Code"), for the History its writes leave (Work Tracker 1381).
export const AGENT_NAME_HEADER = 'X-Livesites-Agent';
export const CLIENT_KINDS = ['mcp', 'cli', 'editor'] as const;
export type ClientKind = (typeof CLIENT_KINDS)[number];

// `cs_` and 10 lowercase Crockford base32 characters (CS7).
export const CHANGESET_ID_PATTERN = /^cs_[0-9abcdefghjkmnpqrstvwxyz]{10}$/;

// `X-Changeset-Seen`: a decimal integer from 0 to MAX_SAFE_INTEGER, else null (CS19).
export function parseChangesetSeen(header: string | null): number | null {
  if (header === null || !/^\d{1,16}$/.test(header)) return null;
  const value = Number(header);
  return Number.isSafeInteger(value) ? value : null;
}

// The weak ETag a tab read carries (CS5).
export function tabEtag(rev: number): string {
  return `W/"${rev}"`;
}

// The revision a tab read's ETag names; null when it is absent or not one tabEtag wrote.
export function revOfEtag(etag: string | null): number | null {
  const digits = etag === null ? null : /^W\/"(\d{1,16})"$/.exec(etag)?.[1];
  if (!digits) return null;
  const rev = Number(digits);
  return Number.isSafeInteger(rev) ? rev : null;
}

// ---------------------------------------------------------------------
// Result lines
// ---------------------------------------------------------------------

// What a changeset recorded it did, element by element. Agents drew elements until livesites dropped its canvas, so
// only a changeset recorded before then holds any; one written now (a restyle, a revert) records none.
type EditWarning = { code: string; ref?: string; message: string };

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

// One change on a `~` line. Positions use the key `at` with `[x, y]`, arrow ends `from` / `to`
// with a ref or `[x, y]` for a free end, fit to label `widened` / `taller` with the sizes.
type FieldChange = { key: string; from?: JsonValue; to?: JsonValue };

export type ResultLine =
  | {
      mark: '+';
      ref: string;
      kind: string;
      label?: string;
      at?: [number, number];
      size?: [number, number];
      ends?: [string, string];
      styleOf?: string;
    }
  | { mark: '~'; ref: string; changes: FieldChange[] }
  | {
      mark: '-';
      ref: string;
      kind: string;
      label?: string;
      ends?: [string, string];
      reason?: 'pinned' | 'unwrapped' | 'held';
      pinnedTo?: string;
      // With `reason: 'held'`: the container whose removal took it.
      heldBy?: string;
    }
  | {
      mark: '»';
      refs: string[];
      delta?: [number, number];
      reason: 'make room' | 'carried' | 'laid out';
      // How `layout` laid them out; a direction only for the flow style.
      layout?: { style: 'flow' | 'tree' | 'mindmap'; direction?: 'down' | 'right' };
    }
  | { mark: 'container'; ref: string; joined: string[]; left: string[] }
  | { mark: '!'; warning: EditWarning };

// ---------------------------------------------------------------------
// Answers
// ---------------------------------------------------------------------

export type ChangesetCounts = { added: number; changed: number; removed: number };

export type ChangesetWritten = {
  id: string;
  tabId: string;
  rev: number;
  previousRev: number;
  rebasedOver: number;
};

export type ChangesetAuthor = { name: string; color: string };

export type ChangesetSummary = {
  id: string;
  tabId: string;
  rev: number;
  author: ChangesetAuthor;
  agent: boolean;
  // Only to the changeset's author (CS26).
  tokenId?: string;
  summary: string | null;
  counts: ChangesetCounts;
  revertOf: string | null;
  createdAt: number;
};

export type ChangesetDetail = { changeset: ChangesetSummary; results: ResultLine[]; text: string };

export type RevertKept = { id: string; reason: 'changed' | 'gone' | 'present' | 'order' };

export type RevertResponse = {
  changeset: ChangesetWritten | null;
  reverted: number;
  kept: RevertKept[];
  // The page lint went with the elements it read; kept as null for the CLIs that read it.
  lint: null;
};

// ---------------------------------------------------------------------
// The room op
// ---------------------------------------------------------------------

// One changeset, sequenced by the site's room in one log slot. `elementOps` is absent and
// `refetch` set when they exceed CHANGESET_RELAY_MAX_BYTES; `touched` then names every id. `tab`
// carries a created tab's non-element fields (CS23). `agentKey` is a one-way digest of the token
// id, present only for an agent's changeset (CS22). `prevRev` is the tab's previous changeset
// revision, so an editor notices one it missed (CS21).
export type ChangesetRoomOp = {
  kind: 'changeset';
  tabId: string;
  id: string;
  rev: number;
  prevRev: number | null;
  author: ChangesetAuthor;
  agentKey?: string;
  summary?: string;
  counts: ChangesetCounts;
  elementOps?: ElementOp[];
  touched?: string[];
  refetch?: true;
  tab?: Omit<Tab, 'elements'>;
  revertOf?: string;
};
