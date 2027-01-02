// Test support for metric-emitters.test.ts: the values each COMPUTED emitter
// can send. The emitter scan (emitter-scan.ts) knows a computed emit site
// exists but not what its type will be, and "some chart counts this
// category·action" is not enough: `UI·Changed·Presentation-<field>` sat on
// no chart at all, unseen because a chart existed on the pair.
//
// So every computed site is declared here by `<path> <Category>·<Action>`,
// with the values it can send. Where the set is closed and written down
// somewhere, the values are read from that source, so they cannot drift;
// where it is open (an article slug, a page path, a status code), `open`
// says why and the values are representative samples. The test fails on a
// computed site with no entry, an entry with no site, or a value no chart
// counts.

import { SIGNUP_CHANNELS } from '@liveworkspace/attribution';
import { WALKTHROUGH_LIMITS } from '../_shared/snapshot-walkthrough-metrics';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EXPLORER_TELEMETRY_EVENTS, VISITOR_KINDS } from '@liveworkspace/telemetry';
import {
  platformComputedEmitters,
  SHARED_CLI_EMITTER,
  SHARED_MCP_EMITTER,
} from '../platform-emitters';
import {
  LEVEL_TELEMETRY_TYPE,
  ALL_CTA_SOURCES,
  ALL_TIMING_TYPES,
  pascalToken,
  isValidTelemetryEvent,
  COMMUNITY_CATEGORY_TYPES,
} from '@livesites/api-schema';
import { countedVerbs } from '@livesites/agent-verbs';
import { MCP_TOOL_VERBS } from '@livesites/agent-verbs/mcp';

type ComputedValues = {
  values: readonly (string | null)[];
  // Why the list is samples rather than the whole set. Unset: it is the set.
  open?: string;
};

const APPS = resolve(__dirname, '../../../../../../livesites/apps');
const read = (path: string) => readFileSync(resolve(APPS, path), 'utf8');

// Every quoted token in the first block that follows `marker`.
function tokensAfter(source: string, marker: string, close: string): string[] {
  const start = source.indexOf(marker);
  if (start < 0) return [];
  const block = source.slice(start, source.indexOf(close, start + marker.length));
  return [...block.matchAll(/'([A-Za-z0-9-]+)'/g)].map((m) => m[1]!);
}

// The Explorer filter lens's facets (docs/specs/013-workspace/explorer-filters.md "Telemetry"): the values of the shared
// Explorer's LENS_TELEMETRY_TYPES, whose keys are lower case.
const LENS_FACETS = tokensAfter(
  read('../../packages/explorer/src/lens/dimensions.ts'),
  'export const LENS_TELEMETRY_TYPES',
  '}',
).filter((token) => /^[A-Z]/.test(token));

// The api's email templates: `export type EmailKind = 'Welcome' | ...;`.
const EMAIL_KINDS = tokensAfter(read('api/src/email/templates.ts'), 'export type EmailKind', ';');

// The verbs the CLI counts (packages/agent-verbs), as their `Cli·Used` types.
const CLI_VERBS = countedVerbs().map((v) => pascalToken(v.id));

// Each tool the MCP server registers, from its verb (packages/agent-verbs mcp-tools.ts), as pascalToken(name).
const MCP_TOOLS = MCP_TOOL_VERBS.map((v) => pascalToken(v.mcp.tool));

// The Appearance settings' labels (@liveworkspace/ui appearance-cycle.ts), the
// editor's `UI·Toggled` type on an explicit pick.
const APPEARANCE_LABELS = tokensAfter(
  read('../../packages/ui/src/appearance/appearance-cycle.ts'),
  'export const APPEARANCE_LABEL',
  '};',
);

// The Trash a restored design sat in: useSiteTrashed's `from`.
const TRASH_TYPES = ['Personal', 'Team'];

// The image picker's search failures (@liveworkspace/workbench lib/image-search/telemetry.ts):
// every `ImageSearch.<Reason>` token in its fixed tables.
const IMAGE_SEARCH_WARNINGS = [
  ...new Set(
    [
      ...read('../../packages/workbench/src/lib/image-search/telemetry.ts').matchAll(
        /'(ImageSearch\.[A-Za-z.]+)'/g,
      ),
    ].map((m) => m[1]!),
  ),
];

const SLUGS = ['your-first-diagram', 'tips-format-painter', 'connect-ai-mcp'];
const SLUG_WHY = "a help article's telemetry id, one per registered article";
const THEMES = ['Default', 'Plum', 'Unknown'];
const THEME_WHY = "themeTelemetryLabel(themeId): a built-in theme's label, or Unknown";
const TEMPLATES = ['WireframePhone', 'WireframeBrowser'];
const TEMPLATE_WHY = "titleCaseType(kind): a template's kind";
const API_ERRORS = [
  'Http403.LoadTab.Forbidden',
  'Http500.SaveTab',
  'Network.Put.Sites.Tabs',
  'Auth.NoSessionToken',
  'SaveFailed.TypeError',
];
const API_ERROR_WHY = 'a status or kind plus the request that failed, and the worker error token';

// Where a changeset came from, read off the front door's own type so the list cannot drift.
const AGENT_FRONT_DOORS = tokensAfter(
  read('api/src/changesets/front-door.ts'),
  'export type FrontDoor =',
  ';',
);

// The UI Scale slider's per-part rows (settings-catalogue.ts uiScalePartRow), each naming its token in the copy
// it hands the helper, which builds the row's event from it.
const UI_SCALE_PARTS = [
  ...read('live/components/dialogs/settings/settings-catalogue.ts').matchAll(
    /uiScalePartRow\('[A-Za-z]+', \{[^}]*?changed: '([A-Za-z]+)'/g,
  ),
].map((m) => m[1]!);

export const COMPUTED_EMITTERS: Record<string, ComputedValues> = {
  // The UI Scale slider's per-part rows (UI_SCALE_PARTS above).
  'apps/live/components/dialogs/settings/settings-catalogue.ts UI·Changed': {
    values: UI_SCALE_PARTS,
  },
  // The Explorer on liveworkspace.app, in this app's name: its closed token lists (../platform-emitters.ts).
  // Where a sign-up came from (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"): the
  // channel of the browser's first touch, one of the closed list in @liveworkspace/attribution.
  'apps/api/src/auth/session-telemetry.ts Session·Attributed': { values: SIGNUP_CHANNELS },
  // Whether a new visitor is likely a person ("Likely real and likely bots" there): each kind of its one shared list.
  'apps/live/lib/local-identity.ts Participant·Judged': {
    values: VISITOR_KINDS.map((k) => k.token),
  },
  ...platformComputedEmitters(isValidTelemetryEvent),
  // The api worker.
  'apps/api/src/email/client.ts Email·Sent': { values: EMAIL_KINDS },
  // Someone's first time in through a link, by its level (@liveworkspace/index-app JOINED_TELEMETRY_TYPE, the
  // same table as the api schema's).
  'apps/api/src/routes/internal-items.ts Document·Joined': {
    values: Object.values(LEVEL_TELEMETRY_TYPE),
  },
  'apps/api/src/email/client.ts Error·Api': {
    values: ['Http500.SendEmail', 'Http429.SendEmail'],
    open: '<code>.SendEmail, the code Email Service refuses with (Network when it has none)',
  },
  // Agent changesets (docs/specs/024-agents/agent-changesets.md), typed by the front door
  // (apps/api/src/changesets/front-door.ts).
  ...Object.fromEntries(
    ['Applied', 'Reverted'].map((action) => [
      `apps/api/src/changesets/after.ts Agent·${action}`,
      { values: AGENT_FRONT_DOORS },
    ]),
  ),
  // Agent presence (docs/specs/024-agents/agent-presence.md), typed by the same front door.
  'apps/api/src/routes/agent-presence-routes.ts Agent·Present': { values: AGENT_FRONT_DOORS },
  'apps/api/src/index.ts Error·Api': {
    values: ['Internal.Put.Sites.Tabs', 'Internal.Get.Sites'],
    open: 'Internal.<Method>.<Route>, the route the worker was serving',
  },

  // The CLI (apps/cli, over the shared run).
  [`${SHARED_CLI_EMITTER} Cli·Used`]: { values: CLI_VERBS },
  [`${SHARED_CLI_EMITTER} Error·Api`]: {
    values: ['Http503.TabView', 'Internal.SiteLs'],
    open: 'a status or Internal, plus the command that failed',
  },

  // The MCP worker.
  'apps/mcp/src/tool-annotations.ts Mcp·Used': { values: MCP_TOOLS },
  [`${SHARED_MCP_EMITTER} Error·Api`]: {
    values: ['Http503.CreateSite', 'Internal.ReadSite'],
    open: 'a status or Internal, plus the tool that failed',
  },

  // The help centre.
  'liveworkspace/packages/help-site/src/components/ArticleShell.tsx Help·View': {
    values: SLUGS,
    open: SLUG_WHY,
  },
  'liveworkspace/packages/help-site/src/components/AppSwitch.tsx Help·Changed': {
    values: [
      'Scope.livediagram',
      'Scope.liveplanner',
      'Scope.livedocuments',
      'Scope.livedesign',
      'Scope.livehuddle',
      'Scope.liveknowledge',
      'Scope.livesites',
      'Scope.livemanage',
      'Scope.all',
    ],
  },
  'liveworkspace/packages/help-site/src/lib/use-article-vote.ts Help·Helpful': {
    values: SLUGS,
    open: SLUG_WHY,
  },
  'liveworkspace/packages/help-site/src/lib/use-article-vote.ts Help·Unhelpful': {
    values: SLUGS,
    open: SLUG_WHY,
  },

  // The Automations screen's templates (docs/specs/013-workspace/automations.md "Templates"): one per template id,
  // SITE_TEMPLATES in @livesites/design/automations, written out as this app takes no dependency on it.
  'apps/live/components/automations/site-plumbing.ts UI·Opened': {
    values: [
      'publish-friday',
      'publish-approved',
      'tell-me-live',
      'changes-waiting',
      'publish-tell',
      'publish-webhook',
      'enquiry-email',
      'enquiry-card',
      'enquiry-slack',
      'enquiry-person',
      'enquiry-follow',
      'holidays',
      'sale',
      'event-finished',
      'summer-hours',
      'republish-content',
      'update-from-plan',
      'share-news',
      'month-record',
      'still-current',
      'problem-found',
      'publish-failed',
      'weekly-summary',
      'snapshot-friday',
      'snapshot-quiet',
      'reset-practice',
      'feedback-slack',
      'feedback-done',
      'thread-sorted',
      'jobs-plan',
      'job-done',
      'welcome-editors',
      'access-slack',
      'agent-edits',
      'version-notes',
    ].map((id) => `AutomationTemplate.${id}`),
  },

  // Shared packages.
  'packages/telemetry-client/src/errors.ts Error·Client': {
    values: ['Uncaught.Design.TypeError', 'UnhandledRejection.Explorer.Error'],
    open: 'a kind, the page it happened on, and the error name',
  },
  // The Community's help deep links (docs/specs/025-community/community.md "Where Community is linked from"):
  // COMMUNITY_HELP's two ids.
  'packages/ui/src/community/CommunityHelpLink.tsx UI·Opened': {
    values: ['community', 'finding-community-documents'],
    open: SLUG_WHY,
  },
  // The header Help of a shared surface (Snapshots, Automations, Pro, Settings, the workbench's own): its help path's last segment.
  'packages/workbench/src/bindings.ts UI·Opened': {
    values: SLUGS,
    open: SLUG_WHY,
  },
  'packages/ui/src/page-view-tracker.tsx Page·View': {
    values: ['/', '/site', '/explorer/timeline', '/help/canvas/links', '/telemetry'],
    open: 'the page path, ids and query strings stripped',
  },

  // The editor.
  // Start a Site (livesites/docs/specs/004-interface-design/site-editor.md): the way in, START_TELEMETRY's values.
  'apps/live/components/site/StartSiteDialog.tsx Template·Used': {
    values: ['SiteTemplate', 'SiteDescribed', 'SiteBlank'],
  },
  // A section connected to another app's item (livesites/docs/specs/050-connected-content): one value per kind.
  'apps/live/components/site/connected/ConnectContentSheet.tsx Element·Added': {
    values: ['SiteConnectedArticle', 'SiteConnectedDoc', 'SiteConnectedForm', 'SiteConnectedSite'],
  },
  'apps/live/app/site/[id]/useSiteTrashed.ts Trash·Restored': { values: TRASH_TYPES },
  // Home's first-run welcome, through the Explorer's welcome host, and a card picked from Most Used or Recent (or See
  // More followed) and a failed read of Home retried, through its onHome prop (@liveworkspace/explorer).
  'apps/live/app/embed/workbench/ExplorerHost.tsx Home·Selected': {
    values: EXPLORER_TELEMETRY_EVENTS['Home·Selected'],
  },
  'apps/live/app/embed/workbench/ExplorerHost.tsx Home·Loaded': {
    values: EXPLORER_TELEMETRY_EVENTS['Home·Loaded'],
  },
  // The filter lens, through the Explorer's onLensSelected prop.
  'apps/live/app/embed/workbench/ExplorerHost.tsx Explorer·Selected': { values: LENS_FACETS },
  'apps/live/app/new/page.tsx Theme·Changed': { values: THEMES, open: THEME_WHY },
  'apps/live/app/new/page.tsx Template·Used': { values: TEMPLATES, open: TEMPLATE_WHY },
  // Publishing to the Community: the post's category, as communityCategoryType.
  // Through the Share dialog's Community tab (@liveworkspace/community-ui), bound in lib/community-share-host.tsx.
  'apps/live/lib/community-share-host.tsx Community·Shared': { values: COMMUNITY_CATEGORY_TYPES },
  'apps/live/lib/community-share-host.tsx Community·Changed': {
    values: COMMUNITY_CATEGORY_TYPES,
  },
  // The landing funnel (docs/specs/019-marketing/landing-funnel.md): the CTA a /new visit came from.
  'apps/live/app/new/useCtaAttribution.ts Cta·Opened': { values: ALL_CTA_SOURCES },
  'apps/live/app/new/useCtaAttribution.ts Cta·Created': { values: ALL_CTA_SOURCES },
  // A site tab's export (livesites docs/specs/020-import-export/site-export.md "Telemetry"): one page or every page.
  'apps/live/components/dialogs/SiteExportDialog.tsx Document·Exported': {
    values: ['SitePNG', 'SitePNGPages', 'SitePDF', 'SitePDFPages'],
  },
  'apps/live/components/dialogs/SettingsDialog.tsx UI·Opened': {
    values: ['SettingsAppearance', 'SettingsEditor', 'SettingsAccount', 'SettingsPrivacy'],
    open: 'Settings<Category>, one per Settings category',
  },
  // The section galleries (components/site/bar/SectionGallery.tsx), the one catalogue the browser shows here.
  'apps/live/components/palette/PaletteCategoryBrowser.tsx UI·Searched': {
    values: ['SiteGallerySearch'],
  },
  'apps/live/components/palette/PaletteCategoryBrowser.tsx UI·Opened': {
    values: ['SiteGalleryKind'],
  },
  'apps/live/components/panels/SearchPanel.tsx UI·Opened': { values: SLUGS, open: SLUG_WHY },
  'apps/live/components/panels/SearchPanel.tsx Search·Selected': {
    values: ['Site', 'Shared', 'Folder', 'Team', 'Tab', 'Element', 'Command', 'Workspace'],
  },
  // Image Search's warnings (the workbench's shared createImageSearch).
  'packages/workbench/src/hooks/ui/useImageSearch.ts Error·Warning': {
    values: IMAGE_SEARCH_WARNINGS,
  },
  'packages/workbench/src/components/primitives/AreaErrorBoundary.tsx Error·Client': {
    values: ['Render.Canvas.TypeError', 'Render.Header.Error'],
    open: 'Render.<Area>.<ErrorName>',
  },
  'apps/live/components/primitives/HelpArticleLink.tsx UI·Opened': {
    values: SLUGS,
    open: SLUG_WHY,
  },
  // Load recovery (docs/specs/007-editor/load-recovery.md): the watchdog's warnings, and a throw in
  // the load named by its error.
  'packages/workbench/src/hooks/persistence/useIdentityBootstrapCore.ts Error·Warning': {
    values: [
      'SiteLoad.TimedOut.Identity',
      'SiteLoad.TimedOut.Participant',
      'SiteLoad.TimedOut.Design',
      'SiteLoad.TimedOut.Share',
      'SiteLoad.TimedOut.FirstTab',
      'SiteLoad.AutoReload',
      'SiteLoad.Late',
    ],
  },
  'packages/workbench/src/hooks/persistence/useIdentityBootstrapCore.ts Error·Client': {
    values: ['SiteLoad.TypeError', 'SiteLoad.Error'],
    open: 'SiteLoad.<ErrorName>',
  },
  'apps/live/components/providers/ErrorTelemetryBoot.tsx Error·Warning': {
    values: ['OfflineStore.Unavailable', 'SessionToken.TimedOut', 'SessionToken.Unreachable'],
  },
  'apps/live/components/providers/ErrorTelemetryBoot.tsx Error·Api': {
    values: API_ERRORS,
    open: API_ERROR_WHY,
  },
  // The limit a walkthrough met, one of the four the shared recorder names.
  'packages/walkthrough/src/telemetry.ts Walkthrough·Refused': {
    values: [...WALKTHROUGH_LIMITS],
  },
  'apps/live/hooks/ui/useAppearance.ts UI·Toggled': { values: APPEARANCE_LABELS },
  // The Share dialog's reports, through its onTelemetry prop (@liveworkspace/explorer ShareDialog.tsx): each a fixed
  // token from the package.
  'apps/live/lib/explorer-share-host.ts UI·Copied': {
    values: ['ShareLink', 'EmbedCode', 'LiveImage'],
  },
  'apps/live/lib/explorer-share-host.ts Document·Removed': { values: ['ShareLink'] },
  'apps/live/lib/explorer-share-host.ts Document·Shared': {
    values: EXPLORER_TELEMETRY_EVENTS['Document·Shared'],
  },
  // Folders, default folders, the Trash, through the Explorer's onOrganise prop (lib/explorer-organise.ts): the
  // Explorer's closed list.
  'apps/live/lib/explorer-organise.ts Folder·Created': {
    values: EXPLORER_TELEMETRY_EVENTS['Folder·Created'],
  },
  'apps/live/lib/explorer-organise.ts Folder·Moved': {
    values: EXPLORER_TELEMETRY_EVENTS['Folder·Moved'],
  },
  'apps/live/lib/explorer-organise.ts Folder·Deleted': {
    values: EXPLORER_TELEMETRY_EVENTS['Folder·Deleted'],
  },
  'apps/live/lib/explorer-organise.ts Folder·Changed': {
    values: EXPLORER_TELEMETRY_EVENTS['Folder·Changed'],
  },
  'apps/live/lib/explorer-organise.ts Folder·Cleared': {
    values: EXPLORER_TELEMETRY_EVENTS['Folder·Cleared'],
  },
  'apps/live/lib/explorer-organise.ts Trash·Restored': {
    values: EXPLORER_TELEMETRY_EVENTS['Trash·Restored'],
  },
  'apps/live/lib/explorer-organise.ts Trash·Deleted': {
    values: EXPLORER_TELEMETRY_EVENTS['Trash·Deleted'],
  },
  'apps/live/lib/explorer-organise.ts Trash·Cleared': {
    values: EXPLORER_TELEMETRY_EVENTS['Trash·Cleared'],
  },
  'apps/live/lib/explorer-share-host.ts UI·Selected': { values: ['LiveImageTab'] },
  'apps/live/lib/explorer-share-host.ts UI·Started': { values: ['ShareTour'] },
  'apps/live/lib/explorer-share-host.ts UI·Ended': {
    values: ['ShareTourCompleted', 'ShareTourSkipped'],
  },
  // The Inbox's reports, through its onTelemetry prop (@liveworkspace/explorer InboxPane.tsx, inbox/InboxRows.tsx).
  'apps/live/lib/explorer-inbox-host.ts Activity·Opened': { values: [null] },
  'apps/live/lib/explorer-inbox-host.ts Activity·Selected': {
    values: ['Action', 'Card', 'Thread', 'CardThread', 'FormResponses'],
  },
  'apps/live/lib/explorer-inbox-host.ts Activity·Loaded': { values: ['Retry'] },
  'apps/live/lib/explorer-inbox-host.ts Activity·Changed': {
    values: ['All', 'MyActions', 'AssignedByMe', 'Comments', 'FormResponses'],
  },
  'apps/live/lib/explorer-inbox-host.ts Activity·Added': { values: ['Reply'] },
  'apps/live/lib/explorer-inbox-host.ts Activity·Resolved': {
    values: ['Thread', 'Action', 'Card'],
  },
  // Timings (docs/specs/017-telemetry/timing-telemetry.md): every editor timing and every app's Web
  // Vitals go through the one reportTiming, so this one site sends every metric in every bucket.
  'packages/telemetry-client/src/timing.ts Timing·Measured': { values: ALL_TIMING_TYPES },
};
