// The account's own settings, as plain data (liveworkspace/docs/specs/010-site/site.md "Settings", accounts.md "Settings"): the
// switches in the `all` scope that mean something without an editor, worded as the apps' own Settings word them,
// so a switch reads the same in the Settings panel's Account section as in any app. The editors' chrome (UI scale,
// panel opacity and the rest) is left out: it means nothing without an editor, and each app shows it in its own
// categories.
//
// The Settings panel (@liveworkspace/settings-ui) draws these as its Account section, wherever it is opened:
// liveworkspace.app, the Explorer on an app's address, and every editor.
import { ALL_SETTING_KEYS, isCommonSetting, type AllSettingKey, type SettingsBlob } from './index';

export interface AccountToggle {
  key: AllSettingKey;
  label: string;
  description: string;
  // Space-separated search synonyms.
  keywords?: string;
  // What an unset key means: the apps read most switches as on unless turned off.
  fallback: boolean;
  // Stays last in its section, after the rows each app adds to it (an app's own "Someone Joins My Canvas"): the
  // emails from us rather than about your work.
  closesSection?: true;
  // A page on liveworkspace.app that says more, linked under the description in a new tab (Privacy's events list).
  more?: { path: string; label: string };
}

const on = (
  key: AllSettingKey,
  label: string,
  description: string,
  keywords?: string,
): AccountToggle => ({
  key,
  label,
  description,
  fallback: true,
  ...(keywords ? { keywords } : {}),
});

export const NOTIFICATION_ROWS: AccountToggle[] = [
  on(
    'notifyComments',
    'Someone Comments on My Work',
    'Someone leaves a comment on a diagram, plan, document, design or knowledgebase you own.',
    'email comment reply feedback',
  ),
  on(
    'notifyMentions',
    'Someone Mentions Me in a Comment',
    'A teammate @mentions you in a comment.',
    'email mention tag at comment',
  ),
  on(
    'notifyActionAssigned',
    'Someone Assigns Me an Action',
    'A teammate assigns you an action on an element, or a card on a board.',
    'email action assigned task todo card',
  ),
  on(
    'notifyInviteResponse',
    'Someone Responds to a Team Invite',
    'Someone you invited accepts or declines, for teams you are an admin of.',
    'email invite team accepted declined',
  ),
  {
    ...on(
      'notifyTips',
      'Tips and Check-Ins',
      'Occasional getting-started tips, and a nudge if you have been away a while.',
      'email tips onboarding nudge newsletter',
    ),
    closesSection: true,
  },
  {
    ...on(
      'notifyMilestones',
      'Milestones',
      'A note when you hit one, like sharing your first piece of work.',
      'email milestone achievement celebrate',
    ),
    closesSection: true,
  },
];

// Phone notifications, one switch per kind (./push.ts PUSH_SETTING_KEYS), beside the email ones they mirror. They
// matter only once a device is registered (the Phone section's Turn On Phone Notifications), so they are on unless
// turned off.
export const PUSH_ROWS: AccountToggle[] = [
  on(
    'pushComments',
    'Someone Comments on My Work',
    'Someone leaves a comment on a diagram, plan, document, design or knowledgebase you own.',
    'phone push mobile comment feedback',
  ),
  on(
    'pushMentions',
    'Someone Mentions Me in a Comment',
    'A teammate @mentions you in a comment.',
    'phone push mobile mention tag at',
  ),
  on(
    'pushActionAssigned',
    'Someone Assigns Me an Action',
    'A teammate assigns you an action on an element, or a card on a board.',
    'phone push mobile action assigned task todo card',
  ),
  on(
    'pushThreadReplies',
    'Replies to Threads I Commented In',
    'Someone replies in a comment thread you started or replied to.',
    'phone push mobile reply replies thread conversation',
  ),
];

export const IN_APP_ROWS: AccountToggle[] = [
  on(
    'notificationsEnabled',
    'In-Editor Notifications',
    'A brief note when something happens off screen, like moving something to a folder. Errors and warnings always show.',
    'toast popup confirmation message alert',
  ),
];

export const PRIVACY_ROWS: AccountToggle[] = [
  {
    ...on(
      'telemetryEnabled',
      'Send Anonymous Usage Events',
      'Small events like “a tab was added” that show us which features help. Never your content or who you are, and no third-party trackers. Every event we collect is listed in public, with how often each is sent.',
      'analytics tracking usage data privacy anonymous telemetry events',
    ),
    more: { path: '/telemetry', label: 'See Every Event' },
  },
];

export const ACCESSIBILITY_ROWS: AccountToggle[] = [
  {
    key: 'reduceMotion',
    label: 'Reduce Motion',
    description:
      'Turns off the apps’ animations and transitions on every device you use. Your device’s own setting is always respected too.',
    keywords: 'animation motion vestibular transitions accessibility',
    fallback: false,
  },
];

// Every switch the Account section shows.
export const ACCOUNT_TOGGLES: readonly AccountToggle[] = [
  ...NOTIFICATION_ROWS,
  ...PUSH_ROWS,
  ...IN_APP_ROWS,
  ...PRIVACY_ROWS,
  ...ACCESSIBILITY_ROWS,
];

// Settings › Calls' one row, Calls Open In (liveworkspace/docs/specs/004-index/item-calls.md "Your Calls Space"): a
// livehuddle Space's id, `@meeting` for a new Meeting each call (Work Tracker 1937), `''` for a new Space each call,
// absent when never chosen, which reads as a new Meeting (Work Tracker 2032). Not a switch: the Account section draws it as a picker.
export const CALL_SPACE_KEY = 'callSpace' satisfies AllSettingKey;
// Settings › Calls' second choice, drawn under the first (item-calls.md "The room behind a new Meeting", Work Tracker
// 2073): the livehuddle room Go to Space reaches from a new Meeting, a template's kind; absent is Team Pod.
export const CALL_ROOM_KEY = 'callRoom' satisfies AllSettingKey;

export const CALLS_CATEGORY = {
  label: 'Calls',
  rowLabel: 'Calls Open In',
  description:
    'Where Call opens in every app: a new Meeting or a new livehuddle Space for each call, or one of your own Spaces.',
  keywords:
    'call calls video meeting meetings grid plain huddle livehuddle space room open start default where join meet',
} as const;

// Settings › Calls' Room Behind a New Meeting, the row CALL_ROOM_KEY draws.
export const CALL_ROOM_ROW = {
  label: 'Room Behind a New Meeting',
  description:
    'The livehuddle room Go to Space opens from a Meeting: Team Pod, an office, a hall, a bar or an empty Space.',
  keywords:
    'default room go to space meeting call team pod document room virtual office coworking all-hands hall training library rooftop bar cafe blank template furnished screen',
} as const;

// The first-run setup's progress (liveworkspace/docs/specs/003-accounts/onboarding.md): not a switch; Settings › Profile's
// Set Up liveworkspace link stands for it, opening /welcome again.
export const ONBOARDING_SETTING_KEY = 'onboarding' satisfies AllSettingKey;

// Each space Dashboard's layout as the person arranged it (liveworkspace/docs/specs/004-index/one-explorer.md "One set of
// widgets"): not a switch; Edit Layout and Reset on each Dashboard stand for it.
export const SPACE_LAYOUTS_SETTING_KEY = 'spaceLayouts' satisfies AllSettingKey;

export const ACCOUNT_KEYS: ReadonlySet<string> = new Set([
  ...ACCOUNT_TOGGLES.map((row) => row.key),
  CALL_SPACE_KEY,
  CALL_ROOM_KEY,
  ONBOARDING_SETTING_KEY,
  SPACE_LAYOUTS_SETTING_KEY,
]);

// Shared keys the Account section leaves to the apps: they only mean something inside an editor.
export const EDITOR_ONLY_KEYS: readonly AllSettingKey[] = [
  'panelOpacity',
  'uiScale',
  'uiScalePanels',
  'uiScaleToolbar',
  'uiScaleCornerButtons',
  'middleMousePan',
  'dockButtonNames',
  'customSwatches',
  // Suggest Other Apps: a row in each editor's Getting Started (liveworkspace/docs/specs/016-notifications/suggestions.md).
  'suggestNextApp',
];

// Every shared key is in the Account section, in the Common group (a common setting, shown from the apps'
// catalogues) or deliberately left to the apps.
export function uncatalogued(): AllSettingKey[] {
  return ALL_SETTING_KEYS.filter(
    (key) => !ACCOUNT_KEYS.has(key) && !EDITOR_ONLY_KEYS.includes(key) && !isCommonSetting(key),
  );
}

// A switch's state from the stored scope: a boolean as stored, anything else its fallback.
export function readAccountToggle(all: SettingsBlob, row: AccountToggle): boolean {
  const value = all[row.key];
  return typeof value === 'boolean' ? value : row.fallback;
}

// Settings › Browser Extension (liveworkspace/docs/specs/010-site/site.md "Settings"): the extension for Chrome, Brave and
// Edge, signposted with what it does, Add to Chrome and its help article.
export const EXTENSION_CATEGORY = {
  label: 'Browser Extension',
  description:
    'Your work beside any tab in Chrome, Brave and Edge: a command bar on Alt L, capture to a card, a side panel, live links and an optional new tab.',
  keywords:
    'browser extension chrome brave edge chromium add-on addon plugin install web store toolbar side panel command bar capture clip screenshot new tab live links',
} as const;

// Settings › Privacy › Cookie Choice (liveworkspace/docs/specs/008-telemetry/telemetry.md "Changing it", Work Tracker
// 1946): this address's cookie choice, Accept and Decline in place. One row's words for every app's Settings (each
// editor's catalogue and the shared account categories); kept in this browser for this site, not in the account.
export const COOKIE_CHOICE_ROW_TEXT = {
  key: 'cookieChoice',
  label: 'Cookie Choice',
  description:
    'Whether this site keeps one cookie saying which link first brought you here, and a note of the last day you visited. Kept in this browser, for this site.',
  keywords: 'cookie cookies consent banner pecr gdpr tracking first touch privacy',
} as const;

// Download Your Data (liveworkspace/docs/specs/003-accounts/data-export.md "Settings"): an account's, made on
// liveworkspace's Settings. The category's words wherever it shows, and the stand-in a guest's editor shows in its
// place (each editor's user-preferences.md).
export const DATA_EXPORT_CATEGORY = {
  label: 'Your Data',
  description:
    'Download everything you own in every app, or everything a team you run owns, as one zip: each item’s file, a picture of each tab, your comments and your images.',
  keywords:
    'download export data zip backup archive portability gdpr takeout everything copy leave move team admin',
  signInNote: 'Sign in to download your data.',
} as const;
