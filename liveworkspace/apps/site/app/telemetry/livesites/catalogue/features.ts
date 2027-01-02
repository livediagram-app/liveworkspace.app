// Which features carry the work: the palette, look and feel, search, dialogs, chrome, actions, organisation (docs/specs/017-telemetry/telemetry.md).
// Part of the metric catalogue: import from ../metric-catalogue.

import { isHelpArticleType, isSettingsCategory } from '../../_shared/opened-types';
import { isNonThemePick } from '../palette-types';
import type { Metric, MetricStack } from '../../_shared/metric-series';
import { chart } from '../../_shared/catalogue-helpers';

export const FOLDERS_RENAMED = chart(
  'Folder',
  'Renamed',
  'Folders Renamed',
  'A folder renamed, in your Explorer or a team library.',
);

export const ACTIONS_EDITED = chart(
  'Action',
  'Changed',
  'Actions Edited',
  'An assigned action edited or reassigned.',
);

export const ACTIONS_OPENED = chart(
  'Action',
  'Opened',
  'Actions Opened',
  'An element’s actions opened.',
);

export const ACTIONS_DELETED = chart(
  'Action',
  'Deleted',
  'Actions Deleted',
  'An assigned action removed.',
  { rising: 'neutral' },
);

// The long tail, found by metric-emitters.test's every-event check.
export const ACTIONS_MOVED_TO_TEAM = chart(
  'Action',
  'Moved',
  'Actions Moved to a Team',
  'An action’s site moved into a team so the assignee can reach it.',
);

export const ACTIONS_REOPENED = chart(
  'Action',
  'Unresolved',
  'Actions Reopened',
  'A completed action marked not done again.',
  { rising: 'neutral' },
);

// ---- Editing tab -------------------------------------------------------------
// Tools that organise the work rather than make it.

export const ACTIONS_ASSIGNED: Metric = {
  category: 'Action',
  action: 'Created',
  allTypes: true,
  title: 'Actions Assigned',
  blurb: 'Work on an element assigned to a teammate, with or without the email notification.',
};

export const ACTIONS_EMAILED: Metric = {
  category: 'Action',
  action: 'Created',
  type: 'EmailOn',
  title: 'Actions Emailed',
  blurb:
    'Actions assigned with the notify-by-email box ticked. Part of Actions Assigned. Counts the box, not a sent email: sends are Action Notifications in the Emails Sent stack on the Dashboard.',
};

export const ACTIONS_COMPLETED: Metric = {
  category: 'Action',
  action: 'Resolved',
  // Won't Do closes an action without it being done: its own card, below.
  typeIn: (type) => type !== 'WontDo',
  title: 'Actions Completed',
  blurb: 'Read against actions assigned: the follow-through rate on the feature.',
};

export const ACTIONS_WONT_DO: Metric = {
  category: 'Action',
  action: 'Resolved',
  type: 'WontDo',
  title: 'Actions Closed as Won’t Do',
  blurb:
    'Actions someone decided against: closed without being done, from the canvas or the Actions board.',
};

export const FOLDERS_CREATED: Metric = {
  category: 'Folder',
  action: 'Created',
  typeIn: (type) => type !== 'Tab',
  title: 'Folders Created',
  blurb: 'Folders of sites, in your own Explorer or a team library.',
};

export const FOLDERS_RE_PARENTED: Metric = {
  category: 'Folder',
  action: 'Moved',
  allTypes: true,
  title: 'Folders Re-parented',
  blurb: 'A folder nested under another, or promoted back to the root.',
};

export const FOLDERS_DELETED = chart(
  'Folder',
  'Deleted',
  'Folders Deleted',
  'A folder removed, in your Explorer or a team library.',
  { rising: 'neutral' },
);

// Default folders (docs/specs/013-workspace/default-folders.md "Telemetry"): by what the default is for, a kind of
// design or one template (Kind, Template).
export const DEFAULT_FOLDERS_SET = chart(
  'Folder',
  'Changed',
  'Default Folders Set',
  'A folder chosen as where new sites of one kind or template land: from a folder menu or Settings.',
  { rising: 'good' },
);

export const DEFAULT_FOLDERS_CLEARED = chart(
  'Folder',
  'Cleared',
  'Default Folders Cleared',
  'A default folder cleared, so new sites of that kind land in their own space again.',
  { rising: 'neutral' },
);

export const ASSIGNED_ACTIONS: MetricStack = {
  stack: true,
  title: 'Assigned Actions',
  blurb: 'Work on an element assigned to a teammate, emailed about, and completed.',
  members: [
    ACTIONS_ASSIGNED,
    ACTIONS_EMAILED,
    ACTIONS_COMPLETED,
    ACTIONS_WONT_DO,
    ACTIONS_EDITED,
    ACTIONS_OPENED,
    ACTIONS_DELETED,
    ACTIONS_REOPENED,
    ACTIONS_MOVED_TO_TEAM,
  ],
  headline: ACTIONS_ASSIGNED,
};

// The Explorer's filters (docs/specs/013-workspace/explorer-filters.md "Telemetry"):
// Explorer·Selected·<Facet>, one per filter that gained a value, by kind (never what was picked).
export const EXPLORER_FILTERS_PICKED = chart(
  'Explorer',
  'Selected',
  'Explorer Filters Used',
  'A filter reached for in the Explorer, by kind: words, Opens in, Kind, Template, Made by AI, Edited, People or Space, from a chip, a suggestion or a typed token.',
  { rising: 'good' },
);

export const ORGANISATION: MetricStack = {
  stack: true,
  title: 'Organisation',
  blurb: "Folders made, renamed, nested and deleted, default folders, and the Explorer's filters.",
  members: [
    FOLDERS_CREATED,
    FOLDERS_RE_PARENTED,
    FOLDERS_DELETED,
    DEFAULT_FOLDERS_SET,
    DEFAULT_FOLDERS_CLEARED,
    FOLDERS_RENAMED,
    EXPLORER_FILTERS_PICKED,
  ],
};

// The editor's search panel.
export const SEARCH_OPENED = chart(
  'Search',
  'Opened',
  'Search Opened',
  'The editor search panel opened.',
);

export const SEARCH_QUERIES = chart(
  'Search',
  'Searched',
  'Searches',
  'A query typed into the panel, once per open.',
);

export const SEARCH_RESULTS_PICKED = chart(
  'Search',
  'Selected',
  'Results Picked',
  'A command, element or help result chosen.',
);

export const EDITOR_SEARCH: MetricStack = {
  stack: true,
  title: 'Editor Search',
  blurb: 'The search panel: opened, searched, and a result picked.',
  members: [SEARCH_OPENED, SEARCH_QUERIES, SEARCH_RESULTS_PICKED],
  headline: SEARCH_OPENED,
};

// The palette: the toolbar's section galleries, and the toolbar itself.
export const PALETTE_SEARCHES = chart(
  'UI',
  'Searched',
  'Palette Searches',
  'Searches inside a section gallery.',
);

export const PALETTE_GROUPS_OPENED = chart(
  'UI',
  'Opened',
  'Palette Groups Opened',
  'A kind picked inside a section gallery, or the Explorer or app menu opened from the toolbar.',
  {
    typeIn: (type) =>
      type === 'SiteGalleryKind' || type === 'ToolbarExplorer' || type === 'PhoneApps',
  },
);

export const TOOLBAR_CATEGORY = chart(
  'UI',
  'Changed',
  'Toolbar Category',
  'The Toolbar layout switched to another category.',
  { types: ['ToolbarCategory'] },
);

export const PALETTE_USE: MetricStack = {
  stack: true,
  title: 'Palette Use',
  blurb:
    'How the palette gets used beyond adding to a site: gallery searches and kinds, and the toolbar.',
  members: [PALETTE_SEARCHES, PALETTE_GROUPS_OPENED, TOOLBAR_CATEGORY],
};

// The site editor's view (livesites docs/specs/004-interface-design/site-editor.md "The canvas", "Pages sidebar"): the
// breakpoint switched to, the device it previews and its turn, and the Pages sidebar folded to its rail or opened again.
export const SITE_EDITOR_VIEW = chart(
  'UI',
  'Changed',
  'Site Editor View',
  'The one frame switched to Desktop, Tablet or Phone, the device it previews picked (a preset or a custom size) and turned to portrait or landscape, and the Pages sidebar collapsed to its rail or expanded.',
  {
    types: [
      'SiteFrameDesktop',
      'SiteFrameTablet',
      'SiteFramePhone',
      'SiteDevice',
      'SiteDeviceCustom',
      'SiteDevicePortrait',
      'SiteDeviceLandscape',
      'SitePagesCollapsed',
      'SitePagesExpanded',
    ],
  },
);

// Editor chrome: layout and navigation.
export const CANVAS_ZOOMS = chart(
  'Canvas',
  'Zoomed',
  'Canvas Zooms',
  'Zoomed in or out, to fit, to a preset, or on a double-tapped spot.',
);

export const ZEN_MODE = chart('UI', 'Toggled', 'Zen Mode', 'Zen mode switched on or off.', {
  types: ['ZenModeOn', 'ZenModeOff'],
  rising: 'neutral',
});

export const LANDSCAPE_BARS = chart(
  'UI',
  'Toggled',
  'Landscape Bars',
  'The header and tabs shown or folded from the handle on a phone held sideways.',
  { types: ['LandscapeBarsOn', 'LandscapeBarsOff'], rising: 'neutral' },
);

export const EXPLORER_VIEW = chart(
  'UI',
  'Toggled',
  'Explorer View',
  'The Explorer switched between cards and details.',
  { typeIn: (type) => (type ?? '').startsWith('ExplorerView'), rising: 'neutral' },
);

export const EDITOR_CHROME: MetricStack = {
  stack: true,
  title: 'Editor Chrome',
  blurb:
    'Getting around and arranging the workspace: zoom, zen mode, the bars on a phone held sideways, the Explorer view, and the breakpoint and Pages sidebar of the site editor.',
  members: [CANVAS_ZOOMS, ZEN_MODE, LANDSCAPE_BARS, EXPLORER_VIEW, SITE_EDITOR_VIEW],
};

// Dialogs and panels opened (UI·Opened), split by what was opened.
const OPENED_HOMES: ((type: string | null) => boolean)[] = [];

const opened = (title: string, blurb: string, typeIn: (type: string | null) => boolean): Metric => {
  OPENED_HOMES.push(typeIn);
  return chart('UI', 'Opened', title, blurb, { typeIn });
};

export const SETTINGS_OPENED = opened(
  'Settings Opened',
  'The Settings dialog opened.',
  (t) => t === 'Settings',
);

// The source line on every AI feature (liveworkspace/docs/specs/003-accounts/ai-keys.md "The source line"): Settings
// opened from it, and a key of the person's own added after, from built-in AI. Never which key.
export const AI_SOURCE_SETTINGS_OPENED = opened(
  'Settings Opened From an AI Feature',
  'Setup Key, Change or Fix Key pressed on an AI feature’s source line, opening Settings › AI over it.',
  (t) => t === 'AiSourceSettings',
);

export const AI_SOURCE_KEYS_ADDED = chart(
  'UI',
  'Added',
  'Keys Added From an AI Feature',
  'A key of their own added in Settings › AI after opening it from an AI feature that ran on built-in AI.',
  { types: ['AiSourceKey'] },
);

// Ask AI in the footer's Tools (liveworkspace/docs/specs/020-ask/ask.md): questions asked of the open site, and an
// answer's sources looked at. Never a question, an answer or which AI.
export const ASK_AI_QUESTIONS = chart(
  'UI',
  'Used',
  'Ask AI Questions',
  'A question asked of the open site in Ask AI, in Tools.',
  { types: ['AskAi'] },
);

export const ASK_AI_SOURCES_OPENED = opened(
  'Ask AI Sources Opened',
  'An answer’s Sources opened in Ask AI, or one of them followed to its place in the site.',
  (t) => t === 'AskAiSources' || t === 'AskAiSource',
);

export const ASK_AI_ANSWERS_COPIED = chart(
  'UI',
  'Used',
  'Ask AI Answers Copied',
  'An Ask AI answer copied with Copy Answer.',
  { types: ['AskAiCopy'] },
);

export const ASK_AI_SWITCHED = chart(
  'UI',
  'Changed',
  'Ask AI Switched',
  'Answer With changed in Ask AI, to built-in AI or to a key.',
  { types: ['AskAiBuiltIn', 'AskAiKey'] },
);

export const SETTINGS_CATEGORIES_VISITED = opened(
  'Settings Categories Visited',
  'A category picked inside the open Settings dialog: Appearance, Editor, Account and the rest.',
  isSettingsCategory,
);

export const SHARE_OPENED = opened(
  'Share Opened',
  'The Share dialog or the collaborators list opened.',
  (t) => t === 'Share' || t === 'Collaborators',
);

export const HELP_FROM_EDITOR = opened(
  'Help from the Editor',
  'A help article opened from inside the editor.',
  isHelpArticleType,
);

export const SHORTCUTS_OPENED = opened(
  'Shortcuts Opened',
  'The keyboard shortcuts list opened.',
  (t) => t === 'Shortcuts',
);

// The new version prompt (docs/specs/016-platform/new-version-prompt.md); charted with its reloads
// on the Visitors tab.
export const NEW_VERSION_OFFERED = opened(
  'New Version Offered',
  'An open editor heard the server serves a newer site format, and offered a reload.',
  (t) => t === 'NewVersionPrompt',
);

export const ACTION_SIGN_IN_NUDGE = opened(
  'Assign Action Nudge',
  'A guest opened Assign Action and was asked to sign in, since actions need an account.',
  (t) => t === 'ActionSignInNudge',
);

OPENED_HOMES.push(PALETTE_GROUPS_OPENED.typeIn!);

// Send to Plan's picker and chips have their own stack (_shared/send-to-plan-metrics.ts).
// Start a Call Here has its own stack too (_shared/item-call-metrics.ts).
OPENED_HOMES.push((t) => t === 'SendToPlan' || t === 'SentCard' || t === 'SendToDiagram');
// Send to Knowledge Base's code is shared too (_shared/send-to-knowledge-metrics.ts).
OPENED_HOMES.push((t) => t === 'SendToKnowledge');
// Send To's too (_shared/send-to-metrics.ts).
OPENED_HOMES.push((t) => t === 'SendTo' || t === 'SendToDocument');
OPENED_HOMES.push((t) => t === 'ItemCall' || t === 'Meetings' || t === 'MeetingSummary');

export const OTHER_OPENED = chart(
  'UI',
  'Opened',
  'Other Panels Opened',
  'Any other dialog or panel opened.',
  { typeIn: (t) => !OPENED_HOMES.some((home) => home(t)) },
);

export const PANELS_OPENED: MetricStack = {
  stack: true,
  title: 'Dialogs & Panels',
  blurb: 'Which dialogs and panels people open, from Settings and Share to help articles.',
  members: [
    SETTINGS_OPENED,
    AI_SOURCE_SETTINGS_OPENED,
    AI_SOURCE_KEYS_ADDED,
    ASK_AI_QUESTIONS,
    ASK_AI_SOURCES_OPENED,
    ASK_AI_ANSWERS_COPIED,
    ASK_AI_SWITCHED,
    SETTINGS_CATEGORIES_VISITED,
    SHARE_OPENED,
    HELP_FROM_EDITOR,
    SHORTCUTS_OPENED,
    OTHER_OPENED,
  ],
  seeAlso: { tab: 'editing', label: 'See Each Dialog on the Editing Tab' },
};

// Look and feel (Look & Feel tab has the rankings).
export const TEMPLATES_USED = chart(
  'Template',
  'Used',
  'Templates Used',
  'A template picked to start a site or seed a tab.',
);

export const THEMES_CHOSEN = chart(
  'Theme',
  'Changed',
  'Themes Chosen',
  'A built-in theme picked, at creation or later.',
  { typeIn: (t) => !isNonThemePick(t) },
);

// Style's Shuffle (livesites/docs/specs/030-site/theme-studio.md): a press rolls fresh looks into the presets grid; a
// look picked from it counts in Themes Chosen.
export const STYLE_SHUFFLES = chart(
  'UI',
  'Used',
  'Style Shuffles',
  'Shuffle pressed in Style, rolling fresh looks into its grid without changing the site.',
  { types: ['SiteStyleShuffle'] },
);

export const LOOK_AND_FEEL: MetricStack = {
  stack: true,
  title: 'Look & Feel',
  blurb:
    'The visual presets people reach for: templates, themes and shuffled looks. Headed by themes picked: a template also applies its theme, so adding templates would count that pick twice.',
  members: [TEMPLATES_USED, THEMES_CHOSEN, STYLE_SHUFFLES],
  headline: THEMES_CHOSEN,
  seeAlso: { tab: 'lookfeel', label: 'See Each Preset on the Look & Feel Tab' },
};
