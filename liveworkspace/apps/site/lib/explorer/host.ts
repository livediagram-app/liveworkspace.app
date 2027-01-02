// What liveworkspace.app hands the shared Explorer (@liveworkspace/explorer) to be its host
// (liveworkspace/docs/specs/010-site/site.md "The Explorer"): which app the person came from, and every app's addresses (an item,
// a share link, New, Help, the offline view), all from the sites registry (@liveworkspace/sites).

import {
  type DefaultFolderOption,
  type ExplorerView,
  type HelpHref,
  type LensOption,
} from '@liveworkspace/explorer';
import type { App } from '@liveworkspace/index-client';
import {
  DEFAULT_FOLDER_OPTIONS as DIAGRAM_FOLDER_OPTIONS,
  type TemplateFamily as DiagramFamily,
} from '@livediagram/api-schema';
import {
  TEMPLATE_FAMILIES as PLAN_FAMILIES,
  type TemplateFamily as PlanFamily,
} from '@liveplanner/api-schema';
import { APP_ITEMS, EXPLORER_FROM_PARAM, isAppName, type AppName } from '@liveworkspace/sites';
import { explorerViewArticlePath } from '@/lib/help/platform-help';
import type { Arrival } from './arrival';
import { keepFrom } from './keep-from';
import { appOrigin, workspaceHref } from './page-app';

// Modules of their own, as a page outside the Explorer uses them alone (a guest's sign-in, a project kit's Open, a
// link in the Community): this one would bring it the rest.
export { appItemHref, itemHref, newItemHref, shareUrl, startHref } from './item-addresses';
export { keepFrom };
export { appOfUrl, arrival, LAST_APP_KEY, readLastApp, rememberApp, type Arrival } from './arrival';

// Each view's Help article, in the app's own help centre (every app's has the Explorer's articles).
// A view with no article (Invites) shows no Help button.
const VIEW_HELP: Partial<Record<ExplorerView['kind'], string>> = {
  home: 'explorer/home',
  all: 'explorer/personal-space',
  folder: 'explorer/folders',
  team: 'explorer/team-spaces',
  organisation: 'collaboration/teams/organisations',
  recent: 'explorer/recent',
  shared: 'explorer/shared-with-you',
  inbox: 'explorer/activity',
  archived: 'explorer/explorer-page#archived',
  trash: 'account-and-data/trash',
  search: 'explorer/filters',
};
export function helpHrefFor(app: App): HelpHref {
  return (view) => {
    // A view that is a part of an article opens at it (`#`).
    const [slug, part] = VIEW_HELP[view.kind]?.split('#') ?? [];
    return slug ? `${appOrigin(app)}/help/${slug}/${part ? `#${part}` : ''}` : undefined;
  };
}

/** The Explorer in no app, where it mixes every app's work: Help is liveworkspace.app's own articles (lib/help), a
 *  folder's and a team's, else a section of the overview. The Invites view has none. */
export const platformHelpHref: HelpHref = (view) => {
  const path = explorerViewArticlePath(view.kind);
  return path ? workspaceHref(path) : undefined;
};

// ---------- The filter lens's Template chip ----------------------------------------------------------------------

// A label for every family any app files under (each api-schema's TEMPLATE_FAMILIES; livehuddle has none), so a new
// family is a type error here until it has one, rather than a lowercase chip.
const FAMILY_LABELS: Record<PlanFamily | DiagramFamily, string> = {
  retrospective: 'Retrospective',
  kanban: 'Kanban',
};
const familiesOf = (families: readonly (PlanFamily | DiagramFamily)[]): LensOption[] =>
  families.map((value) => ({ value, label: FAMILY_LABELS[value] }));

// The template families each app files its items' intents under (its api-schema's TEMPLATE_FAMILIES), for the
// lens's Template chip. An app with none has no chip.
const LENS_TEMPLATES: Partial<Record<App, readonly LensOption[]>> = {
  liveplanner: familiesOf(PLAN_FAMILIES),
};

export function lensTemplatesFor(app: App): readonly LensOption[] | undefined {
  return LENS_TEMPLATES[app];
}

// Default Folders' entries per editor mode, for an app that files new items by them (its api-schema's
// DEFAULT_FOLDER_OPTIONS). livediagram is mode-only (index-client MODE_ONLY_PLACEMENT_APPS): these are its only entries.
const DEFAULT_FOLDER_OPTIONS: Partial<Record<App, readonly DefaultFolderOption[]>> = {
  livediagram: DIAGRAM_FOLDER_OPTIONS,
};

export function defaultFolderOptionsFor(app: App): readonly DefaultFolderOption[] | undefined {
  return DEFAULT_FOLDER_OPTIONS[app];
}

// ---------- Settings, asked for on the Explorer's address ------------------------------------------------------

/** `?settings=<section>`: the Settings panel's own address (liveworkspace/docs/specs/010-site/site.md "Settings", Addresses). */
export const SETTINGS_PARAM = 'settings';
/** A section of the category `?settings=` opens, to scroll to (`?settings=profile&section=your-devices`). */
export const SECTION_PARAM = 'section';

/** Why Download Your Data's emailed link didn't open (`?settings=data&export=expired`): Settings › Your Data says. */
export { EXPORT_LINK_PARAM } from '@liveworkspace/data-export';

/** The account's notification settings: every notification email's unsubscribe link lands here. */
const NOTIFICATIONS_SETTINGS = `/explorer?${SETTINGS_PARAM}=notifications`;

// The Account section's categories an address can name, by the panel's own category ids (the profile's is `account`).
// `webhooks` left Settings for each document's own (004-index/webhooks.md): an old link to it opens Profile.
const ACCOUNT_CATEGORIES: Readonly<Record<string, string>> = {
  account: 'account',
  profile: 'account',
  notifications: 'notifications',
  tokens: 'tokens',
  webhooks: 'account',
  data: 'data',
  privacy: 'privacy',
  accessibility: 'accessibility',
  ai: 'ai',
};

/** Where the Settings panel opens: the app it is opened for (its side of the switch), the side (`all`, `app`, or null
 *  for this browser's last), and the category, by its id in All (`account:notifications`). */
type SettingsOpening = {
  app: AppName | null;
  scope: 'app' | 'all' | null;
  categoryId: string | null;
};

/** What `?settings=<section>` asks for, the panel opened in place over the Explorer (notification emails, the old
 *  `/account/settings`, an editor's account menu): an Account category on All, `all` on All, an app's name on that
 *  app's side, and anything else (an editor's own category) on the side of the app the person came from. `teams` is
 *  the Invites, beside the teams. Null when it names nothing. */
export function settingsOpening(
  section: string | null,
  app: AppName | null,
): SettingsOpening | 'teams' | null {
  if (!section) return null;
  if (section === 'teams') return 'teams';
  const account = ACCOUNT_CATEGORIES[section];
  // The panel files the Account section's categories under its heading (settings-ui groupedId).
  if (account) return { app, scope: 'all', categoryId: `account:${account}` };
  if (section === 'all' || section === 'apps') return { app, scope: 'all', categoryId: null };
  const named = section.toLowerCase();
  if (isAppName(named)) return { app: named, scope: 'app', categoryId: null };
  return app
    ? { app, scope: 'app', categoryId: null }
    : { app: null, scope: 'all', categoryId: null };
}

// ---------- Why the person was sent here ----------------------------------------------------------------------

export const ENDED_PARAM = 'ended';

/** `?ended=revoked`, set by an editor whose share link was revoked under it, or `?ended=archived`, by one whose file
 *  somebody archived elsewhere (one-explorer.md "Archived from elsewhere while open"): the toast that explains the
 *  arrival. */
export function arrivalNotice(search: string, app: AppName | null): string | null {
  const ended = new URLSearchParams(search).get(ENDED_PARAM);
  const noun = app ? APP_ITEMS[app].noun.toLowerCase() : 'item';
  if (ended === 'revoked')
    return `The link you opened that ${noun} with was revoked, so it is no longer open to you.`;
  if (ended === 'archived')
    return `That ${noun} was archived, so it is closed. If you’re in its space, it’s in the space’s Archive.`;
  return null;
}

// ---------- Retired addresses --------------------------------------------------------------------------------

// Explorer addresses that no longer have a view of their own, kept so links already out there (and every
// notification email's unsubscribe link) land somewhere real. Each replaces itself with its successor.
export const RETIRED_TARGETS = {
  dynamic: '/explorer/all',
  // My Work's root already lists what is in no folder.
  unsorted: '/explorer/all',
  // Favourites (removed November 2026, one-explorer.md "Favourites removed"): My Work.
  favourites: '/explorer/all',
  generated: '/explorer/search?q=made-by%3Aai',
  activity: '/explorer/inbox',
  tags: '/explorer',
  // The Timeline (retired November 2026): Home is where the Explorer opens.
  timeline: '/explorer',
  // Notification switches are the account's: the Settings panel on Notifications, opened in place. Every
  // notification email ever sent carries this address (or `?settings=notifications`) as its unsubscribe link.
  profile: NOTIFICATIONS_SETTINGS,
} as const;

type RetiredView = keyof typeof RETIRED_TARGETS;

/** The app every move inside the Explorer keeps on its address as `?from=` (Work Tracker 1681): the app the person
 *  came from. */
export const keptApp = (arrived: Arrival): AppName | null => arrived.app;

/** A retired address's successor, keeping `?from=` so the Explorer still knows the app. */
export function retiredTarget(view: RetiredView, search: string): string {
  const from = new URLSearchParams(search).get(EXPLORER_FROM_PARAM);
  return keepFrom(RETIRED_TARGETS[view], isAppName(from) ? from : null);
}
