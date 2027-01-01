// The index's fixed names and numbers (liveworkspace/docs/specs/004-index/one-explorer-contracts.md). Both sides read
// these, so the Explorer, the apps and the index can never disagree on a limit.

// The apps, and the one kind of item each makes: the word people see. livehuddle (a Space) is registered before its
// launch (liveworkspace/docs/specs/002-architecture/integrating-an-app.md "Registered before launch").
export const APPS = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
  'livesites',
] as const;
export type App = (typeof APPS)[number];

export const KINDS = [
  'canvas',
  'plan',
  'document',
  'design',
  'space',
  'knowledgebase',
  'site',
  // A file somebody uploaded (liveworkspace/docs/specs/006-media/files.md): the platform's own, made by no app.
  'file',
] as const;
export type Kind = (typeof KINDS)[number];

export const APP_KINDS: Record<App, Kind> = {
  livediagram: 'canvas',
  liveplanner: 'plan',
  livedocuments: 'document',
  livedesign: 'design',
  livehuddle: 'space',
  liveknowledge: 'knowledgebase',
  livesites: 'site',
};

// What a file's item says its app is: the platform's own. Never one of APPS: no app makes, opens or keeps a file, so
// anything that goes to an item's app asks `isApp` first.
export const FILE_APP = 'liveworkspace';
export const FILE_KIND = 'file';
/** Whose an item is: an app's, or a file. */
export type ItemApp = App | typeof FILE_APP;
export const isItemApp = (value: unknown): value is ItemApp => value === FILE_APP || isApp(value);
/** A caller that knows what a file is says so here on every call: without it lists leave files out, so a page or a
 *  tool from before there were any is never handed an item of no app it knows. */
export const INDEX_FILES_HEADER = 'X-Index-Files';

export const isApp = (value: unknown): value is App =>
  typeof value === 'string' && (APPS as readonly string[]).includes(value);

// view < participate < edit.
export const LEVELS = ['view', 'participate', 'edit'] as const;
export type Level = (typeof LEVELS)[number];

export const isLevel = (value: unknown): value is Level =>
  typeof value === 'string' && (LEVELS as readonly string[]).includes(value);

// Whether `have` is at least `need`.
export const levelAtLeast = (have: Level, need: Level): boolean =>
  LEVELS.indexOf(have) >= LEVELS.indexOf(need);

// A folder card's look inside (`GET /folders/previews`): this many folders a request, this many of each one's
// newest items, and its count stops here (the card says "1000+").
export const FOLDER_PREVIEW_IDS_MAX = 60;
export const FOLDER_PREVIEW_ITEMS = 4;
export const FOLDER_PREVIEW_COUNT_CAP = 1000;

// Many items looked up at once (`POST /items/lookup`): at most this many ids a request.
export const ITEM_LOOKUP_IDS_MAX = 200;

// Where Community posts' items stand (`POST /app/community/states`, the Community's sweep,
// liveworkspace/docs/specs/007-community/community.md "The sweep"): at most this many posts a request.
export const COMMUNITY_STATES_MAX = 100;

// The scopes of a shared tab's holders (`POST /app/item-scopes`, one-explorer-contracts.md "A shared tab stays in one
// scope"): at most this many ids a request, more than a drain's holders (DRAIN_SHARES) and the item itself.
export const ITEM_SCOPES_MAX = 100;

// An item's scope as the index has it: its team, else its owner. `away`: archived or in the Trash (absent from an index
// that does not say).
export type ItemScopeAnswer = { id: string; team: string | null; owner: string; away?: boolean };

// Where a Community post's item stands, as the index reads it: `gone` (missing, or another app's), `away` (in the Trash,
// archived, or its link no longer the item's), `closed` (behind a share password or sign-in rule) or `public`. By the
// rule before the spaces', a closed account's is also `gone`, another owner's `away` and a team's `closed`.
export const ITEM_COMMUNITY_STATES = ['public', 'closed', 'away', 'gone'] as const;
export type ItemCommunityState = (typeof ITEM_COMMUNITY_STATES)[number];

export const isItemCommunityState = (value: unknown): value is ItemCommunityState =>
  typeof value === 'string' && (ITEM_COMMUNITY_STATES as readonly string[]).includes(value);

// One post asked about: its item, its community link's code, and who made it. `spaces`: by the rule of the space its item
// is in (liveworkspace/docs/specs/007-community/community.md "Who may publish, edit and remove"), under which neither
// whose item it is nor its team closes it. Left out, the rule before it.
export type CommunityStateAsk = { id: string; code: string; owner: string; spaces?: true };
// `spaces` back says the answer is by that rule, with its team's organisation (null for none) and `off` while the
// organisation has Community publishing off.
export type CommunityStateAnswer = {
  id: string;
  state: ItemCommunityState;
  spaces?: true;
  organisation?: string | null;
  off?: true;
};

// Where an item and a person stand for the Community (`GET /items/:id/community`), as accounts says now.
export type CommunityStanding = {
  // They are in the item's space, and they run it (a team's admin or its organisation's; a My Work's owner).
  joined: boolean;
  admin: boolean;
  // Their own My Work, somebody else's, or a team, and its name (null for their own).
  space: 'mine' | 'my_work' | 'team';
  spaceName: string | null;
  organisation: string | null;
  organisationName: string | null;
  // Its organisation, if any, lets its spaces publish.
  publishing: boolean;
  // In the Trash or Archived.
  putAway: boolean;
};

// Where the index lives. Each app's router forwards `/api/index/*` on its own origin here, so a browser
// calls its own origin.
export const INDEX_API_PATH = '/api/index';
export const INDEX_API_URL = `https://www.liveworkspace.app${INDEX_API_PATH}`;

// An app's server names itself here and carries its key as `Authorization: Bearer <key>`.
export const INDEX_APP_HEADER = 'X-Index-App';
// An app's server acting for an account it has already checked (an API token's, say): the account's id,
// and the teams it has joined, comma-separated. Only with the app's key, only for that app's items.
export const INDEX_PERSON_HEADER = 'X-Index-Person';
export const INDEX_TEAMS_HEADER = 'X-Index-Teams';
export const DELEGATED_TEAMS_MAX = 51;
// The Drive mirror acting for a team (005-drive/drive.md "A team's mirror"): the team whose items, folders and Trash
// it reads, as the admin X-Index-Person names. Only with the Drive service's key; X-Index-Teams stays ignored for it.
export const INDEX_DRIVE_TEAM_HEADER = 'X-Index-Drive-Team';
// An item's grant, on every request about the item and as the room's ticket.
export const ITEM_GRANT_HEADER = 'X-Index-Grant';
// A link visitor's share code, and its password when the item has one.
export const SHARE_CODE_HEADER = 'X-Share-Code';
export const SHARE_PASSWORD_HEADER = 'X-Share-Password';

// A grant lasts ten minutes; the editor asks for a fresh one a minute before it runs out.
export const GRANT_LIFETIME_S = 600;
export const GRANT_RENEW_BEFORE_S = 60;
export const GRANT_ALG = 'ES256';
// The grant issuer is `${liveworkspace origin}${INDEX_API_PATH}`; production's:
export const GRANT_ISSUER = INDEX_API_URL;
export const GRANT_JWKS_URL = `${INDEX_API_URL}/jwks`;

// The longest id the index takes from a caller (a folder, a tab, an element, an action): an app keeps the ids it
// makes up for its pushes (a Sheet cell's `<elementId>:<cell>`) within it, or the index refuses the push.
export const INDEX_ID_MAX = 128;

// Lists are paged.
export const LIST_LIMIT_DEFAULT = 50;
export const LIST_LIMIT_MAX = 200;
// How far a list's `counts` (`counts=1`, a space root's kind chips and Files count) walk: past it the answer says `more`.
export const LIST_COUNT_CAP = 2000;

// An item's pushed summary, as JSON.
export const SUMMARY_MAX_BYTES = 2048;
// What one tab may push to the Inbox at once.
export const COLLAB_MAX_THREADS = 500;
export const COLLAB_MAX_ACTIONS = 500;
// The largest body the index takes on any route (its MAX_BODY_BYTES); a collab push is the biggest, so an item caps
// one to fit (`@liveworkspace/index-app` capCollabPush).
export const INDEX_BODY_MAX_BYTES = 512 * 1024;
// A thread's latest text and an action's note, as the index keeps them (longer ones are cut, not refused).
export const COLLAB_TEXT_MAX = 500;
// The ids one thread's people lists (participants, mentioned, agents) may name: more and the index refuses the push.
export const COLLAB_PEOPLE_MAX = 100;
// The tab an item pushes its cards and their threads under (a card isn't on one tab): `PUT /app/items/:id/collab/~cards`.
export const COLLAB_CARDS_TAB = '~cards';
// A tab's suggested edits (an agent's change waiting on a page, liveknowledge): at most this many in one push (more
// and the index refuses it), each's `before` and `after` cut to COLLAB_SUGGESTION_TEXT_MAX and its `reason` to
// COLLAB_SUGGESTION_REASON_MAX (its `agent` to COLLAB_SUGGESTION_AGENT_MAX), so the Inbox shows the change without holding the page's writing.
export const COLLAB_MAX_SUGGESTIONS = 50;
export const COLLAB_SUGGESTION_TEXT_MAX = 2000;
export const COLLAB_SUGGESTION_REASON_MAX = 500;
// Who suggested it, as the app names them ("Claude"): cut to this, as the index cuts every name.
export const COLLAB_SUGGESTION_AGENT_MAX = 200;
// Suggested edits the Inbox lists at most, newest first.
export const INBOX_SUGGESTIONS_MAX = 100;

export const TITLE_MAX = 500;
export const FOLDER_NAME_MAX = 500;
export const SHARE_PASSWORD_MAX = 256;
// The shortest share password the index takes, counted after trimming. One set before this rule keeps working.
export const SHARE_PASSWORD_MIN = 6;
// Live and lapsed links together, per item.
export const SHARE_LINKS_PER_ITEM = 100;
export const SEARCH_MAX = 200;
// Search's words: each must appear in the title or the folder's name. More are refused.
export const SEARCH_WORDS_MAX = 16;
// The most values one list filter (`source`, `intent`, `space`) takes.
export const FILTER_VALUES_MAX = 8;
// An `intent` filter value: the last word of an item's creation intent ("plan:board:kanban" → "kanban").
export const INTENT_WORD = /^[a-z0-9-]{1,32}$/;
export const ITEM_OWNERS = ['me', 'others'] as const;
export type ItemOwner = (typeof ITEM_OWNERS)[number];

// Emptying a Trash (`DELETE /trash`) purges at most this many items a call; a caller asks again while a call purged
// this many (`emptyWholeTrash`), so a Trash of any size empties at one press.
export const EMPTY_TRASH_MAX = 1000;
// How many calls `emptyWholeTrash` makes at most: a bound on one press, far past any Trash a person keeps.
export const EMPTY_TRASH_ROUNDS_MAX = 50;
// The longest the Trash keeps an item (Pro, and every tier with Pro off), and the date of one with no
// stored purge date. Free keeps 7 days (Work Tracker 1582); each item's own date is its `purgeAt`.
export { TRASH_RETENTION_MS } from '@liveworkspace/api-schema/trash';
// An item with nothing in it (its summary's `hasContent` is false, or it never pushed one) and unchanged this long
// is moved to the Trash by the index's daily empty clean-up, with the reason `empty`.
export const EMPTY_ITEM_STALE_MS = 30 * 24 * 60 * 60 * 1000;
// What a `hasContent: false` was judged by (`contentRule`). livedesign and liveplanner first counted elements alone, so
// a design holding only a photo or a model, and a plan holding only a Dashboard's notes, read as empty: the clean-up
// takes theirs only with this rule named, and the Trash keeps what it took before for a person to decide.
export const CONTENT_RULE = 2;
export const CONTENT_RULE_APPS = ['livedesign', 'liveplanner'] as const;
// Opens are recorded at most once a minute per person and item.
export const OPEN_DEBOUNCE_MS = 60 * 1000;
// Most Used counts how many times a person opened an item over this window of UTC days; older days are pruned, so an
// item not opened in it drops off.
export const USE_WINDOW_DAYS = 14;
// How many Most Used items one Recent request may ask for alongside its page (`used`): Home's eight, and New's four
// more so Most Used still fills once New's items leave it (one-explorer.md "Each item shows once").
export const MOST_USED_MAX = 12;
// How many of the most recently made items one first page may ask for alongside it (`newest`, Home's New).
export const NEWEST_MAX = 8;

// The event log (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "The event log"): a short-lived record of
// what happened to items, feeding each item's History, its webhooks and its team's audit log. Where each kind comes
// from:
// - the index, in the batch that makes the change: created, renamed, moved, trashed, restored, shared,
//   unshared and synced (an offline item created again). (Favourites are gone; old `favourited` rows age out unread.)
// - the index, from an item's pushed comment threads and actions (`PUT /app/items/:id/collab/:tab`), so every
//   app that reports its Inbox gets them: commented, comment_resolved, action_assigned, action_done;
// - the index, from who reaches an item through a share link: opened_by_visitor (once per visitor, item and UTC
//   day) and copied_by_visitor (once per visitor and item), in its owner's History alone;
// - an app's server: edited and setting_changed (APP_EVENT_TYPES);
// - liveworkspace accounts (ACCOUNT_EVENT_TYPES): its teams' events, under PLATFORM_APP, for the team audit log.
export const ITEM_EVENT_TYPES = [
  'created',
  'renamed',
  'moved',
  'trashed',
  'restored',
  'shared',
  'unshared',
  'edited',
  'commented',
  'comment_resolved',
  'action_assigned',
  'action_done',
  'synced',
  'opened_by_visitor',
  'copied_by_visitor',
  // Approvals (approvals.md): a request made, an approver's decision, a request cancelled or replaced.
  'approval_requested',
  'approval_approved',
  'approval_changes_requested',
  'approval_cancelled',
  // A setting that decides what others or agents may do with the item, changed (an app's report: liveknowledge's AI
  // Editing, Work Tracker 1657).
  'setting_changed',
] as const;
export const ACCOUNT_EVENT_TYPES = [
  'team_invite_sent',
  'team_joined',
  'team_declined',
  'team_role_changed',
  'team_member_removed',
  'team_renamed',
  'team_ai_key_changed',
  // An admin turned AI off or back on in the team's work (003-accounts/ai-keys.md "No AI for a team or an organisation").
  'team_ai_off_changed',
  // An admin set, replaced or removed the team's square logo (003-accounts/accounts.md "The team's logo").
  'team_logo_changed',
  // Someone shared their My Work (003-accounts/accounts.md "Sharing My Work").
  'my_work_shared',
  // An organisation's change, under the organisation's id (003-accounts/organisations.md "The audit log").
  'organisation_changed',
] as const;
export const EVENT_TYPES = [...ITEM_EVENT_TYPES, ...ACCOUNT_EVENT_TYPES] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export type AccountEventType = (typeof ACCOUNT_EVENT_TYPES)[number];
// What an app may report about one item. `edited` is one event per person, item and UTC day, its time moving on
// with each report, and counts that day towards the person's Most Used.
// `setting_changed` is one event per app-given key (setting-change.ts): a resend changes nothing, and it counts no
// use day.
export const APP_EVENT_TYPES = ['edited', 'setting_changed'] as const;
export type AppEventType = (typeof APP_EVENT_TYPES)[number];
// An agent writing for its person (an API token's request: the MCP server's tools, the CLI, a script), named on the
// item's `edited` and `created` events (one-explorer-contracts.md "The event log", Work Tracker 1381): the door it
// came through, and its name at most this long.
export const ITEM_AGENT_VIAS = ['mcp', 'cli', 'api'] as const;
export type ItemAgentVia = (typeof ITEM_AGENT_VIAS)[number];
export const ITEM_AGENT_NAME_MAX = 80;
// A `setting_changed` report (setting-change.ts): the app's key for it, and each of its words (the setting's name and
// the values it went to and from) at most this long.
export const ITEM_SETTING_KEY_MAX = 64;
export const ITEM_SETTING_TEXT_MAX = 120;
// What a reference to a closed account becomes, in the index, the accounts Worker and each app
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Closing an account"). Shaped like neither an
// account (`user_…`) nor a guest (`guest_…`), so it can never match anyone.
export const ANONYMISED_PERSON = 'deleted';
// The app an account's events (teams) and a team's webhooks are under: liveworkspace.app itself.
export const PLATFORM_APP = 'liveworkspace' as const;
export type EventApp = App | typeof PLATFORM_APP;
// How long the index keeps an event: a daily sweep deletes older ones (their audit log rows stay, kept a year).
export const EVENT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
// Collaboration events one collab push may make; past it, the newest.
export const COLLAB_EVENTS_MAX = 100;
// One History page (`GET /items/:id/history`): this many by default, at most HISTORY_LIMIT_MAX.
export const HISTORY_PAGE = 30;
export const HISTORY_LIMIT_MAX = 100;
// Events one app report may carry.
export const APP_EVENTS_MAX = 100;

// The team audit log (liveworkspace/docs/specs/004-index/team-audit-log.md): what a team's admins can look back on.
// Team-level events only, never a document's content: a team's own, a team item's shares, moves across teams,
// trashes, restores and permanent deletes, and the team's webhooks added or removed.
export const TEAM_AUDIT_ACCOUNT_TYPES = [
  'team_invite_sent',
  'team_joined',
  'team_declined',
  'team_role_changed',
  'team_member_removed',
  'team_renamed',
  // An admin set, replaced, re-modelled or removed the team's AI key (003-accounts/ai-keys.md); never any of the key.
  'team_ai_key_changed',
  // An admin turned AI off or back on in the team's work (003-accounts/ai-keys.md "No AI for a team or an organisation").
  'team_ai_off_changed',
  // An admin set, replaced or removed the team's square logo (003-accounts/accounts.md "The team's logo").
  'team_logo_changed',
  // Someone shared their My Work (003-accounts/accounts.md "Sharing My Work").
  'my_work_shared',
  // An organisation's teams, admins, requests, name, logo or billing changed (003-accounts/organisations.md).
  'organisation_changed',
] as const satisfies readonly AccountEventType[];
export const TEAM_AUDIT_ITEM_TYPES = [
  'shared',
  'unshared',
  'moved',
  'trashed',
  'restored',
  'approval_requested',
  'approval_approved',
  'approval_changes_requested',
  'approval_cancelled',
  'setting_changed',
] as const satisfies readonly EventType[];
// Kinds with no event of their own: a team item deleted for good, a team item's connection (once a webhook) added or
// removed, and the space's Google Drive sync connected, paused, resumed, stopped, disconnected or its folder renamed
// (005-drive/drive.md "Audit").
export const TEAM_AUDIT_OWN_TYPES = [
  'deleted',
  'webhook_added',
  'webhook_removed',
  'drive_connected',
  'drive_disconnected',
  'drive_folder_changed',
  'drive_paused',
  'drive_resumed',
  'drive_stopped',
] as const;
export const TEAM_AUDIT_EVENT_TYPES = [
  ...TEAM_AUDIT_ACCOUNT_TYPES,
  ...TEAM_AUDIT_ITEM_TYPES,
  ...TEAM_AUDIT_OWN_TYPES,
] as const;
export type TeamAuditEventType = (typeof TEAM_AUDIT_EVENT_TYPES)[number];
// How long a row is kept, from when it happened.
export const TEAM_AUDIT_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
// The admins' read (`GET /team-audit`): rows a page by default and at most, and rows one CSV file holds at most.
export const TEAM_AUDIT_PAGE = 50;
export const TEAM_AUDIT_LIMIT_MAX = 100;
export const TEAM_AUDIT_CSV_MAX = 10_000;
// The response header naming where the next CSV file starts, when more rows match than one holds.
export const TEAM_AUDIT_NEXT_CURSOR_HEADER = 'X-Next-Cursor';

/** Each kind as the team's Activity and its CSV name it. */
export const TEAM_AUDIT_EVENT_LABELS: Record<TeamAuditEventType, string> = {
  team_invite_sent: 'Invitation Sent',
  team_joined: 'Joined',
  team_declined: 'Invitation Declined',
  team_role_changed: 'Role Changed',
  team_member_removed: 'Removed or Left',
  team_renamed: 'Team Renamed',
  team_ai_key_changed: 'AI Key Changed',
  team_ai_off_changed: 'AI Turned On or Off',
  team_logo_changed: 'Team Logo Changed',
  my_work_shared: 'My Work Shared',
  organisation_changed: 'Organisation Changed',
  shared: 'Share Link Made',
  unshared: 'Share Link Removed',
  moved: 'Moved',
  trashed: 'Moved to the Trash',
  restored: 'Restored',
  approval_requested: 'Approval Requested',
  approval_approved: 'Approved',
  approval_changes_requested: 'Changes Requested',
  approval_cancelled: 'Approval Cancelled',
  setting_changed: 'Setting Changed',
  deleted: 'Deleted for Good',
  webhook_added: 'Connection Added',
  webhook_removed: 'Connection Removed',
  drive_connected: 'Google Drive Connected',
  drive_disconnected: 'Google Drive Disconnected',
  drive_folder_changed: 'Drive Folder Renamed',
  drive_paused: 'Google Drive Paused',
  drive_resumed: 'Google Drive Resumed',
  drive_stopped: 'Google Drive Stopped',
};

export const isTeamAuditEventType = (value: unknown): value is TeamAuditEventType =>
  (TEAM_AUDIT_EVENT_TYPES as readonly unknown[]).includes(value);

// Share links, as the apps have them today: a lifetime chosen when made, `never` by default.
export const SHARE_LINK_EXPIRIES = ['never', 'week', 'month', 'sixMonths'] as const;
export type ShareLinkExpiry = (typeof SHARE_LINK_EXPIRIES)[number];
export const SHARE_LINK_EXPIRY_MS: Record<Exclude<ShareLinkExpiry, 'never'>, number> = {
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000,
  sixMonths: 183 * 24 * 60 * 60 * 1000,
};
// A link made without a level grants this.
export const DEFAULT_LINK_LEVEL: Level = 'edit';

// The levels a new link to each app's items may grant, most capable first (the Share dialog's order), and what one
// made without a level grants. livehuddle offers no new Viewer link: a space is shared to bring people into a
// meeting. A link already holding a level no longer offered keeps working; a public link is always `view`.
const EVERY_LINK_LEVEL: readonly Level[] = ['edit', 'participate', 'view'];
export const APP_LINK_LEVELS: Record<ItemApp, readonly Level[]> = {
  // A file is looked at, or looked after: there is nothing in it to take part in.
  liveworkspace: ['edit', 'view'],
  livediagram: EVERY_LINK_LEVEL,
  liveplanner: EVERY_LINK_LEVEL,
  livedocuments: EVERY_LINK_LEVEL,
  livedesign: EVERY_LINK_LEVEL,
  livehuddle: ['edit', 'participate'],
  liveknowledge: EVERY_LINK_LEVEL,
  livesites: EVERY_LINK_LEVEL,
};
export const APP_DEFAULT_LINK_LEVEL: Record<ItemApp, Level> = {
  liveworkspace: 'view',
  livediagram: DEFAULT_LINK_LEVEL,
  liveplanner: DEFAULT_LINK_LEVEL,
  livedocuments: DEFAULT_LINK_LEVEL,
  livedesign: DEFAULT_LINK_LEVEL,
  livehuddle: 'participate',
  liveknowledge: DEFAULT_LINK_LEVEL,
  livesites: DEFAULT_LINK_LEVEL,
};
// Whether a new link to one of `app`'s items may grant `level`.
export const linkLevelOffered = (app: ItemApp, level: Level): boolean =>
  APP_LINK_LEVELS[app].includes(level);

export const ITEM_SOURCES = ['person', 'ai', 'import', 'template'] as const;
export type ItemSource = (typeof ITEM_SOURCES)[number];

// `search`: every live item the person can open, their own, their teams' and those shared with them, and what
// is archived in those spaces. `archived`: what is archived in every space they are in, or in the `team` filter's alone
// (one-explorer-contracts.md "Archived").
export const ITEM_VIEWS = [
  'all',
  'recent',
  'shared',
  'trash',
  'archived',
  'unsorted',
  'search',
] as const;
export type ItemView = (typeof ITEM_VIEWS)[number];

// Every `{ "error": "<code>" }` the index answers with.
export const INDEX_ERRORS = [
  'unauthorized',
  'forbidden',
  'not_found',
  'invalid_body',
  'invalid_query',
  'invalid_cursor',
  'invalid_app',
  'invalid_title',
  'invalid_name',
  'invalid_folder',
  'invalid_team',
  'invalid_level',
  // A new link's level, or a link changed to one, that the item's app does not offer (APP_LINK_LEVELS).
  'level_not_offered',
  // A kit's piece in an app held in this environment (kits.md "Limits").
  'piece_unavailable',
  'invalid_tab',
  'invalid_expiry',
  'invalid_key',
  'invalid_summary',
  'invalid_collab',
  'invalid_read',
  // An updates push (one-explorer-contracts.md "What an item pushes") that is malformed or past its bounds.
  'invalid_updates',
  // A courses push (one-explorer-contracts.md "What an item pushes") that is malformed or past its bounds.
  'invalid_courses',
  'invalid_form',
  'invalid_form_seen',
  'invalid_events',
  // A create's `agent` (one-explorer-contracts.md "The event log") that is not `{name, via}`.
  'invalid_agent',
  // Sheet sources (sheet-sources.md): a malformed range ask, a corner of the range gone, the sheet app unreachable.
  'invalid_range',
  'range_gone',
  'source_unavailable',
  // Live data (live-data.md): a plan-data ask that is neither a board count nor a metric.
  'invalid_source',
  // Webhooks (webhooks.md): a malformed body, an address refused, a document full, no key set, a caller who isn't an
  // account, card moves malformed.
  'invalid_webhook',
  'webhook_url_invalid',
  'webhook_url_private',
  'webhook_url_unresolved',
  'webhook_limit',
  'webhook_not_found',
  'webhook_paused',
  'webhooks_unavailable',
  'webhooks_need_account',
  // Webhooks are a document's editors' (webhooks.md "Who adds one"): a Viewer, a Participant or a one-tab Editor.
  'webhooks_need_editor',
  'not_team_admin',
  // The team audit log's read (team-audit-log.md): accounts can't say who runs the team.
  'team_audit_unavailable',
  // A space's Courses tab (one-explorer-contracts.md "Courses in a space"): accounts can't say who is in it, or an
  // organisation id that isn't one.
  'space_courses_unavailable',
  'invalid_organisation',
  'invalid_moves',
  // An automation send malformed, or more than AUTOMATION_SENDS_MAX.
  'invalid_sends',
  'invalid_step',
  // Calendar feeds (one-explorer-contracts.md "Calendar feeds"): a caller that is not an app acting for an account, a
  // token hash malformed.
  'calendar_feed_app_only',
  'calendar_feed_invalid',
  // Community posts in shared spaces (one-explorer-contracts.md "Sharing and access"): a post's link deleted by hand;
  // accounts can't say who is in the space.
  'community_link',
  'accounts_unavailable',
  // Approvals (approvals.md): a caller that is no person in person, approvers malformed or not reaching the item, a
  // malformed due day, a decision by someone not named, no open request, two requests racing, accounts unreachable.
  'approvals_need_a_person',
  'invalid_approvers',
  'approver_cannot_open',
  'invalid_due',
  'not_an_approver',
  'approval_not_found',
  'approval_conflict',
  'pick_default_space',
  'approvals_unavailable',
  // Request Access (request-access.md): a caller that is no account in person, no open request with that id.
  'access_requests_need_a_person',
  // A read as a rule's author (site-sources.md): they can't edit the site now; a body that is no set or no read.
  'author_no_access',
  'invalid_sources',
  'invalid_read',
  'access_request_not_found',
  // Granting one to an account the item's email domains keep out: its pass would open nothing.
  'requester_outside_domains',
  'invalid_password',
  // A share's sign-in rule (one-explorer-contracts.md "Sharing and access"): an account at another domain opening a
  // link; a malformed rule, a typed name that is no domain, more than SHARE_DOMAINS_MAX. A guest or nobody opening
  // one is `sign_in_required` (below).
  'domain_not_allowed',
  'invalid_sign_in',
  'invalid_domain',
  'too_many_domains',
  // A new share password shorter than SHARE_PASSWORD_MIN.
  'password_too_short',
  'not_team_member',
  'folder_exists',
  'item_exists',
  // A named id whose purged item's content its app has not dropped yet: try again shortly.
  'item_purging',
  // A file is kept by an account: a guest signs up first.
  'account_required',
  'folder_not_found',
  'cycle',
  // A folder's move to another space (one-explorer-contracts.md "Moving a folder to another space"): what is in it
  // changed since the person was shown it, some of its files may not move (409, with them), more than one move holds.
  'folder_changed',
  'folder_blocked',
  'folder_too_large',
  'password_required',
  'password_invalid',
  'never_expires',
  'share_link_limit',
  // Connected tabs (connected-tabs.md): an item connected to itself, a host's 51st, and why one opens nothing.
  'connection_self',
  'connection_limit',
  'connection_target_gone',
  'connection_link_removed',
  // Connect as tabs (connected-tabs.md "Linked from a Send to"): a linked tab whose file the reader cannot open.
  'connection_locked',
  'wrong_app',
  // Project kits (kits.md): a guest starting one.
  'sign_in_required',
  // Archived (one-explorer-contracts.md "Archived"): what anyone in its space hears from a grant, an open, a copy or a
  // share while it is archived; `not_owner`, from an index before each space had an Archive, a teammate archiving
  // another's file; an item in the Trash archived.
  'archived',
  'not_owner',
  'trashed',
  // The Trash's doors (one-explorer-contracts.md "The Trash's doors"): a restore or a purge asked with
  // `from=trash` of an item that is not in the Trash.
  'not_trashed',
  // An app's unarchive door (one-explorer-contracts.md "Archived"): a move asked with `from=archived` of an item
  // that is not archived.
  'not_archived',
  'copy_failed',
  'grants_unavailable',
  // Too many a minute: the migration's handoff, and share-password guesses (429 with Retry-After). Then the
  // handoff's: a body over 32 MiB, the app's door failed.
  'rate_limited',
  'payload_too_large',
  'migration_failed',
  // Any request that threw (liveworkspace/docs/specs/002-architecture/architecture.md "When a request fails"): the
  // database failing on its side (503 with Retry-After), or anything else (500).
  'storage_unavailable',
  'internal_error',
  // Diagrams and Plans (diagrams-and-plans.md): livediagram could not draw the board, or the plan could not be read.
  'plan_diagram_unavailable',
  // Send to Plan (send-to-plan.md): the place already has a live card in this plan (409, with the send), a source
  // holding as many sends as it may, the plan's own refusal (422, its reason), a plan that could not be made.
  'already_sent',
  'source_full',
  'plan_refused',
  'plan_unavailable',
  // Send to Diagram (send-to-diagram.md): livediagram could not be reached, or refused the graph.
  'diagram_unavailable',
  // Send to Diagram: the diagram a new tab or an update was for is no longer there.
  'diagram_gone',
  'invalid_graph',
  // Send to Knowledge Base (send-to-knowledge.md): liveknowledge could not be reached, or refused the section (422,
  // its code and reason).
  'knowledge_unavailable',
  'knowledge_refused',
  // Send To (send-to.md): livedocuments could not be reached, or refused the new deck or infographic.
  'document_unavailable',
  // Start a Call Here (item-calls.md): a Space asked for a call of its own, a call that could not be made, a summary
  // the knowledgebase turned away (422, its reason), an invite naming someone who can't reach the item.
  'not_for_spaces',
  'call_unavailable',
  'summary_refused',
  'write_up_refused',
  'cannot_invite',
  // A call in a Calls Space that is over (the room drops its mark on it), and End Call asked of a call that isn't in
  // one (item-calls.md "Your Calls Space").
  'call_ended',
  'not_calls_space',
  // Delete Meeting (item-calls.md "Deleting a meeting"): the call is live, or somebody else deleted it first.
  'meeting_live',
  'meeting_gone',
  // Home's dashboard (one-explorer-contracts.md "Home's dashboard"): a `dash` that is not 1, a seventh pin (409,
  // with the pins), a pins order or a layout malformed.
  'invalid_dash',
  'pins_full',
  'invalid_order',
  'invalid_layout',
] as const;
export type IndexErrorCode = (typeof INDEX_ERRORS)[number];

// A folder's move to another space is one write, all of it or none: at most this many files and subfolders.
export const FOLDER_MOVE_FILES_MAX = 5_000;
export const FOLDER_MOVE_FOLDERS_MAX = 2_000;
// What its plan names: files that may not move, and people.
export const FOLDER_MOVE_BLOCKED_MAX = 50;
export const FOLDER_MOVE_NAMES_MAX = 6;
// How long after it a move can be undone.
export const FOLDER_MOVE_UNDO_MS = 60 * 60 * 1000;

// Default folders: where a person's new items land when they are made without a place
// (`/placement-defaults`). Per person and per app. A creation intent is `<mode>:<kind>[:<family>]` (what it opens
// in, the kind of its first tab, the template family it came from: "draw:diagram", "plan:board:kanban"), or one word,
// a template family. Each part has its key: `<app>:kind:<kind>`, `<app>:template:<family>`, `<app>:mode:<mode>`,
// and the app's own key holds every new item no more specific key does. A create tries them in that order.
export type PlacementDimension = 'mode' | 'kind' | 'template';
export const placementDefaultKey = (app: App, family?: string | null): string =>
  family ? `${app}:template:${family}` : app;
/** The key of one part of a creation intent ("livediagram:mode:draw"). */
export const placementDimensionKey = (app: App, dimension: PlacementDimension, value: string) =>
  `${app}:${dimension}:${value}`;

const INTENT_PART = /^[A-Za-z0-9_.-]+$/;

/** Default keys an app no longer offers an entry for, in the order they are read. Never dropped: each reads as the
 *  app's own key, after it (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Retired default keys").
 *  livehuddle's Workshop mode entry repeated its app entry, and its retrospective templates left (Work Tracker #507). */
export const RETIRED_PLACEMENT_KEYS: Partial<Record<App, readonly string[]>> = {
  livehuddle: ['livehuddle:mode:workshop', 'livehuddle:template:retrospective'],
};

const NO_KEYS: readonly string[] = [];
const retiredKeysOf = (app: App): readonly string[] => RETIRED_PLACEMENT_KEYS[app] ?? NO_KEYS;

/** Apps that file every new item by the mode it opens in alone (liveworkspace/docs/specs/004-index/
 *  one-explorer-contracts.md "Mode-only apps"): a create tries its mode's key and nothing else, and Default Folders
 *  lists only the app's modes. livediagram: Diagrams, Drawings, Workshops. */
export const MODE_ONLY_PLACEMENT_APPS: readonly App[] = ['livediagram'];
export const filesByModeOnly = (app: App): boolean => MODE_ONLY_PLACEMENT_APPS.includes(app);

/** The keys a create of this app with this creation intent tries, most specific first: kind, template, mode, app,
 *  then the app's retired keys. A mode-only app's create tries its mode's key alone. */
export function placementDefaultKeysFor(app: App, intent: string | null | undefined): string[] {
  const parts = intent ? intent.split(':') : [];
  const [mode, kind, family] =
    parts.length === 1 ? [null, null, parts[0]] : [parts[0], parts[1], parts[2] ?? null];
  const retired = retiredKeysOf(app);
  const keys: string[] = [];
  const add = (dimension: PlacementDimension, value: string | null | undefined) => {
    if (!value || !INTENT_PART.test(value)) return;
    const key = placementDimensionKey(app, dimension, value);
    if (!retired.includes(key)) keys.push(key);
  };
  if (filesByModeOnly(app)) {
    add('mode', mode);
    return keys;
  }
  add('kind', kind);
  add('template', family);
  add('mode', mode);
  keys.push(placementDefaultKey(app), ...retired);
  return keys;
}

/** A person's defaults as every surface reads them: an app's own key, when it holds none, takes its first retired
 *  key's folder. The retired keys stay in the map, so clearing the app's entry can clear them too. */
export function foldRetiredDefaults(
  rows: readonly { key: string; folderId: string }[],
): Map<string, string> {
  const map = new Map(rows.map((d) => [d.key, d.folderId]));
  for (const [app, retired = NO_KEYS] of Object.entries(RETIRED_PLACEMENT_KEYS)) {
    if (map.has(app)) continue;
    const folderId = retired.map((key) => map.get(key)).find((id) => id !== undefined);
    if (folderId) map.set(app, folderId);
  }
  return map;
}

/** The retired keys this key's entry clears with it: an app's own key's, else none. */
export function retiredKeysClearedWith(key: string): readonly string[] {
  return (APPS as readonly string[]).includes(key) ? retiredKeysOf(key as App) : NO_KEYS;
}
