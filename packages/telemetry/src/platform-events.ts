// liveworkspace.app's own events (liveworkspace/docs/specs/008-telemetry/telemetry.md "Its own events"): what the site
// reports in its own name and never in an app's, because it is every app's at once. Today the project kits
// (liveworkspace/docs/specs/004-index/kits.md "Telemetry"): a run started, retried, completed and removed, each with
// its kit's token.
//
// One list for the three that must agree: the site's emitter (it sends nothing else in these categories), the
// service's ingest (liveworkspace.app's vocabulary), and the All apps view's Project Kits chart.

import { TELEMETRY_APPS } from './apps';
import type { TelemetryWireEvent } from './wire';

// Each kit's token, the catalogue's ids (@liveworkspace/index-client KITS) in the dashboards' casing.
export const KIT_TELEMETRY_TYPES = [
  'SoftwareProject',
  'ProductLaunch',
  'TeamWorkshop',
  'WebsiteBuild',
  'BusinessLaunch',
  'Event',
  'FreelancePortfolio',
  'JobSearch',
  'Course',
  'ClubOrCommunity',
  'StudyProject',
  'Hiring',
] as const;
export type KitTelemetryType = (typeof KIT_TELEMETRY_TYPES)[number];

// A run's steps, in the order the chart lists them.
export const KIT_TELEMETRY_ACTIONS = ['Started', 'Retried', 'Completed', 'Removed'] as const;
export type KitTelemetryAction = (typeof KIT_TELEMETRY_ACTIONS)[number];

// The first-run setup's steps (liveworkspace/docs/specs/003-accounts/onboarding.md "Behaviour"), in order: the welcome,
// then the seven. Each is reached, skipped or completed; Left is Finish later pressed on that step.
export const ONBOARDING_TELEMETRY_STEPS = [
  'Welcome',
  'You',
  'Connect',
  'Ai',
  'Tools',
  'Team',
  'Pro',
  'Start',
] as const;
export type OnboardingTelemetryStep = (typeof ONBOARDING_TELEMETRY_STEPS)[number];
export const ONBOARDING_TELEMETRY_ACTIONS = ['Reached', 'Skipped', 'Completed', 'Left'] as const;
export type OnboardingTelemetryAction = (typeof ONBOARDING_TELEMETRY_ACTIONS)[number];

// What people choose inside the setup (owner, 2026-12-12: "see what people use"): the Start step's app, Blank, template,
// every template or import; the AI kind; what Connect switched on; what Tools copied; the Team step's team made, joined
// or invited to. Never which template, name or address.
export const ONBOARDING_TELEMETRY_PICKS = [
  'Start.App',
  'Start.Blank',
  'Start.Template',
  'Start.AllTemplates',
  'Start.Import',
  'Ai.BuiltIn',
  'Ai.OwnKey',
  'Ai.Off',
  'Connect.Google',
  'Connect.Drive',
  'Connect.Push',
  'Tools.Mcp',
  'Tools.Cli',
  'Team.Created',
  'Team.Joined',
  'Team.Invited',
  'Pro.Checkout',
] as const;
export type OnboardingTelemetryPick = (typeof ONBOARDING_TELEMETRY_PICKS)[number];

// The one Explorer's newer controls on liveworkspace.app (liveworkspace/docs/specs/004-index/one-explorer.md
// "Telemetry"): the Which Apps picker (one app, several or all), a space dashboard edited and its widgets, the Pro card
// or a Free Plan badge pressed, the Inbox's team invitations answered, and an organisation's Restrict Members, AI in
// Teams, Community Publishing, Remove From Organisation and Upgrade Space to Pro. By control only: never a
// team, a domain or a person.
export const WORKSPACE_TELEMETRY_PICKS = [
  'Apps.One',
  'Apps.Several',
  'Apps.All',
  'Dashboard.Edited',
  'Widget.Added',
  'Widget.Removed',
  'Pro.Upgrade',
  'Pro.Badge',
  'Invitation.Joined',
  'Invitation.Declined',
  'Organisation.Restricted',
  'Organisation.AiOff',
  'Organisation.AiOn',
  'Organisation.CommunityOff',
  'Organisation.CommunityOn',
  'Organisation.Unrestricted',
  'Organisation.TeamRemoved',
  'Organisation.UpgradeTeam',
  'Courses.Opened',
  'Courses.Results',
  'Courses.Unread',
  'Courses.Retry',
] as const;
export type WorkspaceTelemetryPick = (typeof WORKSPACE_TELEMETRY_PICKS)[number];

export const PLATFORM_OWN_TELEMETRY_EVENTS = {
  'Kit·Started': KIT_TELEMETRY_TYPES,
  'Kit·Retried': KIT_TELEMETRY_TYPES,
  'Kit·Completed': KIT_TELEMETRY_TYPES,
  'Kit·Removed': KIT_TELEMETRY_TYPES,
  // A token minted on liveworkspace.app's OAuth pages (liveworkspace/docs/specs/021-mcp/mcp.md): an AI tool connected
  // through the one MCP's consent page (`MCP`), or an app's CLI signed in there or on the device page (`Cli`).
  'Token·Created': ['MCP', 'Cli'],
  // The front door's tour, the platform's intro video (liveworkspace/docs/specs/006-media/tours.md "Telemetry"): pressed
  // to watch from the band's poster (`Card`) or a chapter, started, a chapter jumped to in the player, watched to the
  // end, shut early, or unable to play. The products' landing pages send the same under their own `Intro`.
  'Intro·Opened': ['Card', 'Chapter'],
  'Intro·Played': [null],
  'Intro·Selected': ['Chapter'],
  'Intro·Ended': [null],
  'Intro·Closed': [null],
  'Intro·Refused': [null],
  // The first-run setup: by step, never a name, an address, a key or a team.
  'Onboarding·Reached': ONBOARDING_TELEMETRY_STEPS,
  'Onboarding·Skipped': ONBOARDING_TELEMETRY_STEPS,
  'Onboarding·Completed': ONBOARDING_TELEMETRY_STEPS,
  'Onboarding·Left': ONBOARDING_TELEMETRY_STEPS,
  'Onboarding·Selected': ONBOARDING_TELEMETRY_PICKS,
  'Workspace·Selected': WORKSPACE_TELEMETRY_PICKS,
} as const satisfies Record<string, readonly (string | null)[]>;

const TYPES = PLATFORM_OWN_TELEMETRY_EVENTS as Record<string, readonly (string | null)[]>;

// The one help centre's All Apps view (liveworkspace/docs/specs/017-help/blueprints/help-centre.md "Telemetry"), at
// www.liveworkspace.app/help: the events each app's help sends in its own name, here in liveworkspace.app's, so the
// batch's app is the scope. `View`, `Helpful` and `Unhelpful` carry the article's telemetry id, a bounded token;
// `Searched` the outcome ('Results' | 'NoResults'), never the query; `Changed` the app switch's move
// ('Scope.<scope>').
const HELP_SEARCH_TYPES: readonly string[] = ['Results', 'NoResults'];
// Every app's help and All Apps, from the app list itself, so a new app's switch is counted from the start.
const HELP_SCOPE_TYPES: readonly string[] = [
  ...TELEMETRY_APPS.map((app) => `Scope.${app.slice(0, -'.app'.length)}`),
  'Scope.all',
];
const HELP_ARTICLE_TYPE = /^[a-z0-9-]{1,40}$/;

/** Whether the All Apps help could have sent this event: a Help action with its own kind of token. */
export function isPlatformHelpTelemetryEvent(event: TelemetryWireEvent): boolean {
  if (event.category !== 'Help') return false;
  const type = event.type ?? null;
  switch (event.action) {
    case 'Searched':
      return type !== null && HELP_SEARCH_TYPES.includes(type);
    case 'Changed':
      return type !== null && HELP_SCOPE_TYPES.includes(type);
    case 'View':
    case 'Helpful':
    case 'Unhelpful':
      return type !== null && HELP_ARTICLE_TYPE.test(type);
    default:
      return false;
  }
}

/** Whether liveworkspace.app could have sent this event in its own name: a known pair with one of its tokens, or one
 *  of the All Apps help's events. */
export function isPlatformOwnTelemetryEvent(event: TelemetryWireEvent): boolean {
  if (isPlatformHelpTelemetryEvent(event)) return true;
  const types = TYPES[`${event.category}·${event.action}`];
  return types !== undefined && types.includes(event.type ?? null);
}
