// The Settings rows every editor has
// (each product's docs/specs/007-editor/user-preferences.md; settings-catalogue.ts puts them in its
// categories). Words an editor says its own way are left out here and asked for by its row type, so a catalogue that
// forgets one does not compile.
//
// One file per group of editors, each importing whole: an editor loads no row it does not show, and the dashboard's
// scan (liveworkspace/apps/site/app/telemetry) counts a file's events for exactly the apps that import it.
import { DATA_EXPORT_CATEGORY } from '@liveworkspace/settings/account';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import {
  resolveUiScale,
  uiScalePatch,
  withUiScalePatch,
  type UiScalePreferences,
} from '../../../../lib/ui-scale';
import { setUiScalePreview } from '../../../../lib/ui-scale-preview';
import { HIDE_CURSORS_HINT, HIDE_CURSORS_LABEL } from '../../HideCursorsSwitch';
import { emailSwitch, offByDefault, onByDefault, UI_SCALE_SLIDER } from '../settings-row-kit';

export const APPEARANCE_ROW = {
  kind: 'appearance',
  key: 'appearance',
  keywords: 'dark mode light theme colour color night scheme',
  label: 'Theme',
  alsoIn: 'the editor’s footer bar, on a tablet or computer',
  illustration: 'appearance',
} as const;

export const DOCK_BUTTON_NAMES_ROW = {
  // each product's docs/specs/007-editor/editor-app.md "Named on a wide desktop": the names beside the bottom
  // buttons' icons, the footer bar's and the bottom-right cluster's. A phone never names them,
  // so the row is inert there.
  kind: 'toggle',
  key: 'dockButtonNames',
  section: 'Interface',
  label: 'Button Labels',
  desktopOnly:
    'Phones always show these buttons as icons. Your choice still applies on a larger screen.',
  ...onByDefault('dockButtonNames'),
  event: { category: 'UI', on: 'DockButtonNamesOn', off: 'DockButtonNamesOff' },
} as const;

// UI scale (each product's docs/specs/007-editor/ui-scale.md): the working chrome only,
// never the canvas, dialogs or menus. The master sets every part; each
// part's row beneath it overrides that part alone.
export const UI_SCALE_ROW = {
  ...UI_SCALE_SLIDER,
  key: 'uiScale',
  keywords:
    'zoom size bigger smaller larger text font scale magnify low vision chrome interface ui accessibility',
  section: 'Interface',
  label: 'UI Scale',
  read: (p: UiScalePreferences) => resolveUiScale(p),
  write: <P extends UiScalePreferences>(p: P, v: number): P => withUiScalePatch(p, uiScalePatch(v)),
  preview: (v: number | null) => setUiScalePreview(v === null ? null : uiScalePatch(v)),
  event: { category: 'UI', changed: 'UiScale' },
} as const;

export const SHORTCUTS_ENABLED_ROW = {
  kind: 'shortcuts',
  key: 'shortcutsEnabled',
  keywords: 'hotkeys keybindings keys accelerators cmd ctrl',
  label: 'Keyboard Shortcuts',
  description:
    'Turn off if you dictate into this browser or something else needs the keys. Saved on this device only.',
  helpArticle: 'keyboardShortcuts',
} as const;

export const SHORTCUT_LIST_ROW = {
  kind: 'shortcutList',
  key: 'shortcutList',
  keywords: 'hotkeys keybindings list reference cheat sheet keys cmd ctrl',
  label: 'All Shortcuts',
  description: '⌘ is Cmd on a Mac and Ctrl on Windows and Linux.',
} as const;

export const PANEL_OPACITY_ROW = {
  kind: 'slider',
  key: 'panelOpacity',
  keywords: 'transparency translucent fade see through alpha',
  label: 'Panel Opacity',
  helpArticle: 'panelOpacity',
  min: 0.3,
  max: 1,
  step: 0.05,
  format: (v: number) => `${Math.round(v * 100)}%`,
  read: (p: { panelOpacity?: number }) => p.panelOpacity ?? 1,
  write: <P extends { panelOpacity?: number }>(p: P, v: number): P => ({ ...p, panelOpacity: v }),
  event: { category: 'UI', changed: 'PanelOpacity' },
} as const;

export const HIDE_CURSORS_ROW = {
  section: 'Collaborate',
  kind: 'hideCursors',
  key: 'hideCursors',
  available: (ctx: { cursorsDrawn?: boolean }) => ctx.cursorsDrawn !== false,
  label: HIDE_CURSORS_LABEL,
  keywords:
    'cursors pointers names pills participants collaborators hide show busy session distracting',
  description: HIDE_CURSORS_HINT,
} as const;

export const REDUCE_MOTION_ROW = {
  kind: 'toggle',
  key: 'reduceMotion',
  keywords: 'animation transitions accessibility motion sickness vestibular',
  label: 'Reduce Motion',
  description:
    "Turns off the editor's animations and transitions on every device you use. Your device's own setting is always respected too.",
  ...offByDefault('reduceMotion'),
  event: { category: 'UI', on: 'ReduceMotionOn', off: 'ReduceMotionOff' },
} as const;

// Suggest Other Apps (liveworkspace/docs/specs/016-notifications/suggestions.md "One switch for all"): every
// app's suggestions at once, the same switch in every app (the `all` scope).
export const SUGGEST_NEXT_APP_ROW = {
  kind: 'toggle',
  key: 'suggestNextApp',
  keywords:
    'suggestions suggest offers tips nudges cross app plan knowledgebase other apps turn off quiet annoying',
  section: 'Suggestions',
  label: 'Suggest Other Apps',
  description:
    'Now and then, offers to carry what you are working on into another app, such as a retro’s actions into a plan. Off, no app suggests anything.',
  ...onByDefault('suggestNextApp'),
  event: { category: 'UI', on: 'SuggestionsOn', off: 'SuggestionsOff' },
} as const;

export const AUTO_OPEN_EXPLORER_ROW = {
  // Automatically Open Explorer, a common setting (liveworkspace/docs/specs/004-index/one-explorer.md "Opening on
  // the Explorer"): the homepage opens the Explorer instead. The preferences write mirrors it into this address's
  // cookie, which the router reads (@liveworkspace/sites/open-explorer).
  kind: 'toggle',
  key: 'autoOpenExplorer',
  keywords: 'automatically open explorer redirect home homepage start landing skip straight',
  label: 'Automatically Open Explorer',
  description:
    'Opening the homepage while signed in takes you straight to your Explorer. A link to the homepage from inside the app still shows it.',
  ...offByDefault('autoOpenExplorer'),
  event: { category: 'UI', on: 'AutoOpenExplorerOn', off: 'AutoOpenExplorerOff' },
} as const;

export const HOME_BANNER_ROW = {
  // Home's banner (each product's docs/specs/013-workspace/explorer-home.md "Hiding the banner"): its own close writes `false`,
  // and this switch brings it back. The shared Explorer draws it (@liveworkspace/explorer's HomeHero).
  kind: 'toggle',
  key: 'homeBanner',
  keywords: 'home banner hero greeting welcome header top search explorer hide show close',
  label: 'Show Home Banner',
  description:
    "The greeting, status pills and large search at the top of Explorer Home. When it's hidden, Home's search sits in the header, as on every other Explorer page.",
  ...onByDefault('homeBanner'),
  event: { category: 'UI', on: 'HomeBannerOn', off: 'HomeBannerOff' },
} as const;

export const DEFAULT_FOLDERS_ROW = {
  kind: 'defaultFolders',
  key: 'defaultFolders',
  section: 'Default Folders',
} as const;

export const IDENTITY_ROW = {
  kind: 'identity',
  key: 'identity',
  section: 'You',
  label: 'Guest',
  keywords: 'account profile identity name email signed in sign in avatar joined',
  helpArticle: 'guestVsAccount',
} as const;

export const RESET_SETTINGS_ROW = {
  kind: 'resetSettings',
  key: 'resetSettings',
  section: 'Danger Zone',
  label: 'Reset All Settings',
  keywords: 'reset restore default defaults factory clear settings preferences start over',
  description:
    'Puts every setting back to its default, in every liveworkspace app. Your profile, API tokens, connections and sign-ins stay as they are.',
} as const;

export const DELETE_ACCOUNT_ROW = {
  kind: 'deleteAccount',
  key: 'deleteAccount',
  section: 'Danger Zone',
  label: 'Delete Account',
  keywords: 'delete account remove wipe erase close cancel data gdpr',
} as const;

export const NOTIFICATIONS_ENABLED_ROW = {
  kind: 'toggle',
  key: 'notificationsEnabled',
  keywords: 'toast popup confirmation message alert',
  section: 'In the Editor',
  label: 'In-Editor Notifications',
  ...onByDefault('notificationsEnabled'),
  event: { category: 'UI', on: 'NotificationsOn', off: 'NotificationsOff' },
} as const;

// A guest gets the stand-in row instead of six switches that could
// never apply: the same shape the API tokens row uses, so "you need
// an account for this" looks the same wherever it appears.
export const EMAIL_SIGN_IN_ROW = {
  kind: 'note',
  key: 'emailSignIn',
  keywords: 'email notifications sign in account',
  section: 'Email',
  label: 'Email Notifications',
  note: 'Sign in to choose which emails you get.',
  signIn: true,
  available: (ctx: { emailEnabled: boolean; signedIn: boolean }) =>
    ctx.emailEnabled && !ctx.signedIn,
} as const;

export const NOTIFY_INVITE_RESPONSE_ROW = {
  ...emailSwitch('notifyInviteResponse', {
    event: { category: 'UI', on: 'NotifyInviteResponseOn', off: 'NotifyInviteResponseOff' },
    keywords: 'email invite team accepted declined',
    label: 'Someone Responds to a Team Invite',
    description: 'Someone you invited accepts or declines, for teams you are an admin of.',
  } as const),
} as const;

export const NOTIFY_TIPS_ROW = {
  ...emailSwitch('notifyTips', {
    event: { category: 'UI', on: 'NotifyTipsOn', off: 'NotifyTipsOff' },
    keywords: 'email tips onboarding nudge newsletter',
    label: 'Tips and Check-Ins',
    description: 'Occasional getting-started tips, and a nudge if you have been away a while.',
  } as const),
} as const;

export const NOTIFY_MILESTONES_ROW = {
  ...emailSwitch('notifyMilestones', {
    event: { category: 'UI', on: 'NotifyMilestonesOn', off: 'NotifyMilestonesOff' },
    keywords: 'email milestone achievement celebrate',
    label: 'Milestones',
  } as const),
} as const;

export const API_TOKENS_ROW = {
  kind: 'tokens',
  key: 'apiTokens',
  label: 'API Tokens',
  helpArticle: 'apiTokens',
} as const;

export const DATA_EXPORT_SIGN_IN_ROW = {
  kind: 'note',
  key: 'dataExportSignIn',
  keywords: DATA_EXPORT_CATEGORY.keywords,
  label: DATA_EXPORT_CATEGORY.label,
  description: DATA_EXPORT_CATEGORY.description,
  note: DATA_EXPORT_CATEGORY.signInNote,
  signIn: true,
  available: (ctx: { signedIn: boolean }) => !ctx.signedIn,
} as const;

export const TELEMETRY_ENABLED_ROW = {
  kind: 'toggle',
  key: 'telemetryEnabled',
  keywords: 'analytics tracking usage data privacy anonymous',
  label: 'Send Anonymous Usage Events',
  link: { href: `${PLATFORM_SITE.url}/telemetry`, label: 'See Every Event' },
  helpArticle: 'whatWeCollect',
  ...onByDefault('telemetryEnabled'),
  event: { category: 'UI', on: 'TelemetryOn', off: 'TelemetryOff' },
} as const;
