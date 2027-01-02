// API-worker type surface. The wire-format DTOs are now defined in
// `@livesites/api-schema` so the api worker and the live editor
// share the same source of truth (no more parallel type definitions
// drifting between them: see AGENTS.md's reuse-over-duplication
// rule). This file re-exports the canonical names under the
// historical `*DTO` aliases the worker code already uses, and adds
// the worker-only `Env` binding shape that has nowhere else to live.

export type {
  LiveDoc as SiteDTO,
  SiteSummary,
  TabSummary as TabSummaryDTO,
  TabRecord as TabDTO,
  ImageSummary,
  ParticipantRecord as ParticipantDTO,
  ParticipantPresence,
  ShareRole,
  ServerMessage,
  ClientMessage,
} from '@livesites/api-schema';

import type { TimedChanges } from './publish/timed/timed-changes';
import type { Enquiries } from './enquiries/enquiry-keeper';
import type { VisitStore } from './visits/visit-store';
import type { AutomationsAi, ItemHost } from '@liveworkspace/automations/room';
import type { SiteRoom } from './site-room/site-room';
import type { SiteRegistry } from './publish/site-registry';
import type { SubscriptionFetcher } from '@liveworkspace/subscription';

// Worker bindings injected by Cloudflare at runtime. Not part of the
// wire format (purely a server-side capability handle).
export type Env = {
  // Each site's Durable Object (src/site-room/site-room.ts): its content, in its own SQLite, and its
  // realtime room. Reached through site-client.ts `siteRoom(env, siteId)`.
  SITE_ROOM: DurableObjectNamespace<SiteRoom>;
  // liveworkspace's index (liveworkspace/docs/specs/004-index/one-explorer.md, src/index-service.ts): where every site is and who
  // may open it. INDEX_ORIGIN is its origin (`https://www.liveworkspace.app`; locally `http://127.0.0.1:8793`): the
  // grants this api checks are signed by `${INDEX_ORIGIN}/api/index/jwks`. INDEX_KEY is this app's key there, a
  // secret, the same both ways: the index presents it on this app's internal endpoints (`/api/internal/items/*`),
  // and this app presents it to push a site's summary and to act for an API token's account. Unset, the site
  // doors answer as missing and the internal endpoints 404.
  INDEX_ORIGIN?: string;
  // The index Worker, which the grant keys are fetched through (@liveworkspace/index-app service.ts), and accounts,
  // which the token keys are (auth/accounts.ts): a Worker's fetch to another Worker's public route can stall.
  // Unbound, or throwing (a local run without them), the public routes are used.
  INDEX?: Fetcher;
  ACCOUNTS?: Fetcher;
  INDEX_KEY?: string;
  // The live build id: the deploy's commit, the same one baked into the editor build as
  // NEXT_PUBLIC_BUILD_ID (docs/specs/016-platform/stale-builds.md). Unset (local dev, a deployment that
  // sets neither) leaves it off the server release signal.
  BUILD_ID?: string;
  // Signing in through the liveworkspace accounts Worker (docs/specs/014-identity/auth-and-guest-access.md,
  // auth/accounts.ts + routes/auth.ts). ACCOUNTS_URL is its origin, e.g.
  // `https://liveworkspace.app`; its issuer and key set sit under `/api/auth`. API_RESOURCE is
  // what this API was registered as, e.g. `https://livesites.app/api`, and every access token must
  // name it as its audience. With either unset no access token verifies: only guests and links are served.
  ACCOUNTS_URL?: string;
  API_RESOURCE?: string;
  // This app's OAuth client at the accounts Worker (its scripts/register-client.ts). Only the
  // /api/auth routes read them; the secret is a `wrangler secret`.
  ACCOUNTS_CLIENT_ID?: string;
  ACCOUNTS_CLIENT_SECRET?: string;
  // Local dev only: the origin the browser is on (the router, `http://localhost:3700`), which the
  // sign-in redirect returns to. Unset in production, where the request's own origin is right.
  AUTH_ORIGIN?: string;
  // The OAuth server the CLI signs in through (docs/specs/015-api/cli.md), an https origin.
  OAUTH_ISSUER?: string;
  // The oldest CLI the api accepts writes from, x.y.z; unset for no floor.
  CLI_MIN_VERSION?: string;
  // The Community's off switch (docs/specs/025-community/community.md "Turning the Community off"): false, 0 or off
  // turns it off; unset leaves it on. See community-service.ts.
  COMMUNITY_ENABLED?: string;
  // The liveworkspace Community service (liveworkspace/docs/specs/007-community/community.md), which keeps every app's
  // posts. Unset means production's, https://www.liveworkspace.app/api/community; staging and local development name
  // their own.
  COMMUNITY_URL?: string;
  // The Community Worker over a service binding, used first at COMMUNITY_URL's path: a call the one MCP makes starts on
  // liveworkspace.app's zone, where the public route is never routed to it (Work Tracker 1718). Absent, the URL.
  COMMUNITY?: Fetcher;
  // livesites's secret on that service (the same value as its COMMUNITY_KEY_LIVESITES), sent as a bearer token
  // on its app routes. A secret (wrangler secret put COMMUNITY_KEY); unset, this deploy has no Community: publishing
  // answers 404 and the capabilities say it is off.
  COMMUNITY_KEY?: string;
  // liveworkspace's media service (liveworkspace/docs/specs/006-media/media.md, src/media.ts), which keeps every app's uploaded
  // images. Unset means production's, https://www.liveworkspace.app/api/media; staging and local development name
  // their own.
  MEDIA_URL?: string;
  // The media service over a service binding (liveworkspace-media), the public MEDIA_URL only its fallback
  // (liveworkspace/docs/specs/006-media/media.md "Over the binding"): a request that reaches this api through the
  // one MCP fetches from liveworkspace.app's zone, where the public route is never routed to the service.
  MEDIA?: Fetcher;
  // Connected content (docs/specs/050-connected-content, blueprint reads-and-publish.md): the source apps' apis, read
  // with the person's own grant from the index. Each over a service binding, its public origin the fallback; neither
  // set, that app's sources can't be read (the Connect Content sheet says so).
  LIVEDOCUMENTS_API?: Fetcher;
  LIVEKNOWLEDGE_API?: Fetcher;
  LIVEPLANNER_API?: Fetcher;
  // livesites's key at liveplanner's internal site-contact door (liveplanner's LIVEPLANNER_KEY_LIVESITES): a published
  // Contact form's card in a plan (publish/site-contact.ts). An internal service key the deploy tops up.
  LIVEPLANNER_KEY?: string;
  // The person check on every published form post (docs/specs/040-publishing/hosting.md "The person check"): the
  // Turnstile widget's secret (a secret; locally Cloudflare's test secret) and its site key (a public var the build
  // writes into the form script). With no secret every post is refused.
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_SITE_KEY?: string;
  LIVEDESIGN_API?: Fetcher;
  LIVEDIAGRAM_API?: Fetcher;
  LIVEDOCUMENTS_API_ORIGIN?: string;
  LIVEKNOWLEDGE_API_ORIGIN?: string;
  LIVEPLANNER_API_ORIGIN?: string;
  LIVEDESIGN_API_ORIGIN?: string;
  LIVEDIAGRAM_API_ORIGIN?: string;
  // Local runs only (`.dev.vars`): "true" answers every connected read from the fixed sources
  // (@liveworkspace/connected-content fixtureReader), so the editor and publish run without the other apps. Never
  // set in a deployed Worker.
  CONNECTED_FIXTURES?: string;
  // livesites's secret on that service, sent as a bearer token. A secret (wrangler secret put MEDIA_KEY); unset,
  // this deploy has no images, and the image endpoints answer 503 so the editor hides them.
  MEDIA_KEY?: string;
  // Pro (liveworkspace/docs/specs/019-subscription/subscription.md): the four vars `subscriptionClientOf(env,
  // 'livesites.app')` reads. PRO_ENABLED is the flag (`true`, `1` or `on`; unset is off, and nothing asks the service);
  // SUBSCRIPTION_KEY is livesites's secret on the subscription service (wrangler secret put), the same value as its
  // SUBSCRIPTION_KEY_LIVESITES; SUBSCRIPTION_URL names a service that is not production's; SUBSCRIPTION is the
  // service binding, the public route when it is absent.
  PRO_ENABLED?: string;
  SUBSCRIPTION_KEY?: string;
  SUBSCRIPTION_URL?: string;
  SUBSCRIPTION?: SubscriptionFetcher;
  // livesites's secret on liveworkspace's Drive mirror (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The apps"), the
  // same value as the service's DRIVE_KEY_LIVESITES: it opens the internal export door (its `file` format) and the
  // import door, nothing else. A secret (wrangler secret put DRIVE_KEY); unset, the mirror has no way in.
  DRIVE_KEY?: string;
  // livesites's secret on liveworkspace's data export (liveworkspace/docs/specs/003-accounts/data-export.md "The apps'
  // doors"), the same value as the service's DATA_EXPORT_KEY_LIVESITES: it opens the internal export door alone, in every
  // format (its `comments` format is the data export's own). A secret (wrangler secret put DATA_EXPORT_KEY); unset,
  // the data export has no way in.
  DATA_EXPORT_KEY?: string;
  // Cloudflare Workers Rate Limiting API binding. Caps per-owner
  // writes (POST / PUT / DELETE) at the configured limit/period in
  // wrangler.toml. Optional so deployments without the
  // feature flag still serve (the check helper returns "allowed"
  // when the binding is absent).
  WRITE_RATE_LIMITER?: { limit: (input: { key: string }) => Promise<{ success: boolean }> };
  // Per-IP limiter for the anonymous telemetry relay (docs/specs/017-telemetry/telemetry.md "The relay"),
  // SEPARATE from WRITE_RATE_LIMITER so it never competes with users'
  // real site writes. Keyed on CF-Connecting-IP. Optional: absent
  // (when unbound) falls through to "allow", same as the write limiter.
  EVENTS_RATE_LIMITER?: { limit: (input: { key: string }) => Promise<{ success: boolean }> };
  // Wrong share codes, 10 a minute per network (GET /api/share/<code>, @liveworkspace/api-kit/share-code-guesses).
  // Optional: absent → no limit.
  SHARE_RATE_LIMITER?: { limit: (input: { key: string }) => Promise<{ success: boolean }> };
  // Per-IP throttle for GET /api/unfurl (docs/specs/009-elements/link-cards.md): an unauthenticated
  // outbound page fetch, so bound abuse. Keyed on CF-Connecting-IP. Optional:
  // absent (when unbound) → "allow".
  UNFURL_RATE_LIMITER?: { limit: (input: { key: string }) => Promise<{ success: boolean }> };
  // Telemetry on/off switch (docs/specs/017-telemetry/telemetry.md) for this worker's own events. A plain
  // wrangler.toml [vars] string; only the literal "true" enables it.
  // Absent/anything-else keeps telemetry fully off: the
  // default, so a deployment never sends analytics unless they opt in.
  TELEMETRY_ENABLED?: string;
  // liveworkspace's central telemetry service (liveworkspace/docs/specs/008-telemetry/telemetry.md). Unset means
  // production's, TELEMETRY_URL in @liveworkspace/telemetry.
  TELEMETRY_URL?: string;
  // The telemetry Worker over a service binding, used first at TELEMETRY_URL's path, for the same reason as COMMUNITY
  // (Work Tracker 1718). Absent, the URL.
  TELEMETRY?: Fetcher;
  // livesites's Worker key for that service (a secret, the same value as the MCP's),
  // sent as X-Telemetry-Key. Unset means this worker sends no telemetry.
  TELEMETRY_KEY?: string;
  // Cloudflare Email Service's `send_email` binding for livesites's own email
  // (docs/specs/014-identity/transactional-email.md, liveworkspace/docs/specs/003-accounts/email.md): notifications, milestones and
  // account deletion. No key: the binding is the credential. When absent none of them is sent. The onboarding
  // series is liveworkspace's, sent by its accounts Worker. `wrangler dev` simulates it, printing each email.
  EMAIL?: SendEmail;
  // From identity for outbound email (optional), a bare address or `Name <address>`. Defaults to
  // "livesites <hello@livesites.app>". The domain must be onboarded to Email Service on this account.
  EMAIL_FROM?: string;
  // Public origin used to build links in emails (optional). Defaults to
  // "https://www.livesites.app".
  APP_BASE_URL?: string;
  // Per-token read limiter for token-authed GETs (docs/specs/015-api/public-api-and-tokens.md §3.5), keyed on the
  // token id. Token writes ride the WRITE_RATE_LIMITER (also keyed on the
  // token id); this covers reads, which that one doesn't. Optional: absent
  // (when unbound) falls through to "allow".
  API_TOKEN_READ_RATE_LIMITER?: {
    limit: (input: { key: string }) => Promise<{ success: boolean }>;
  };
  // Workers AI, for Automations' Summarise with AI and Describe a Rule (docs/specs/013-workspace/automations.md;
  // liveworkspace/docs/specs/018-automations/automations.md "AI"). Absent, both answer "AI isn't set up here" and
  // nothing else changes. AI_GATEWAY (unset by default) routes the calls through an AI Gateway of that id.
  AI?: AutomationsAi;
  AI_GATEWAY?: string;
  // Publishing (docs/specs/040-publishing/blueprints/publish-api.md "Bindings and secrets"). SITES_BUCKET holds the
  // built files, pictures and fonts the host Worker (apps/host) serves; SITES_KV what it looks each request up in,
  // written only by SITE_REGISTRY, the one Durable Object that holds every name, domain, live pointer, report and
  // takedown. Any of the three unbound, publishing answers 503 publishing_off and the panel says so.
  SITES_BUCKET?: R2Bucket;
  SITES_KV?: KVNamespace;
  SITE_REGISTRY?: DurableObjectNamespace<SiteRegistry>;
  // Per account, 10 publishes a minute; per network, report bursts. Absent: allowed.
  PUBLISH_RATE_LIMITER?: { limit: (input: { key: string }) => Promise<{ success: boolean }> };
  REPORT_RATE_LIMITER?: { limit: (input: { key: string }) => Promise<{ success: boolean }> };
  // A published Contact form's answers (publish/site-contact.ts), per network and per site.
  CONTACT_RATE_LIMITER?: { limit: (input: { key: string }) => Promise<{ success: boolean }> };
  // The domain free addresses are under (`livesites.app`; staging `staging.livesites.app`), and the hostname custom
  // domains point their CNAME at (`sites.livesites.app`).
  SITES_DOMAIN?: string;
  SITES_CNAME_TARGET?: string;
  // Custom domains through Cloudflare for SaaS (docs/specs/040-publishing/custom-domains.md "Setting it up"): the
  // flag (`true` turns them on), the zone and an owner-only API token with SSL and Certificates: Edit on it. Until all
  // three are set nothing calls Cloudflare and the panel offers no domain.
  CUSTOM_DOMAINS?: string;
  SAAS_ZONE_ID?: string;
  CLOUDFLARE_SAAS_TOKEN?: string;
  // The moderation door's bearer token (docs/specs/040-publishing/abuse.md "Taking a site down"), owner-only;
  // unset, the moderation doors answer 404.
  MODERATION_TOKEN?: string;
  // Where each site report is mailed (through EMAIL); unset, reports are only kept.
  ABUSE_EMAIL?: string;
};

// The env a site's own code runs with, inside its Durable Object (src/site-room/site-room.ts): the
// worker's bindings plus `SITE_DB`, the site's own SQLite behind the D1 surface the room builds.
// Only the Durable Object can make one, so a content read or write the worker attempts is a type error:
// the worker reaches content through the site's Durable Object instead.
// `ROOM_PEOPLE`: the person tags of the sessions in the site's room right now, so a phone notification skips
// someone already looking at it (docs/specs/014-identity/phone-notifications.md).
// `SNAPSHOT_REVERTED`: a snapshot's revert landed (docs/specs/013-workspace/snapshots.md), so the room forgets its
// ledger and closes every socket with SNAPSHOT_REVERTED_CLOSE.
// `PUBLISH_CHANGED`: the site's publish status changed (docs/specs/040-publishing/publishing.md "An open editor keeps
// up"), so the room tells every session to read it again.
// `VISITS`: the published site's counts (docs/specs/040-publishing/site-dashboard.md), beside its content and never an
// edit of it.
// `TIMED`: what the site's rules have up on it, and when each comes down (docs/specs/040-publishing/timed-changes.md).
// `ENQUIRIES`: what visitors sent through its Contact forms (docs/specs/040-publishing/enquiries.md).
// `AUTOMATIONS` (ItemHost): the site's rules engine (site-room/automations/), so a write a rule hears queues
// its trigger beside itself; `COLLAB`: the comment triggers' watch the outbox's drain hands each changed tab to. Both
// absent outside a room (a test's env, the route probe), where nothing is heard.
export type SiteEnv = Env &
  ItemHost & {
    SITE_DB: D1Database;
    ROOM_PEOPLE?: () => ReadonlySet<string>;
    SNAPSHOT_REVERTED?: (generation: number) => void;
    PUBLISH_CHANGED?: () => void;
    VISITS?: VisitStore;
    TIMED?: TimedChanges;
    ENQUIRIES?: Enquiries;
  };
