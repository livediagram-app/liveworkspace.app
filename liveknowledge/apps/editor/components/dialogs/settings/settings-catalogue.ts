import type {
  SettingsCategoryOf,
  SettingsRowContextOf,
  SettingsSpecs,
} from '@liveworkspace/workbench/components/dialogs/settings/settings-specs';
import {
  offByDefault,
  emailSwitch,
  offeredSettings,
  workbenchSettings,
  settingsPath,
  UI_SCALE_SLIDER,
} from '@liveworkspace/workbench/components/dialogs/settings/settings-row-kit';
import {
  APPEARANCE_ROW,
  DOCK_BUTTON_NAMES_ROW,
  UI_SCALE_ROW,
  SHORTCUTS_ENABLED_ROW,
  SHORTCUT_LIST_ROW,
  PANEL_OPACITY_ROW,
  HIDE_CURSORS_ROW,
  REDUCE_MOTION_ROW,
  SUGGEST_NEXT_APP_ROW,
  AUTO_OPEN_EXPLORER_ROW,
  HOME_BANNER_ROW,
  DEFAULT_FOLDERS_ROW,
  IDENTITY_ROW,
  RESET_SETTINGS_ROW,
  DELETE_ACCOUNT_ROW,
  NOTIFICATIONS_ENABLED_ROW,
  EMAIL_SIGN_IN_ROW,
  NOTIFY_INVITE_RESPONSE_ROW,
  NOTIFY_TIPS_ROW,
  NOTIFY_MILESTONES_ROW,
  API_TOKENS_ROW,
  DATA_EXPORT_SIGN_IN_ROW,
  TELEMETRY_ENABLED_ROW,
} from '@liveworkspace/workbench/components/dialogs/settings/rows/every-app-rows';
import {
  NOTIFY_COMMENTS_ROW,
  NOTIFY_MENTIONS_ROW,
  NOTIFY_ACTION_ASSIGNED_ROW,
} from '@liveworkspace/workbench/components/dialogs/settings/rows/mention-rows';
import { HIGHLIGHT_PEER_CHANGES_ROW } from '@liveworkspace/workbench/components/dialogs/settings/rows/highlight-row';
import { DATA_EXPORT_CATEGORY, COOKIE_CHOICE_ROW_TEXT } from '@liveworkspace/settings/account';
import type { HelpArticleKey } from '@/lib/help-articles';
import type {
  SettingsCategoryId,
  SettingsIconId,
} from '@liveworkspace/workbench/components/dialogs/settings/settings-icons';
import type { TelemetryCategory } from '@liveknowledge/api-schema';
import type { UserPreferences } from '@/lib/user-preferences';
import {
  KNOWLEDGE_TOURS,
  KNOWLEDGE_TOUR_COPY,
  knowledgeTourTaken,
  markKnowledgeTourTaken,
  offerKnowledgeTourAgain,
  type KnowledgeTourId,
} from '@/lib/knowledge-tours';
import {
  resolveUiScalePart,
  uiScaleMax,
  uiScalePartPatch,
  withUiScalePatch,
  type UiScalePart,
} from '@liveworkspace/workbench/lib/ui-scale';
import { setUiScalePreview } from '@liveworkspace/workbench/lib/ui-scale-preview';

// This editor's Settings catalogue (docs/specs/007-editor/user-preferences.md): its categories, and per category the
// rows. What a row and a category are, and the rows every editor has, are shared
// (@liveworkspace/workbench/components/dialogs/settings: settings-specs, settings-row-kit and rows/); what is written
// here is this editor's own, or a shared row in this editor's words.
//
// EVERY preference has a row here, and for most this is now the ONLY control. One setting, one place.
//
// This is a flat catalogue, so it stays one file however long it gets.

export type SettingsRowContext = SettingsRowContextOf<UserPreferences> & {
  // The editor in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md, Surface table).
  workbench?: boolean;
};

type Specs = SettingsSpecs<UserPreferences, HelpArticleKey, TelemetryCategory, SettingsRowContext>;
export type SettingsToggleRowSpec = Specs['toggle'];
export type SettingsToggleGroupRowSpec = Specs['toggleGroup'];
export type SettingsChoiceRowSpec = Specs['choice'];
export type SettingsSliderRowSpec = Specs['slider'];
export type SettingsAppearanceRowSpec = Specs['appearance'];
export type SettingsTokensRowSpec = Specs['tokens'];
export type SettingsNoteRowSpec = Specs['note'];
export type SettingsShortcutsRowSpec = Specs['shortcuts'];
export type SettingsHideCursorsRowSpec = Specs['hideCursors'];
export type SettingsShortcutListRowSpec = Specs['shortcutList'];
export type SettingsIdentityRowSpec = Specs['identity'];
export type SettingsDeleteAccountRowSpec = Specs['deleteAccount'];
export type SettingsResetSettingsRowSpec = Specs['resetSettings'];
export type SettingsDefaultFoldersRowSpec = Specs['defaultFolders'];
export type SettingsCookieChoiceRowSpec = Specs['cookieChoice'];

export type SettingsRowSpec =
  | SettingsToggleRowSpec
  | SettingsToggleGroupRowSpec
  | SettingsChoiceRowSpec
  | SettingsSliderRowSpec
  | SettingsAppearanceRowSpec
  | SettingsTokensRowSpec
  | SettingsNoteRowSpec
  | SettingsShortcutsRowSpec
  | SettingsHideCursorsRowSpec
  | SettingsShortcutListRowSpec
  | SettingsIdentityRowSpec
  | SettingsDeleteAccountRowSpec
  | SettingsResetSettingsRowSpec
  | SettingsDefaultFoldersRowSpec
  | SettingsCookieChoiceRowSpec;

export type SettingsCategorySpec = SettingsCategoryOf<
  SettingsCategoryId,
  SettingsIconId,
  SettingsRowSpec,
  HelpArticleKey
>;

// One part's slider, nested under UI Scale: it reads the part's own value or,
// without one, the master's, and writes only its own.
function uiScalePartRow(
  part: UiScalePart,
  copy: { label: string; keywords: string; description: string; changed: string },
): SettingsSliderRowSpec {
  return {
    ...UI_SCALE_SLIDER,
    max: uiScaleMax(part),
    key: `uiScale-${part}`,
    parent: 'uiScale',
    label: copy.label,
    keywords: copy.keywords,
    description: copy.description,
    read: (p) => resolveUiScalePart(p, part),
    write: (p, v) => withUiScalePatch(p, uiScalePartPatch(part, v)),
    preview: (v) => setUiScalePreview(v === null ? null : uiScalePartPatch(part, v)),
    event: { category: 'UI', changed: copy.changed },
  };
}

// The Learn tours' switches (docs/specs/007-editor/knowledge-tours.md "Settings"): one over them all, on while any
// is untaken (off takes every one, on forgets every record), and one per tour nested under it (off takes it, on
// forgets it). Each is INVERTED against its stored preference: the switch asks "offer me this tour?", the preference
// records "taken". The telemetry tokens track the PREFERENCE, not the switch: switching ON is '<Tour>SeenOff'.
const KNOWLEDGE_TOURS_SECTION = 'Offer Again';

function knowledgeToursSwitch(): SettingsToggleRowSpec {
  return {
    kind: 'toggle',
    key: 'knowledgeToursSeen',
    section: KNOWLEDGE_TOURS_SECTION,
    label: 'Learn Tours',
    description: 'All six tours at once.',
    keywords: 'tour tours walkthrough tutorial get started onboarding learn replay show me',
    event: { category: 'UI', on: 'KnowledgeToursSeenOff', off: 'KnowledgeToursSeenOn' },
    read: (p) => KNOWLEDGE_TOURS.some((id) => !knowledgeTourTaken(p, id)),
    write: (p, v) => {
      if (!v) return { ...p, knowledgeToursSeen: true, knowledgeTours: [...KNOWLEDGE_TOURS] };
      const { knowledgeTours: _taken, ...rest } = p;
      return { ...rest, knowledgeToursSeen: false };
    },
  };
}

function knowledgeTourSwitch(
  id: KnowledgeTourId,
  row: Pick<SettingsToggleRowSpec, 'description' | 'keywords' | 'event'>,
): SettingsToggleRowSpec {
  return {
    kind: 'toggle',
    key: `knowledgeTour-${id}`,
    section: KNOWLEDGE_TOURS_SECTION,
    parent: 'knowledgeToursSeen',
    label: KNOWLEDGE_TOUR_COPY[id].title,
    helpArticle: KNOWLEDGE_TOUR_COPY[id].help,
    ...row,
    read: (p) => !knowledgeTourTaken(p, id),
    write: (p, v) => (v ? offerKnowledgeTourAgain(p, id) : markKnowledgeTourTaken(p, id)),
  };
}

export const SETTINGS_CATEGORIES: SettingsCategorySpec[] = [
  // No Editor category: its rows (Alignment Guides, Auto-Attach Arrows, Element Indicators, Quick-Add on Hover,
  // Middle-Mouse Pan) act on a free canvas's shapes and arrows, and a knowledgebase page is writing
  // (docs/specs/007-editor/user-preferences.md "What liveknowledge offers"). Their preferences keep their defaults.
  // No Presenting category and no Contents row: liveknowledge has no slides and no row of paper pages
  // (docs/specs/002-project-scope/not-in-liveknowledge.md).
  {
    id: 'appearance',
    label: 'Appearance',
    // The retired Editor category's ids (and Pages', folded into it before) land here, the first category, so a
    // remembered category or a `?settings=editor` link still opens a pane.
    aliases: ['editor', 'pages'],
    rows: [
      {
        ...APPEARANCE_ROW,
        description: 'Light or dark, or System to follow your device. Saved on this device only.',
      },
      {
        ...DOCK_BUTTON_NAMES_ROW,
        keywords:
          'button labels names text captions bottom bar corner buttons zoom style tidy up icons only',
        description:
          'Names the buttons along the bottom (Search, Settings, the theme, Style) beside their icons.',
      },
      {
        ...UI_SCALE_ROW,
        description:
          'Sizes the panels, the toolbar and the corner buttons. Pages, dialogs and menus stay as they are.',
      },
      uiScalePartRow('panels', {
        label: 'Panel Scale',
        keywords: 'panels explorer palette popover size bigger smaller zoom panel scale',
        description: 'Every panel, docked or opened from a button.',
        changed: 'UiScalePanels',
      }),
      uiScalePartRow('toolbar', {
        label: 'Toolbar Scale',
        keywords: 'toolbar strip top bar menu button size bigger smaller zoom toolbar scale',
        description: 'The toolbar strip and its menu button.',
        changed: 'UiScaleToolbar',
      }),
      uiScalePartRow('cornerButtons', {
        label: 'Corner Buttons Scale',
        keywords: 'undo redo zoom controls theme corner buttons size bigger smaller scale',
        description: 'Edit, Save and Cancel in the page’s corner.',
        changed: 'UiScaleCornerButtons',
      }),
    ],
  },
  {
    // The shortcuts master switch first, then every binding it gates. This
    // replaced the Keyboard Shortcuts window and its tab-bar button: the
    // list and the switch that turns it off belong on one screen. No key
    // opens it: reach it through Settings.
    id: 'keyboard',
    label: 'Keyboard',
    rows: [SHORTCUTS_ENABLED_ROW, SHORTCUT_LIST_ROW],
  },
  {
    id: 'panels',
    label: 'Panels',
    // Each panel's settings were a sub-category of their own (Panels › Map) until they became its sections: their
    // old ids still land here. `layers` too, though the Layers panel and its section retired on 8 November 2026
    // (docs/specs/006-document/layers.md "Retired: the Layers panel"), so an old link still opens Panels.
    aliases: ['layers', 'quickStyle', 'map', 'collaborate'],
    rows: [
      {
        ...PANEL_OPACITY_ROW,
        description:
          'Lets the page show through panels and the toolbar. A panel turns solid while you use it.',
      },
      HIDE_CURSORS_ROW,
      HIGHLIGHT_PEER_CHANGES_ROW,
    ],
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    rows: [REDUCE_MOTION_ROW],
  },
  {
    // The Learn tours (docs/specs/007-editor/knowledge-tours.md "Settings"): started from the footer's Learn
    // button, each switch on until its tour is taken. Nothing else lives here: the element tours and the Pages tour are
    // retired (element-tours.md, pages-tour.md).
    id: 'tours',
    label: 'Getting Started',
    // Was named Tours: its old place in the panel still lands here.
    aliases: ['/tours'],
    sectionNotes: {
      [KNOWLEDGE_TOURS_SECTION]: {
        note: 'Start a tour from Learn in the bottom bar. A switch is on until you have taken its tour.',
      },
    },
    rows: [
      knowledgeToursSwitch(),
      knowledgeTourSwitch('first-page', {
        description: 'Add a page, write on it, and the blocks you can type.',
        keywords: 'tour first page new page subpage edit write blocks slash',
        event: { category: 'UI', on: 'FirstPageTourSeenOff', off: 'FirstPageTourSeenOn' },
      }),
      knowledgeTourSwitch('organise', {
        description: 'The page tree, page options, search, the breadcrumb and the Trash.',
        keywords: 'tour organise organize page tree nest move rename search breadcrumb trash',
        event: { category: 'UI', on: 'OrganiseTourSeenOff', off: 'OrganiseTourSeenOn' },
      }),
      knowledgeTourSwitch('trust', {
        description: 'Who wrote a page, verifying it, Page Health and approval.',
        keywords: 'tour trust verify verified review due page health owner approval',
        event: { category: 'UI', on: 'TrustTourSeenOff', off: 'TrustTourSeenOn' },
      }),
      knowledgeTourSwitch('ask', {
        description: 'Ask a question, your questions, and Insights.',
        keywords: 'tour ask question answer sources ai knowledge',
        event: { category: 'UI', on: 'AskTourSeenOff', off: 'AskTourSeenOn' },
      }),
      knowledgeTourSwitch('connect', {
        description: 'Connect Claude, ChatGPT or Cursor to this knowledgebase.',
        keywords: 'tour connect ai agent claude chatgpt cursor mcp',
        event: { category: 'UI', on: 'ConnectTourSeenOff', off: 'ConnectTourSeenOn' },
      }),
      knowledgeTourSwitch('share', {
        description: 'Share, who made a page, reactions and comments.',
        keywords: 'tour share invite people reactions comments makers work together',
        event: { category: 'UI', on: 'WorkTogetherTourSeenOff', off: 'WorkTogetherTourSeenOn' },
      }),
      SUGGEST_NEXT_APP_ROW,
    ],
  },
  {
    id: 'documents',
    label: 'Explorer',
    // Was its own category (Settings › Documents) beside the Explorer's: its old place in the panel still lands here.
    aliases: ['/documents'],
    sectionNotes: {
      'Default Folders': {
        note: 'Where a new knowledgebase is saved when you create it without choosing a place.',
        helpArticle: 'defaultFolders',
      },
    },
    rows: [
      AUTO_OPEN_EXPLORER_ROW,
      HOME_BANNER_ROW,
      {
        ...DEFAULT_FOLDERS_ROW,
        label: 'Where New Knowledgebases Go',
        keywords:
          'default folder where new knowledgebases documents go save location place file automatically always save placement template',
        description:
          'New knowledgebases you make without choosing a place are saved in this folder.',
      },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    rows: [
      {
        ...IDENTITY_ROW,
        description:
          'Your name and email come from your account. Signed out, your knowledgebases belong to this browser.',
      },
      RESET_SETTINGS_ROW,
      {
        ...DELETE_ACCOUNT_ROW,
        description:
          'Removes your liveknowledge knowledgebases, folders and settings, then signs you out. There is no undo.',
      },
    ],
  },
  {
    id: 'notifications',
    label: 'Notifications',
    parent: 'account',
    rows: [
      {
        ...NOTIFICATIONS_ENABLED_ROW,
        description:
          'A brief note when something happens off screen, like moving a knowledgebase to a folder. Errors and warnings always show.',
      },
      {
        ...EMAIL_SIGN_IN_ROW,
        description:
          'We can email you when someone joins one of your knowledgebases, comments on it, assigns you an action, and for a few other moments. Which ones is an account setting.',
      },
      {
        ...NOTIFY_COMMENTS_ROW,
        label: 'Someone Comments on My Knowledgebase',
        description: 'Someone leaves a comment on a knowledgebase you own.',
      },
      NOTIFY_MENTIONS_ROW,
      NOTIFY_ACTION_ASSIGNED_ROW,
      NOTIFY_INVITE_RESPONSE_ROW,
      emailSwitch('notifyDocumentJoin', {
        event: { category: 'UI', on: 'NotifyDocumentJoinOn', off: 'NotifyDocumentJoinOff' },
        keywords: 'email join collaborator opened',
        label: 'Someone Joins My Knowledgebase',
        description: 'A new person opens one of your shared knowledgebases.',
      }),
      emailSwitch('notifyKnowledgeReviews', {
        event: {
          category: 'UI',
          on: 'NotifyKnowledgeReviewsOn',
          off: 'NotifyKnowledgeReviewsOff',
        },
        keywords:
          'email review due verify owner remind reminder pages disagree conflict required reading read confirm',
        label: 'Knowledgebase Reviews',
        description:
          "A page you own is due for review or disagrees with another page, an Editor reminds its owners, or you're reminded to read a Required Reading page.",
      }),
      {
        ...emailSwitch('notifyWatchDigest', {
          event: { category: 'UI', on: 'NotifyWatchDigestOn', off: 'NotifyWatchDigestOff' },
          keywords: 'email watch watching follow digest daily changes updates',
          label: 'Daily Digest of Watched Pages',
          description:
            'One email a day listing what changed on the pages you watch. Off until you turn it on.',
        }),
        // Off until turned on (the Daily Digest of Watched Pages, watching.md); the rest are on until turned off.
        ...offByDefault('notifyWatchDigest'),
      },
      NOTIFY_TIPS_ROW,
      {
        ...NOTIFY_MILESTONES_ROW,
        description: 'A note when you hit one, like sharing your first knowledgebase.',
      },
    ],
  },
  {
    id: 'tokens',
    label: 'API Tokens',
    parent: 'account',
    rows: [
      {
        ...API_TOKENS_ROW,
        keywords: 'api token key mcp integration script developer access create revoke secret',
        description:
          'Let your scripts, and AI tools connected over MCP, use liveknowledge as you. Treat each like a password: it lasts six months, and you can revoke it any time.',
      },
    ],
  },
  // Your Data (liveworkspace/docs/specs/003-accounts/data-export.md "Settings"): downloading everything an account owns,
  // made in liveworkspace's Settings. Signed in, the Account section's Your Data links there; a guest gets this
  // stand-in, as for API Tokens.
  {
    id: 'data',
    label: DATA_EXPORT_CATEGORY.label,
    parent: 'account',
    rows: [DATA_EXPORT_SIGN_IN_ROW],
  },
  {
    id: 'privacy',
    label: 'Privacy',
    rows: [
      {
        ...TELEMETRY_ENABLED_ROW,
        description:
          'Small events like “a page was added” that show us which features help. Never your content or who you are, and no third-party trackers. Every event we collect is listed in public, with how often each is sent.',
      },
      // Cookie Choice: the notice's Accept and Decline in place (Work Tracker 1946).
      { kind: 'cookieChoice', ...COOKIE_CHOICE_ROW_TEXT },
    ],
  },
];

// What a workbench's Settings leave out (docs/specs/013-workspace/blueprints/workbench-embeds.md, Surface table): the
// account and everything beyond the one item.
const WORKBENCH_HIDDEN_CATEGORIES = new Set(['documents', 'account', 'tokens']);

// The categories actually offered right now (offeredSettings).
export function visibleCategories(ctx: SettingsRowContext): SettingsCategorySpec[] {
  const offered = offeredSettings(SETTINGS_CATEGORIES, ctx);
  return ctx.workbench ? workbenchSettings(offered, WORKBENCH_HIDDEN_CATEGORIES) : offered;
}

/** A category's name as a path from the top level ("Account › Notifications"). */
export const settingsCategoryPath = (category: SettingsCategorySpec): string =>
  settingsPath(SETTINGS_CATEGORIES, category);
