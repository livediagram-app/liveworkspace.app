// Test support for each app's metric-emitters.test.ts: the events liveworkspace sends in an app's
// name. Each app's scan covers only its own folder, so it adds these.
//
// - The accounts Worker sends the onboarding series once per account, and counts each email under the
//   app it speaks for (liveworkspace/apps/accounts src/telemetry.ts), so an app's Welcome, Week 1,
//   Week 2, Activation and Win-Back charts are fed from there as well as, or instead of, the app's own
//   api. Its team invitations, reminders and answers likewise feed the Team Invites, Invite Reminders
//   and Invite Responses charts, under the app the inviter signed up through, and its expiring-token
//   warnings the Token Expiry Warnings chart, under the app the token's owner signed up through.
//   It also counts what is done to teams and API tokens on liveworkspace.app (Team·Created, ·Changed,
//   ·Deleted, ·Added·Member, ·Shared·Link, ·Removed, ·Joined, ·Declined; Token·Created·Manual,
//   Token·Removed), under the app the person acting signed up through, so each app keeps its Team
//   Activity and API Token charts. An account closed from liveworkspace.app's own Settings counts as
//   Session·Deleted·Account the same way, in that app's Account Activity chart (Work Tracker 1758).
//   And it counts each new liveworkspace account and each real sign-in by its method (Session·AccountCreated,
//   Session·AccountSignedIn), under the app the sign-in was for, for every app's Sign-Ups and Sign-Ins by Method.
// - The media Worker counts its own crashes and storage outages (`Error·Api·Internal.<Route>` and
//   `·Unavailable.<Route>`, liveworkspace/apps/media src/telemetry.ts) under the app that called it, so every app's
//   Server Crashes and Failed Requests charts show the service behind its pictures (Work Tracker 2011).
// - The Explorer on liveworkspace.app (apps/site/lib/explorer/telemetry.ts) reports in the name of the
//   app it is filtered to, or of the item's app for what is done to an item: the Timeline, Home (and its
//   Retry), the lens, the Inbox, the view toggle, the Share dialog (levels, lifetimes and settings),
//   folders and default folders, the Trash, moves into and out of teams, and the guest's banner, the
//   events each app's own Explorer always sent. Its types are the Explorer's closed list
//   (@liveworkspace/telemetry EXPLORER_TELEMETRY_EVENTS), declared here once as computed values for
//   every app's checks. A team move names the item by its app's noun, so an app sees only its own.
// - The Community page (apps/site/lib/community/telemetry.ts), shown on each app's address, reports in
//   the name of that app: a post opened, liked, unliked or copied, a report's reason, a search, a
//   filter chosen and a help link followed, the events each app's own Community app always sent. Every
//   type is literal there.
//
// An app sees only the events its own vocabulary takes (the service stores nothing else for it), so a
// revoked pass counts as liveplanner's Project·Removed and as the others' Document·Removed.

import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ACCOUNT_METHOD_EVENTS,
  EXPLORER_TELEMETRY_EVENTS,
  isAccountMethodPair,
  TEAM_ITEM_TYPES,
  type TelemetryWireEvent,
} from '@liveworkspace/telemetry';
import { COMPUTED, scanEmitters, type Emit, type ScanTree } from './emitter-scan';
import { reachedSharedFiles } from './shared-reach';

const MONOREPO = resolve(__dirname, '../../../../..');

// The platform code that reports in an app's name.
const PLATFORM_ROOTS = [
  'liveworkspace/apps/accounts/src',
  'liveworkspace/apps/media/src',
  'liveworkspace/apps/site/lib/explorer',
  'liveworkspace/apps/site/lib/community',
];

// The Explorer's emitter on liveworkspace.app.
export const EXPLORER_EMITTER = 'liveworkspace/apps/site/lib/explorer/telemetry.ts';

type Vocabulary = (event: TelemetryWireEvent) => boolean;

let cached: Emit[] | undefined;

function allPlatformEmitters(): Emit[] {
  cached ??= scanEmitters(MONOREPO, PLATFORM_ROOTS, '');
  return cached;
}

// The accounts Worker's new accounts and sign-ins by method, which the service takes for every app beside its vocabulary.
const isMethodCount = (e: Emit) =>
  typeof e.category === 'string' &&
  typeof e.action === 'string' &&
  isAccountMethodPair(e.category, e.action);

// Whether an app's vocabulary takes an emit's category and action (its type is checked by the scan's
// own rules, and may be computed).
const takes = (vocabulary: Vocabulary | undefined, e: Emit) =>
  !vocabulary ||
  isMethodCount(e) ||
  (typeof e.category === 'string' &&
    typeof e.action === 'string' &&
    vocabulary({ category: e.category, action: e.action, type: null }));

// An item's noun in its app's team events (Team·Added·Project, say): another app's noun isn't this app's.
type ItemNoun = (typeof TEAM_ITEM_TYPES)[number];
const ITEM_NOUNS: readonly string[] = TEAM_ITEM_TYPES;
const ownNoun = (noun: ItemNoun | undefined, e: Emit) =>
  !noun ||
  e.category !== 'Team' ||
  typeof e.type !== 'string' ||
  !ITEM_NOUNS.includes(e.type) ||
  e.type === noun;

// Every emit in the platform code that the app's vocabulary takes, with paths from the monorepo root;
// given the app's item noun, its team moves only.
export function platformEmitters(vocabulary?: Vocabulary, noun?: ItemNoun): Emit[] {
  return allPlatformEmitters().filter((e) => takes(vocabulary, e) && ownNoun(noun, e));
}

// The shared browser client (@liveworkspace/telemetry-client) sends every app's client errors
// (Error·Client) and timings (Timing·Measured) through one site each, so each app's scan adds them as
// its own, with paths from the monorepo root. Only its literal sites: the rest of it forwards an
// app's own events, which are scanned where the app sends them. The editors' shared code
// (@liveworkspace/workbench) sends through each editor's bound `track` the same way (a stale chunk's
// reload, the zoom controls), so its literal sites count for every app too, as do the shared snapshots' and walkthroughs' (their dialog and recorder
// send through the same bound `track`), and the shared UI's (@liveworkspace/ui:
// the page-view tracker every frontend mounts with its own `track`).
const SHARED_CLIENT_ROOTS = [
  'packages/telemetry-client/src',
  'packages/workbench/src',
  // The document editors' own shared code (livedocuments and liveknowledge), through the same bound `track`.
  'packages/document-editor/src',
  'packages/ui/src',
  'packages/snapshots/src',
  'packages/walkthrough/src',
  // Ask AI, in every app's Tools but liveknowledge's.
  'packages/ask/src',
];

//
// Given the app's own tree, only the shared files the app reaches count (shared-reach.ts: liveplanner
// mounts no spotlight, so the shared spotlight sliders are not its events), and that tree is read
// beside the shared code, so a shared emit whose values the app hands in (the shared
// useDebouncedCanvasTelemetry's `schedule('k', 'BackgroundColor')`) resolves to the app's values
// rather than reading as computed.
const clientCached = new Map<string, Emit[]>();

export function sharedClientEmitters(app?: ScanTree): Emit[] {
  const key = app ? `${app.root} ${app.roots.join(',')} ${app.skip}` : '';
  let emits = clientCached.get(key);
  if (!emits) {
    const reached = app && reachedSharedFiles(MONOREPO, app);
    emits = scanEmitters(MONOREPO, SHARED_CLIENT_ROOTS, '', app).filter(
      (e) =>
        typeof e.category === 'string' &&
        typeof e.action === 'string' &&
        (!reached || reached.has(e.path)),
    );
    clientCached.set(key, emits);
  }
  return emits;
}

// The media Worker's one computed emit site: its route words are the closed list in its index.ts, so one crash and one
// outage on a route the apps read stand for them (the open note says the rest).
export const MEDIA_FAILURE_EMITTER = 'liveworkspace/apps/media/src/telemetry.ts';
export const MEDIA_FAILURE_VALUES = [
  'Internal.Get.Media.App.Images.Bytes',
  'Unavailable.Get.Media.App.Images.Bytes',
] as const;

// The values each of the Explorer's computed emit sites can send, by the scan's site key
// (`<path> <Category>·<Action>`), for the app's computed-emitters.ts: the Explorer's closed list.
export function platformComputedEmitters(
  vocabulary?: Vocabulary,
): Record<string, { values: readonly (string | null)[]; open?: string }> {
  const out: Record<string, { values: readonly (string | null)[]; open?: string }> = {};
  for (const e of platformEmitters(vocabulary)) {
    if (e.type === COMPUTED && e.path === MEDIA_FAILURE_EMITTER) {
      out[`${e.path} ${String(e.category)}·${String(e.action)}`] = {
        values: MEDIA_FAILURE_VALUES,
        open: 'Internal or Unavailable, then the media route the call was serving',
      };
      continue;
    }
    const key = `${String(e.category)}·${String(e.action)}`;
    if (e.type === COMPUTED && isMethodCount(e)) {
      out[`${e.path} ${key}`] = {
        values: ACCOUNT_METHOD_EVENTS[key as keyof typeof ACCOUNT_METHOD_EVENTS],
      };
      continue;
    }
    if (e.type !== COMPUTED || e.path !== EXPLORER_EMITTER) continue;
    const values = (EXPLORER_TELEMETRY_EVENTS as Record<string, readonly (string | null)[]>)[key];
    if (values) out[`${e.path} ${key}`] = { values };
  }
  return out;
}

// The email kinds the platform Workers count on `Email·Sent`, so an app's Emails Sent stack charts
// them beside its own api's templates.
export function platformEmailKinds(): string[] {
  const kinds = platformEmitters()
    .filter((e) => e.category === 'Email' && e.action === 'Sent')
    .map((e) => e.type)
    .filter((type): type is string => typeof type === 'string');
  return [...new Set(kinds)].sort();
}

// The shared help centre (@liveworkspace/help-site) sends every app's article views, votes and searches
// (Help·View, Help·Helpful, Help·Unhelpful, Help·Searched) through the app's own `track`, so each app's
// scan adds them as its own, with paths from the monorepo root.
const SHARED_SITE_ROOTS = ['liveworkspace/packages/help-site/src'];

// The shared CLI run (@liveworkspace/cli-kit's src/app) counts each command that succeeds (Cli·Used), each api failure
// (Error·Api) and the count's own switch, and the shared MCP api client (@liveworkspace/mcp-kit's product-api.ts) each
// failure a tool meets (Error·Api), to the api of the product that binds them. A product whose CLI and MCP are
// bindings of these adds them as its own, with paths from the monorepo root.
const SHARED_AGENT_ROOTS = ['packages/cli-kit/src/app', 'packages/mcp-kit/src'];
export const SHARED_CLI_EMITTER = 'packages/cli-kit/src/app/telemetry.ts';
export const SHARED_MCP_EMITTER = 'packages/mcp-kit/src/product-api.ts';

let agentCached: Emit[] | undefined;

export function sharedAgentEmitters(): Emit[] {
  agentCached ??= scanEmitters(MONOREPO, SHARED_AGENT_ROOTS, '');
  return agentCached;
}

// What an app's edition of the one help centre sends in its name (liveworkspace/apps/help/editions/<app>: the
// Repair this Browser tool's copied diagnostics and repairs), with paths from the monorepo root. An app whose edition
// is not made yet sends nothing through one.
const helpEditionCache = new Map<string, Emit[]>();

export function helpEditionEmitters(app: string): Emit[] {
  let emits = helpEditionCache.get(app);
  if (!emits) {
    const edition = `liveworkspace/apps/help/editions/${app}`;
    emits = existsSync(resolve(MONOREPO, edition)) ? scanEmitters(MONOREPO, [edition], '') : [];
    helpEditionCache.set(app, emits);
  }
  return emits;
}

let siteCached: Emit[] | undefined;

export function sharedSiteEmitters(): Emit[] {
  siteCached ??= scanEmitters(MONOREPO, SHARED_SITE_ROOTS, '');
  return siteCached;
}
