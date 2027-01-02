// The site's own schema (docs/specs/015-api/api.md "Storage"), in its Durable Object's SQLite: everything the
// site holds as content, and what it knows of itself. Where the site is and who may reach it is liveworkspace's
// index (liveworkspace/docs/specs/004-index/one-explorer.md), which this site pushes its summary and its tabs' comments and
// actions to (site-outbox.ts).
//
// One database per site, so `site_id` names the same site on every row. It stays a column (and in the keys)
// because the content modules were written for a store holding many sites, and keeping their SQL keyed by site
// is what lets them run unchanged; it costs a few bytes a row.
//
// Made on first use, never on construction (site-room-content.ts `ensureSchema`): a Durable Object a stray id wakes
// stores nothing. Versioned by `_site_schema`; a later change adds a step to STEPS, never edits one.

import { VISIT_SCHEMA } from '../visits/visit-schema';
import { COMMUNITY_POST_TABLE } from '@liveworkspace/community/app';
import {
  TAB_CONNECTION_SCHEMA,
  migrationSchema,
  communitySummaryStep,
  outboxParkingStep,
  outboxRetrySchema,
  tabFolderColourStep,
  tabSharesSchema,
} from '@liveworkspace/index-app';
import {
  COLLAB_SEEN_SCHEMA_STEP,
  automationSchemaStep,
  itemAutomationSchemaSteps,
} from '@liveworkspace/automations/room';
import { snapshotImagesSchema } from '@liveworkspace/api-kit/snapshot-image-refs';
import { SNAPSHOT_SCHEMA } from '@liveworkspace/snapshots/server';
import { SOURCE_PEOPLE_SCHEMA } from '../connected/source-people';
import { ENQUIRY_SCHEMA } from '../enquiries/enquiry-schema';

// Elements live in one JSON row per tab (`tabs.data`), capped at MAX_TAB_BYTES (limits.ts), under the 2 MB a
// Durable Object SQLite row or string may hold. Chunking a tab's body over rows (or a row per element) is the
// follow-up for tabs over 2 MB; until then the cap refuses them, as it did on D1.
const V1 = `
CREATE TABLE IF NOT EXISTS site (
  id                  TEXT    PRIMARY KEY,
  saved_at            INTEGER NOT NULL,
  -- 0 until the site is started: made by a create, or on its first open with a grant (site-content.ts initSite).
  created_at          INTEGER NOT NULL,
  -- What the site knows of itself for its own reads (a site read, emails, an agent's listing). The index
  -- holds the truth for the title, owner and team (liveworkspace/docs/specs/004-index/one-explorer.md); these are kept from the
  -- grants and renames that reach the site, and the editor puts a stale name right.
  name                TEXT    NOT NULL DEFAULT '',
  owner_id            TEXT    NOT NULL DEFAULT '',
  team_id             TEXT    NULL,
  -- What made it ('mcp', 'cli', ...), and the creation intent (docs/specs/013-workspace/default-folders.md).
  source              TEXT    NULL,
  opens_in            TEXT    NULL,
  tab_kind            TEXT    NULL,
  -- The comment email's throttle (email/notifications.ts).
  comment_notified_at INTEGER NULL,
  -- The slide deck livesites had until 25 October 2026 (docs/specs/012-collaboration/presentation-mode.md "Saved
  -- data"): kept, as the schema only ever adds, but never read or written.
  presentation        TEXT    NULL
);

CREATE TABLE IF NOT EXISTS tabs (
  id            TEXT    PRIMARY KEY,
  name          TEXT    NOT NULL,
  data          TEXT    NOT NULL,
  updated_at    INTEGER NOT NULL,
  element_count INTEGER NULL,
  rev           INTEGER NOT NULL DEFAULT 0
);
CREATE TRIGGER IF NOT EXISTS tabs_rev_advances BEFORE UPDATE OF data ON tabs
  WHEN NEW.rev IS NOT OLD.rev + 1
  BEGIN SELECT RAISE(ABORT, 'tab_rev_stale'); END;

CREATE TABLE IF NOT EXISTS site_tabs (
  site_id     TEXT    NOT NULL,
  tab_id      TEXT    NOT NULL,
  order_index INTEGER NOT NULL,
  added_at    INTEGER NOT NULL,
  folder      TEXT,
  PRIMARY KEY (site_id, tab_id),
  FOREIGN KEY (site_id) REFERENCES site (id) ON DELETE CASCADE,
  FOREIGN KEY (tab_id) REFERENCES tabs (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS site_tabs_by_site ON site_tabs (site_id, order_index);
CREATE INDEX IF NOT EXISTS site_tabs_by_tab ON site_tabs (tab_id);

CREATE TABLE IF NOT EXISTS tab_stats (
  tab_id        TEXT    PRIMARY KEY REFERENCES tabs (id) ON DELETE CASCADE,
  mode          TEXT    NOT NULL,
  element_count INTEGER NOT NULL,
  comment_count INTEGER NOT NULL,
  data_bytes    INTEGER NOT NULL,
  written_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_changesets (
  id           TEXT    PRIMARY KEY,
  site_id      TEXT    NOT NULL REFERENCES site (id) ON DELETE CASCADE,
  tab_id       TEXT    NOT NULL REFERENCES tabs (id) ON DELETE CASCADE,
  rev          INTEGER NOT NULL,
  base_rev     INTEGER,
  author_id    TEXT    NOT NULL,
  author_name  TEXT    NOT NULL,
  author_color TEXT    NOT NULL,
  token_id     TEXT,
  summary      TEXT,
  fingerprints TEXT    NOT NULL,
  added        INTEGER NOT NULL,
  changed      INTEGER NOT NULL,
  removed      INTEGER NOT NULL,
  created_tab  INTEGER NOT NULL DEFAULT 0,
  revert_of    TEXT,
  created_at   INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS agent_changesets_tab_rev ON agent_changesets (tab_id, rev);
CREATE INDEX IF NOT EXISTS agent_changesets_site_created ON agent_changesets (site_id, created_at);
CREATE INDEX IF NOT EXISTS agent_changesets_created ON agent_changesets (created_at);
CREATE INDEX IF NOT EXISTS agent_changesets_author_idx ON agent_changesets (author_id);

CREATE TABLE IF NOT EXISTS agent_changeset_parts (
  changeset_id TEXT NOT NULL REFERENCES agent_changesets (id) ON DELETE CASCADE,
  part         TEXT NOT NULL CHECK (part IN ('ops', 'inverse', 'results')),
  data         TEXT NOT NULL,
  PRIMARY KEY (changeset_id, part)
);

-- Which images each tab places (docs/specs/009-elements/images.md "Reference index"), kept from the tab bodies in
-- the same transaction as each write, so the media service's references, the usage map and share-visitor reads
-- never read a body. No foreign keys: the delete paths prune it.
CREATE TABLE IF NOT EXISTS image_refs (
  tab_id   TEXT NOT NULL,
  image_id TEXT NOT NULL,
  PRIMARY KEY (tab_id, image_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS image_refs_image ON image_refs (image_id);

-- Who owns each image the site places, as the media service names them (a guest's id is a one-way hash there),
-- or '' for an id it does not know (docs/specs/009-elements/images.md "Placement grants"): learned once per image,
-- so the share check never asks the service on an image request (@liveworkspace/index-app image-grants.ts).
CREATE TABLE IF NOT EXISTS image_owners (
  image_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL
) WITHOUT ROWID;

-- The images this site may serve beyond its owner's own ("Placement grants", db/image-grants.ts): one its
-- owner's collaborator placed while entitled to, or one a copy carried from a source that could serve it.
CREATE TABLE IF NOT EXISTS image_grants (
  image_id   TEXT    PRIMARY KEY,
  created_at INTEGER NOT NULL
) WITHOUT ROWID;

-- What the site owes the index (site-outbox.ts): a key per thing whose derived rows changed, filled by the
-- triggers below so no write path can forget it, drained by the room's alarm.
--   tab:     a tab's comment threads and actions (the Inbox)
--   summary: the site's listing summary and its last change, for the Explorer
--   edit:    who wrote to it and when (<person>@<time>, one per person), for History and Most Used
--   media:   the images it places changed, for liveworkspace's media service (src/media.ts pushSiteMediaRefs)
-- A key written again while a flush is in flight is deleted and inserted again as a row of its own, so the
-- flush's delete (of the rows it claimed, @liveworkspace/index-app outbox.ts claimOutbox) keeps it for the next one. Not INSERT OR REPLACE: inside a trigger, the conflict policy of
-- the statement that fired it wins, and an upsert's is ABORT. A Durable Object holds one site, so site_id is always the same there; it keeps
-- the keys apart where one SQLite holds several sites (the tests).
--
-- A tab's own triggers find its site through its link and write nothing for a tab no site links: the link's
-- triggers (a create links after the insert, a delete unlinks before the delete) cover those moments.
CREATE TABLE IF NOT EXISTS outbox (
  id      INTEGER PRIMARY KEY,
  site_id TEXT    NOT NULL,
  kind    TEXT    NOT NULL,
  key     TEXT    NOT NULL,
  UNIQUE (site_id, kind, key)
);

CREATE TRIGGER IF NOT EXISTS outbox_tab_update AFTER UPDATE OF data, name, element_count ON tabs
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT site_id, 'tab', NEW.id FROM site_tabs WHERE tab_id = NEW.id UNION ALL SELECT site_id, 'summary', '' FROM site_tabs WHERE tab_id = NEW.id);
  INSERT INTO outbox (site_id, kind, key) SELECT site_id, 'tab', NEW.id FROM site_tabs WHERE tab_id = NEW.id UNION ALL SELECT site_id, 'summary', '' FROM site_tabs WHERE tab_id = NEW.id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_link_insert AFTER INSERT ON site_tabs
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT NEW.site_id, 'tab', NEW.tab_id UNION ALL SELECT NEW.site_id, 'summary', '');
  INSERT INTO outbox (site_id, kind, key) SELECT NEW.site_id, 'tab', NEW.tab_id UNION ALL SELECT NEW.site_id, 'summary', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_link_delete AFTER DELETE ON site_tabs
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT OLD.site_id, 'tab', OLD.tab_id UNION ALL SELECT OLD.site_id, 'summary', '');
  INSERT INTO outbox (site_id, kind, key) SELECT OLD.site_id, 'tab', OLD.tab_id UNION ALL SELECT OLD.site_id, 'summary', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_stats AFTER INSERT ON tab_stats
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT site_id, 'summary', '' FROM site_tabs WHERE tab_id = NEW.tab_id);
  INSERT INTO outbox (site_id, kind, key) SELECT site_id, 'summary', '' FROM site_tabs WHERE tab_id = NEW.tab_id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_stats_update AFTER UPDATE ON tab_stats
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT site_id, 'summary', '' FROM site_tabs WHERE tab_id = NEW.tab_id);
  INSERT INTO outbox (site_id, kind, key) SELECT site_id, 'summary', '' FROM site_tabs WHERE tab_id = NEW.tab_id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_site_insert AFTER INSERT ON site
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT NEW.id, 'summary', '');
  INSERT INTO outbox (site_id, kind, key) SELECT NEW.id, 'summary', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_site_saved AFTER UPDATE OF saved_at ON site
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT NEW.id, 'summary', '');
  INSERT INTO outbox (site_id, kind, key) SELECT NEW.id, 'summary', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_media_ref_insert AFTER INSERT ON image_refs
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT site_id, 'media', '' FROM site_tabs WHERE tab_id = NEW.tab_id);
  INSERT INTO outbox (site_id, kind, key) SELECT site_id, 'media', '' FROM site_tabs WHERE tab_id = NEW.tab_id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_media_ref_delete AFTER DELETE ON image_refs
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT site_id, 'media', '' FROM site_tabs WHERE tab_id = OLD.tab_id);
  INSERT INTO outbox (site_id, kind, key) SELECT site_id, 'media', '' FROM site_tabs WHERE tab_id = OLD.tab_id;
END;
CREATE TRIGGER IF NOT EXISTS outbox_media_link_insert AFTER INSERT ON site_tabs
  WHEN EXISTS (SELECT 1 FROM image_refs WHERE tab_id = NEW.tab_id)
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT NEW.site_id, 'media', '');
  INSERT INTO outbox (site_id, kind, key) SELECT NEW.site_id, 'media', '';
END;
CREATE TRIGGER IF NOT EXISTS outbox_media_link_delete AFTER DELETE ON site_tabs
  WHEN EXISTS (SELECT 1 FROM image_refs WHERE tab_id = OLD.tab_id)
BEGIN
  DELETE FROM outbox WHERE (site_id, kind, key) IN (SELECT OLD.site_id, 'media', '');
  INSERT INTO outbox (site_id, kind, key) SELECT OLD.site_id, 'media', '';
END;

-- The once-only state of the site's notification emails (@liveworkspace/index-app notify-claims.ts): one row per
-- email claimed, keyed by what makes two the same (a hash, never text or an address), with its sender. The hourly
-- cap is the sender's own store's. Rows past the longest window are dropped as new ones are claimed.
CREATE TABLE IF NOT EXISTS notify_claims (
  key    TEXT    PRIMARY KEY,
  sender TEXT    NOT NULL,
  at     INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notify_claims_sender ON notify_claims (sender, at);
CREATE INDEX IF NOT EXISTS notify_claims_at ON notify_claims (at);
`;

// A tab shared with other items (@liveworkspace/index-app tab-shares.ts): tab_shares lists the others holding
// each, share_outbox what this one owes them. Its own step: it was first written into V1, which rooms made before
// then had already run, so they had neither table and their writes failed ("no such table: share_outbox"). Every
// statement is IF NOT EXISTS, so a room made in between, which has them, runs it harmlessly.
const V2 = tabSharesSchema();

// What the migration door wrote (@liveworkspace/index-app migration-room.ts; docs/migration.md "The apps' migration
// door"): the revision it last wrote each tab and row at, so a re-run replaces only what nobody has saved since. Its
// own step, appended: every statement is IF NOT EXISTS.
const V3 = migrationSchema();

// The site's Community post (docs/specs/025-community/community.md), at most one: its link's share code (an
// index share link; a grant through it is a content-only pass, routes/context.ts), its post at the liveworkspace
// Community service, what the link's doors show of it, and the listing state last sent (community-post.ts; the
// table is every app's, @liveworkspace/community/app). A post listed, hidden, moved or taken down changes whether
// the site is public, which its summary says. Its own step, appended: every statement is IF NOT EXISTS.
const V4 = `
${COMMUNITY_POST_TABLE}
CREATE TRIGGER IF NOT EXISTS outbox_community_insert AFTER INSERT ON community_post
BEGIN
  INSERT OR IGNORE INTO outbox (site_id, kind, key) SELECT id, 'summary', '' FROM site;
END;
CREATE TRIGGER IF NOT EXISTS outbox_community_update AFTER UPDATE OF hidden_at, sent_state ON community_post
  WHEN NEW.hidden_at IS NOT OLD.hidden_at OR NEW.sent_state IS NOT OLD.sent_state
BEGIN
  INSERT OR IGNORE INTO outbox (site_id, kind, key) SELECT id, 'summary', '' FROM site;
END;
CREATE TRIGGER IF NOT EXISTS outbox_community_delete AFTER DELETE ON community_post
BEGIN
  INSERT OR IGNORE INTO outbox (site_id, kind, key) SELECT id, 'summary', '' FROM site;
END;
`;

// The site's component library (docs/specs/009-elements/components.md "Sharing, collaboration and storage"):
// one row per main, its JSON and when it was stored, and which mains each tab's instances use, kept from the tab
// bodies in the same transaction as each write (db/components.ts), as image_refs is. No foreign keys: the delete
// paths prune it. Its own step, appended: every statement is IF NOT EXISTS.
const V5 = `
CREATE TABLE IF NOT EXISTS components (
  id         TEXT    PRIMARY KEY,
  data       TEXT    NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS component_refs (
  tab_id       TEXT NOT NULL,
  component_id TEXT NOT NULL,
  PRIMARY KEY (tab_id, component_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS component_refs_component ON component_refs (component_id);
`;

// Each outbox key's failed pushes and next try, on `outbox` and `share_outbox` (@liveworkspace/index-app outbox.ts
// outboxRetrySchema; liveworkspace/docs/specs/004-index/one-explorer-contracts.md "When a push fails"). Plain ALTERs,
// run once by the version row; every key already there reads as never tried.
const V6 = outboxRetrySchema();

// A connected tab's connection (liveworkspace/docs/specs/004-index/connected-tabs.md), `tabs.connection`: JSON of
// `{ id, app, itemId }` beside the tab's name, never in its body. A plain ALTER, run once by the version row; every
// tab already there reads as not connected.
const V7 = TAB_CONNECTION_SCHEMA;

// The canvas_suggestions table this step made, frozen here so the migration no longer needs the retired package.
const CANVAS_SUGGESTIONS_SCHEMA = `
CREATE TABLE IF NOT EXISTS canvas_suggestions (
  id         TEXT PRIMARY KEY,
  tab_id     TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  body       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS canvas_suggestions_tab ON canvas_suggestions (tab_id, created_at);
`;

// Canvas suggestions, since retired (owner, 2026-11-17), kept as written: a migration is history. Their
// table, beside the tabs; and the site's review settings ("Suggest Only"), JSON or NULL, on its row.
const V8 = `${CANVAS_SUGGESTIONS_SCHEMA}
ALTER TABLE site ADD COLUMN review TEXT NULL;
`;

type Exec = (query: string) => { toArray(): Record<string, unknown>[] };

// A tab folder's chosen colour (docs/specs/006-site/tab-folders.md "Folder colour"), `site_tabs.folder_color`: a hue
// name beside the folder, or NULL for Automatic. It asks before the ALTER, so a rerun is safe; every row already there reads as
// Automatic.
const V9 = tabFolderColourStep('site_tabs');

// Automations (docs/specs/013-workspace/automations.md; blueprint automations.md "Schema"): the engine's own steps,
// in its order, one entry each. Steps 10 to 17 are its rules, schedule, Incoming Webhook secrets, held runs, Describe
// a Rule's count, the once-per-stretch marks, the typed-in addresses and the replay and AI counts; step 18 is the item
// engine's tables and its three SQL triggers on `tabs` and `site_tabs` (@liveworkspace/automations/room
// itemAutomationSchemaSteps). They follow the folder colour step, which shipped first.
const AUTOMATION_STEPS = itemAutomationSchemaSteps({ links: 'site_tabs' }).map((s) => s.run);

// Step 19: each tab's comment threads and actions as the comment triggers last saw them (the platform's collab
// watch), kept only while a rule that is on hears one.
const V19 = COLLAB_SEEN_SCHEMA_STEP;

// Step 20: the engine's failed wakes (@liveworkspace/automations/room automation-wake.ts), how many in a row and
// when the next may try, so a wake that keeps failing backs off and gives up, over a restart too. Appended after
// the steps before it, never among the engine's own.
const V20 = automationSchemaStep('wake');

// Step 21: the pictures each kept snapshot names, so the media service's sweep keeps them while a revert can
// bring them back (liveworkspace/docs/specs/014-snapshots/snapshots.md "Pictures a snapshot holds"; blueprint SN41).
// The snapshots' own tables first, as their store makes them; filled by the push, never on a take. A snapshot
// that goes naming a picture keys the site's `media` push.
const V21 =
  SNAPSHOT_SCHEMA +
  snapshotImagesSchema(
    { table: 'outbox', itemColumn: 'site_id', kind: 'media' },
    { table: 'site', key: 'id' },
  );

// The outbox's parked keys bounded and let back in (@liveworkspace/index-app outbox-parked.ts;
// liveworkspace/docs/specs/004-index/one-explorer-contracts.md "When a push fails"), as every other room has them:
// `parked_at` and the `(attempts, retry_at)` index. Asks before its ALTER, so it is safe on any room.
const V22 = (exec: Exec) => outboxParkingStep(exec);

// Step 23: a Community change keys the site's summary even over a parked key or one in a push (@liveworkspace/index-app
// outbox-parked.ts communitySummaryStep), as every other room has it.
const V23 = (exec: Exec) => communitySummaryStep(exec, 'site', 'site_id');

// Step 24: who put each connected source on the site (connected/source-people.ts), which a rule's publish asks for
// (docs/specs/050-connected-content/connected-content.md "What a rule may publish").
const V24 = SOURCE_PEOPLE_SCHEMA;

// The published site's visits, as daily totals (docs/specs/040-publishing/site-dashboard.md "What is kept").
const V25 = VISIT_SCHEMA;

// What visitors sent through the site's Contact forms (docs/specs/040-publishing/enquiries.md): kept for 30 or 90 days,
// and in no copy, export or snapshot.
const V26 = ENQUIRY_SCHEMA;

const STEPS: readonly (string | ((exec: Exec) => void))[] = [
  V1,
  V2,
  V3,
  V4,
  V5,
  V6,
  V7,
  V8,
  V9,
  ...AUTOMATION_STEPS,
  V19,
  V20,
  V21,
  V22,
  V23,
  V24,
  V25,
  V26,
];

export const SITE_SCHEMA_VERSION = STEPS.length;

// Bring the site's SQLite up to SITE_SCHEMA_VERSION. Idempotent: every statement is IF NOT EXISTS, and the
// version row skips what already ran. Runs inside the caller's transaction when it has one.
export function migrateSiteSchema(exec: Exec): void {
  exec('CREATE TABLE IF NOT EXISTS _site_schema (version INTEGER NOT NULL)');
  const row = exec('SELECT version FROM _site_schema LIMIT 1').toArray()[0];
  const at = typeof row?.version === 'number' ? row.version : 0;
  if (at >= STEPS.length) return;
  for (let step = at; step < STEPS.length; step++) {
    const run = STEPS[step]!;
    if (typeof run === 'string') exec(run);
    else run(exec);
  }
  exec('DELETE FROM _site_schema');
  exec(`INSERT INTO _site_schema (version) VALUES (${STEPS.length})`);
}

// Whether the site's SQLite holds a schema at all: a read that writes nothing, for a Durable Object woken
// by an id with no site behind it.
export function hasSiteSchema(exec: Exec): boolean {
  return (
    exec("SELECT 1 AS present FROM sqlite_master WHERE name = '_site_schema'").toArray().length > 0
  );
}
