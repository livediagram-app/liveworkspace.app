// The item store on the wire (docs/specs/026-plan/items.md, blueprint item-store.md "Interfaces and
// contracts"). Item shapes come from @liveplanner/items; these are the request and response bodies.

import type { CardPreview } from '@liveplanner/project';
import type {
  Item,
  ItemAssistant,
  ItemCreate,
  ItemHistoryEntry,
  ItemMove,
  ItemPatch,
  ItemPerson,
  ItemTypeCatalogue,
  ItemTypeDef,
  PlanBoardOutline,
  PlanStatusName,
  PullRequestStatus,
} from '@liveplanner/items';

// The item shapes the api projects, re-exported so the OpenAPI generator finds them here.
export type { CardPreview } from '@liveplanner/project';
export type {
  Item,
  ItemCreate,
  ItemFields,
  ItemFieldValue,
  ItemHistoryChange,
  ItemHistoryEntry,
  ItemHistoryTag,
  ItemHistoryValue,
  ItemMove,
  ItemPatch,
  ItemPerson,
  ItemPlace,
  ItemTypeCatalogue,
  ItemTypeDef,
  CustomFieldDef,
  CustomFieldKind,
  PlanBoardOutline,
  PlanBoardKind,
  PlanColumnOutline,
  PlanStatusName,
  PullRequestChecks,
  PullRequestState,
  PullRequestStatus,
} from '@liveplanner/items';

// GET /api/projects/:id/items[?tabId=][&include=calculated]: the store, or the items one tab shows.
export type ItemsResponse = {
  items: Item[];
  rev: number;
  /** Asked for with include=calculated: each card's Calculated field values (a count, a whole percentage, a
   *  Formula's number, text, true or false or ISO day, or null), by card id then field id; only cards whose type has
   *  a Calculated field. Worked out as read, never stored. */
  calculated?: Record<string, Record<string, number | string | boolean | null>>;
  /** For a plan connected to GitHub (docs/specs/026-plan/github-pull-requests.md "Pull request state on cards"): the
   *  state of each pull request the answered cards link, by a field or by naming them. Absent for a plan with no
   *  connection, and for a Community visitor. */
  pullRequests?: PullRequestStatus[];
};

// GET /items?fields=...: a page of the cards holding only the fields asked for (docs/specs/015-api/api.md "Sheet rows
// for a site"), never who made them, their comments or anything else.
export type ItemFieldsResponse = {
  items: (Pick<Item, 'id' | 'type' | 'rank' | 'createdAt' | 'updatedAt'> & {
    fields: Record<string, unknown>;
  })[];
  /** The id to ask `after` for the next page; absent on the last. */
  next?: string;
};

// One item as written: POST /items, PATCH /items/:itemId, POST .../move, POST .../vote.
export type ItemResponse = { item: Item; rev: number };

// GET /api/projects/:id/items/assistants (docs/specs/026-plan/items.md "Who it can be handed to"): the AI assistants
// the plan remembers, newest first; none for a tab-scoped link or a Community visitor.
export type ItemAssistantsResponse = { assistants: ItemAssistant[] };

// GET /api/projects/:id/items/:itemId/history (docs/specs/026-plan/items.md "History"): the card's history, newest
// first, grouped. An author is named by name and colour; `mine` marks the caller's own. `visited` is every state the
// kept history shows the card in, read before grouping (docs/specs/026-plan/card-conditions.md "The status track"):
// grouping merges quick moves, so the entries alone can miss a state passed through.
export type ItemHistoryResponse = { entries: ItemHistoryEntry[]; visited: string[] };

// GET /api/projects/:id/items/:itemId/preview[?tabId=]: the card as the Inbox draws it, what its Detailed face shows
// (docs/specs/026-plan/items.md "In the Inbox").
export type ItemPreviewResponse = { preview: CardPreview };

// What a patch or a move may add to its change: the write is an undo or redo, so a card type's left-out
// statuses do not refuse it (docs/specs/026-plan/item-types.md "An item type").
type ItemUndoFlag = {
  /** Marks an undo or redo of an earlier change: lets it restore a status the card's type leaves out. */
  undo?: true;
};

// What a card write may add to name itself: sent again under the same name (its answer was lost), it changes nothing
// and is answered with the card as it is now, `rev` -1 (docs/specs/015-api/api.md "Storage").
type ItemSendId = {
  /** Names this write (a UUID), so one sent again counts once. Kept 30 days. */
  sendId?: string;
};

// POST /api/projects/:id/items/:itemId: the change, optionally marked as an undo or redo.
export type ItemPatchRequest = ItemPatch & ItemUndoFlag & ItemSendId;

// POST /api/projects/:id/items/:itemId/move: the move, optionally marked as an undo or redo.
export type ItemMoveRequest = ItemMove & ItemUndoFlag & ItemSendId;

// POST /api/projects/:id/items/bulk: template seeds and an offline project's items.
export type ItemsBulkRequest = { items: ItemCreate[] };

// POST /api/projects/:id/items/import: one part of a whole import (an import from another tool, docs/specs/026-plan/
// tracker-import.md "The import"), as `importParts` (@liveplanner/items) cuts it. Every part but the last is held aside
// (202 ItemsImportStaged); the last lands every card in one transaction (201 ItemsResponse), or none.
export type ItemsImportRequest = {
  /** Names the import's held parts: 8 to 64 letters, digits, `-` or `_` (a UUID). */
  importId: string;
  /** This part's place, from 0. */
  part: number;
  /** How many parts the import has; the part numbered `parts - 1` lands it. */
  parts: number;
  /** Up to 200 cards. */
  items: ItemCreate[];
};

// A part held aside: how many of the import's cards the plan holds so far.
export type ItemsImportStaged = { staged: number };

// POST /api/projects/:id/items/import/people: an agent's import matching the file's people to the plan's team by email
// (docs/specs/026-plan/tracker-import.md "Agents"). Answered only for a joined member of the plan's team; anyone else
// is answered no match for every email.
export type ItemsImportPeopleRequest = {
  /** 1 to 1,000 emails, each at most 320 characters. */
  emails: string[];
};

// One entry per email asked, in its order: the team member it belongs to, or null. Never an email.
export type ItemsImportPeople = { people: (ItemPerson | null)[] };

// POST /api/projects/:id/items/patches: up to 200 items changed in one write (a card type's or a removed column's
// cards to the Trash), optionally marked as an undo or redo. `merge` marks a merge (docs/specs/026-plan/items.md
// "Merging cards"): the card kept and the card merged into it, which this write must send to the Trash. An Editor's
// alone; the api moves any link to `from` the write left out, records the merge on both cards and adds `from`'s
// comment threads to `keep`.
export type ItemsPatchRequest = {
  items: (ItemPatch & { id: string } & ItemSendId)[];
  merge?: { keep: string; from: string };
} & ItemUndoFlag;

// POST /api/projects/:id/items/moves: up to 200 items moved in one write, in order (a group dragged on a board, a
// selection's Move To; docs/specs/026-plan/items.md "Move many"), optionally marked as an undo or redo. A move may name
// an item moved earlier in the list as its neighbour, so the group lands together.
export type ItemsMoveRequest = {
  items: (ItemMove & { id: string } & ItemSendId)[];
} & ItemUndoFlag;

// POST /api/projects/:id/items/tally: a session vote's tally, up to 200 cards, added when its host ends it. `field` is
// the Votes field it counts in (the built-in `votes` when absent, or a custom Votes field's id); a card whose type
// does not offer it takes its dots in the built-in.
export type ItemsTallyRequest = {
  items: ({ id: string; votes: Record<string, number> } & ItemSendId)[];
  field?: string;
};

// POST /api/projects/:id/items/:itemId/time (docs/specs/026-plan/item-types.md "Time Spent"): one time write to the
// card's Time Spent field `field`: `start` (the caller's timer, with its id), `stop` (a timer, its time recorded as
// entry `entry`), `add` (a manual entry of whole `minutes`), `remove` (an entry or a running timer, by id) or `put` (an
// entry put back as it was, with its person; the undo of a remove). Answered with the card as stored.
// POST /api/projects/:id/items/:itemId/session (docs/specs/026-plan/session-tabs.md "History"): a Session tab's
// outcome for the card, kept in its history as an entry tagged `session`. Nothing on the card is written. 204.
export type ItemSessionRequest = {
  /** The session kind: `refinement`, `planning` (Sprint Planning), `triage` (Bug Triage), `review` (Sprint Review) or `standup` (Stand-up). */
  session: 'refinement' | 'planning' | 'triage' | 'review' | 'standup';
  /** What the session decided, one its kind offers: `refined`, `skipped` or `flagged` (Refinement); `committed` or `skipped` (Sprint Planning); `accepted`, `closed`, `skipped` or `flagged` (Bug Triage); `reviewed` or `skipped` (Sprint Review); `discussed` or `flagged` (Stand-up). */
  outcome:
    | 'refined'
    | 'skipped'
    | 'flagged'
    | 'committed'
    | 'accepted'
    | 'closed'
    | 'reviewed'
    | 'discussed';
  /** A reason, at most 200 characters: a Close's (with `closed`), or a Stand-up's Blocked reason (with its `flagged`). */
  reason?: string;
  /** The id of the card a closed card duplicates, a card of this plan other than itself; only with `closed`. */
  duplicateOf?: string;
  /** The outcome was taken back (Undo Outcome, Undo Last). */
  undone?: true;
};

export type ItemTimeRequest = {
  field: string;
  /** How long ago the write was made, in milliseconds, when it waited to be sent (made offline): it is recorded at that moment. */
  ago?: number;
} & ItemSendId &
  (
    | { op: 'start'; timer: string }
    | { op: 'stop'; timer: string; entry: string }
    | { op: 'add'; entry: string; minutes: number }
    | { op: 'remove'; entry: string }
    | {
        op: 'put';
        entry: { id: string; by: string; minutes: number; at: number };
        person: { id: string; name: string; color: string };
      }
  );

// The room op every item write sends (system kind). `upserts` and `removed` are empty for a
// session scoped to one tab: it refetches the items its tab shows.
// `by`: who wrote it, when a person did (absent from an import, a form, or an op sent before it was named).
// `agent`: the write came through an API token (an agent acting for `by`), so even `by`'s own screen marks it
// (liveworkspace/docs/specs/011-workbench/peer-activity.md "Off the canvas").
export type ItemsRoomOp = {
  kind: 'items';
  upserts: Item[];
  removed: string[];
  rev: number;
  by?: ItemPerson;
  agent?: true;
};

// PUT /api/projects/:id/item-types (docs/specs/026-plan/item-types.md "Storage and sync"): the
// project's type catalogue, whole, or null to go back to the built-in types. `expectedRev` names the
// catalogue's revision the change was made to (the project's `itemTypesRev`); when it has moved on the
// write is refused, 409 `item_types_stale` with the stored catalogue and revision (ItemTypesStale), so the
// caller re-applies its change to them. Left out, the write lands whatever is stored. The answer is the
// catalogue as stored, with its new revision.
export type ItemTypesRequest = { itemTypes: ItemTypeCatalogue | null; expectedRev?: number };
export type ItemTypesResponse = { itemTypes: ItemTypeCatalogue | null; itemTypesRev: number };
export type ItemTypesStale = {
  error: 'item_types_stale';
  itemTypes: ItemTypeCatalogue | null;
  itemTypesRev: number;
};

// The room op a catalogue write sends (system kind), to every session including tab-scoped ones.
export type ItemTypesRoomOp = {
  kind: 'item-types';
  itemTypes: ItemTypeCatalogue | null;
  // Absent from an op sent before the catalogue had a revision.
  itemTypesRev?: number;
};

// GET /api/projects/:id/plan (docs/specs/026-plan/plan-agents.md "Reading the plan"): the project's Plan boards
// with their columns, the statuses they name (each once) and the card types, for agents. A tab-scoped link passes
// tabId and gets that tab's boards.
// A tab as the plan read names it (docs/specs/026-plan/plan-agents.md "Reading the plan": tabs).
export type PlanTabOutline = {
  id: string;
  name: string;
  // What the tab is (diagram, board, sheet, dashboard, form).
  kind: string;
  // Its theme, when it has one of its own.
  theme?: string;
  // A Sheet tab's sheets, in canvas order.
  sheetIds?: string[];
  // A connected tab, which stands for another file.
  connected?: true;
};

export type PlanResponse = {
  boards: PlanBoardOutline[];
  statuses: PlanStatusName[];
  types: readonly ItemTypeDef[];
  // Every tab the caller may read, in order; absent from an api older than forms for agents.
  tabs?: PlanTabOutline[];
  // The catalogue's revision, for a change of card types to name as its `expectedRev`.
  itemTypesRev: number;
};

// The pictures uploaded for a plan, as `POST /api/images/grants?p=` answers them (docs/specs/015-api/api.md): what an
// agent may place on its cards (docs/specs/015-api/mcp-server.md §4.5b), each with its upload's name, size and type,
// which an Attachments entry is made from. A request asks about at most IMAGE_GRANT_CHECK_MAX ids: a change_items
// call's pictures, a Several Images field's 20 on each of five cards.
export const IMAGE_GRANT_CHECK_MAX = 100;

export type GrantedImage = {
  id: string;
  name: string | null;
  size: number;
  type: string;
};

export type ImageGrantsResponse = { images: GrantedImage[] };
