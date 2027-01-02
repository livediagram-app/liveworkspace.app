import type {
  SettingsCategoryOf,
  SettingsRowContextOf,
  SettingsSpecs,
} from '@liveworkspace/workbench/components/dialogs/settings/settings-specs';
import {
  emailSwitch,
  tourSwitch,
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
import { COLLABORATE_PANEL_ENABLED_ROW } from '@liveworkspace/workbench/components/dialogs/settings/rows/collaborate-row';
import { DATA_EXPORT_CATEGORY, COOKIE_CHOICE_ROW_TEXT } from '@liveworkspace/settings/account';
import type { HelpArticleKey } from '@/lib/help-articles';
import type { SettingsCategoryId, SettingsIconId } from './settings-icons';
import type { TelemetryCategory } from '@liveplanner/api-schema';
import { type UserPreferences } from '@/lib/user-preferences';
import { PLAN_TOUR_TRACKS, planTrackSeen, type PlanTourTrack } from '@/lib/plan-tour';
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

// A tour of several tracks (lib/tour-tracks.ts): on while any track is still owed. Off answers every track; on
// forgets those answered. Its telemetry tokens are its seen flag's, as above.
// One track of a tour of several (lib/tour-tracks.ts), as its own row nested under the tour's switch over every track
// (Plan Tours): the Plan tour's Boards and Sheets
// (docs/specs/007-editor/user-preferences.md "Getting Started"). On while the track is owed; off answers it, on forgets its
// answer. Each track is named for itself ("Slides Tour"), never the mode. The tour's single seen flag is cleared, so
// only the answered list speaks for the tracks.
function tourTrackSwitch(
  key: 'planTourSeen',
  tracksKey: 'planTourTracks',
  tracks: readonly PlanTourTrack[],
  seen: (p: UserPreferences, track: PlanTourTrack) => boolean,
  track: PlanTourTrack,
  row: Pick<SettingsToggleRowSpec, 'label' | 'description' | 'helpArticle' | 'keywords' | 'event'>,
): SettingsToggleRowSpec {
  return {
    kind: 'toggle',
    key: `${key}-${track}`,
    section: 'Offer Again',
    parent: key,
    ...row,
    read: (p) => !seen(p, track),
    write: (p, v) => {
      const answered = tracks.filter((t) => seen(p, t) && (v ? t !== track : true));
      return {
        ...p,
        [key]: false,
        [tracksKey]: v ? answered : [...new Set([...answered, track])],
      };
    },
  };
}

function tourTracksSwitch(
  key: 'planTourSeen',
  tracksKey: 'planTourTracks',
  tracks: readonly PlanTourTrack[],
  owed: (p: UserPreferences) => boolean,
  row: Pick<SettingsToggleRowSpec, 'label' | 'description' | 'helpArticle' | 'keywords' | 'event'>,
  section = 'Offer Again',
): SettingsToggleRowSpec {
  return {
    ...tourSwitch(key, row, section),
    read: owed,
    write: (p, v) => {
      if (!v) return { ...p, [key]: true, [tracksKey]: [...tracks] };
      const { [tracksKey]: _answered, ...rest } = p;
      return { ...rest, [key]: false };
    },
  };
}

export const SETTINGS_CATEGORIES: SettingsCategorySpec[] = [
  {
    id: 'appearance',
    label: 'Appearance',
    rows: [
      {
        ...APPEARANCE_ROW,
        description:
          'Light or dark editor chrome, or System to follow your device. Saved on this device only.',
      },
      {
        ...DOCK_BUTTON_NAMES_ROW,
        keywords:
          'button labels names text captions bottom bar corner buttons zoom layers style tidy up icons only',
        description:
          'Names the buttons along the bottom (Search, Settings, the theme, Layers, Style) beside their icons.',
      },
      {
        ...UI_SCALE_ROW,
        description:
          'Sizes the panels, the toolbar and the corner buttons. The canvas, dialogs and menus stay as they are.',
      },
      uiScalePartRow('panels', {
        label: 'Panel Scale',
        keywords: 'panels explorer palette layers popover size bigger smaller zoom panel scale',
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
        keywords: 'undo redo zoom controls layers theme corner buttons size bigger smaller scale',
        description: 'Undo and Redo, Layers, Style and zoom.',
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
    // Each panel's settings were a sub-category of their own (Panels › Layers) until they became its sections: their
    // old ids still land here.
    aliases: ['collaborate'],
    rows: [
      {
        ...PANEL_OPACITY_ROW,
        description:
          'Lets the canvas show through panels and the toolbar. A panel turns solid while you use it.',
      },
      COLLABORATE_PANEL_ENABLED_ROW,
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
    // The guided tours (docs/specs/007-editor/user-preferences.md "Getting Started"), one switch each, a tour of several
    // tracks one per track ("Boards Tour", "Slides Tour"). A tour starts from the footer's Start Tour button
    // (docs/specs/007-editor/editor-tour.md "Where it appears"), and its switch turns itself off once taken.
    id: 'tours',
    label: 'Getting Started',
    // Was named Tours: its old place in the panel still lands here.
    aliases: ['/tours'],
    sectionNotes: {
      'Offer Again': {
        note: 'Start a tour from the Learn button in the bottom bar, left of Tools: it offers the tour for what you are working on. A switch is on until you have taken its tour; switch one back on and close Settings to take it again now.',
      },
    },
    rows: [
      // The Plan tour: one switch over both tracks, then each track's own row beneath it (docs/specs/026-plan/plan-tour.md).
      tourTracksSwitch(
        'planTourSeen',
        'planTourTracks',
        PLAN_TOUR_TRACKS,
        (p) => PLAN_TOUR_TRACKS.some((t) => !planTrackSeen(p, t)),
        {
          label: 'Plan Tours',
          event: { category: 'UI', on: 'PlanTourSeenOff', off: 'PlanTourSeenOn' },
          keywords:
            'tour walkthrough onboarding tutorial plan board kanban sheet spreadsheet all replay',
          description:
            'Every Plan tour at once: boards, card types, board setup, sheets and dashboards.',
          helpArticle: 'planTour',
        },
      ),
      tourTrackSwitch('planTourSeen', 'planTourTracks', PLAN_TOUR_TRACKS, planTrackSeen, 'boards', {
        label: 'Boards Tour',
        event: { category: 'UI', on: 'BoardsTourSeenOff', off: 'BoardsTourSeenOn' },
        keywords: 'tour walkthrough onboarding tutorial plan board kanban cards columns replay',
        description: 'Using a Board: add, move, open, date and ship practice cards.',
        helpArticle: 'planTour',
      }),
      tourTrackSwitch(
        'planTourSeen',
        'planTourTracks',
        PLAN_TOUR_TRACKS,
        planTrackSeen,
        'card-types',
        {
          label: 'Card Types Tour',
          event: { category: 'UI', on: 'CardTypesTourSeenOff', off: 'CardTypesTourSeenOn' },
          keywords: 'tour walkthrough onboarding tutorial plan board card types fields replay',
          description: 'On a board in Plan: make a card type, give it a field and use it.',
          helpArticle: 'planTour',
        },
      ),
      tourTrackSwitch(
        'planTourSeen',
        'planTourTracks',
        PLAN_TOUR_TRACKS,
        planTrackSeen,
        'board-setup',
        {
          label: 'Board Setup Tour',
          event: { category: 'UI', on: 'BoardSetupTourSeenOff', off: 'BoardSetupTourSeenOn' },
          keywords:
            'tour walkthrough onboarding tutorial plan board columns wip widgets settings replay',
          description: 'On a board in Plan: rename a column, set a WIP limit and add a widget.',
          helpArticle: 'planTour',
        },
      ),
      tourTrackSwitch('planTourSeen', 'planTourTracks', PLAN_TOUR_TRACKS, planTrackSeen, 'sheets', {
        label: 'Sheets Tour',
        event: { category: 'UI', on: 'SheetsTourSeenOff', off: 'SheetsTourSeenOn' },
        keywords:
          'tour walkthrough onboarding tutorial plan sheet spreadsheet cells formulas replay',
        description: 'On a sheet in Plan: cells, formulas, the toolbar and its settings.',
        helpArticle: 'planTour',
      }),
      tourTrackSwitch(
        'planTourSeen',
        'planTourTracks',
        PLAN_TOUR_TRACKS,
        planTrackSeen,
        'dashboards',
        {
          label: 'Dashboards Tour',
          event: { category: 'UI', on: 'DashboardsTourSeenOff', off: 'DashboardsTourSeenOn' },
          keywords: 'tour walkthrough onboarding tutorial plan dashboard slots rows replay',
          description: 'On a dashboard in Plan: rows of slots, filling them, and its settings.',
          helpArticle: 'planDashboards',
        },
      ),
      tourSwitch(
        'formTourSeen',
        {
          label: 'Forms Tour',
          event: { category: 'UI', on: 'FormTourSeenOff', off: 'FormTourSeenOn' },
          keywords: 'tour walkthrough onboarding tutorial form survey questions responses replay',
          description: 'On a Form tab.',
          helpArticle: 'planForms',
        },
        'Offer Again',
      ),
      SUGGEST_NEXT_APP_ROW,
    ],
  },
  {
    id: 'projects',
    label: 'Explorer',
    // Was its own category (Settings › Plans) beside the Explorer's: its old place in the panel still lands here.
    aliases: ['/plans'],
    rows: [
      AUTO_OPEN_EXPLORER_ROW,
      HOME_BANNER_ROW,
      {
        ...DEFAULT_FOLDERS_ROW,
        label: 'Where New Plans Go',
        keywords:
          'default folder where new projects go save location place file automatically always save placement plans kanban retrospective template',
        description:
          'New plans you make without choosing a place are saved in these folders. Kanban and Retrospective plans can have their own.',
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
          'Your name and email come from your account. Signed out, your plans belong to this browser.',
      },
      RESET_SETTINGS_ROW,
      {
        ...DELETE_ACCOUNT_ROW,
        description:
          'Removes your liveplanner plans, folders and settings, then signs you out. There is no undo.',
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
          'A brief note when something happens off screen, like moving a plan to a folder. Errors and warnings always show.',
      },
      // A guest gets the stand-in row instead of email switches that could
      // never apply: the same shape the API tokens row uses, so "you need
      // an account for this" looks the same wherever it appears.
      {
        ...EMAIL_SIGN_IN_ROW,
        description:
          'We can email you when someone joins one of your plans, comments on it, fills in one of your forms, and for a few other moments. Which ones is an account setting.',
      },
      {
        ...NOTIFY_COMMENTS_ROW,
        label: 'Someone Comments on My Plan',
        description: 'Someone leaves a comment on a plan you own.',
      },
      NOTIFY_MENTIONS_ROW,
      NOTIFY_ACTION_ASSIGNED_ROW,
      NOTIFY_INVITE_RESPONSE_ROW,
      emailSwitch('notifyProjectJoin', {
        event: { category: 'UI', on: 'NotifyProjectJoinOn', off: 'NotifyProjectJoinOff' },
        keywords: 'email join collaborator opened',
        label: 'Someone Joins My Plan',
        description: 'A new person opens one of your shared plans.',
      }),
      emailSwitch('notifyFormResponses', {
        event: { category: 'UI', on: 'NotifyFormResponsesOn', off: 'NotifyFormResponsesOff' },
        keywords: 'email form response survey submission answer',
        label: 'Someone Fills In My Form',
        description:
          'Someone responds to a form in a plan you own (at most one email every 15 minutes per form).',
      }),
      NOTIFY_TIPS_ROW,
      {
        ...NOTIFY_MILESTONES_ROW,
        description: 'A note when you hit one, like sharing your first plan.',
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
          'Let your scripts, and AI tools connected over MCP, use liveplanner as you. Treat each like a password: it lasts six months, and you can revoke it any time.',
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
          'Small events like “a tab was added” that show us which features help. Never your content or who you are, and no third-party trackers. Every event we collect is listed in public, with how often each is sent.',
      },
      // Cookie Choice: the notice's Accept and Decline in place (Work Tracker 1946).
      { kind: 'cookieChoice', ...COOKIE_CHOICE_ROW_TEXT },
    ],
  },
];

// What a workbench's Settings leave out (docs/specs/013-workspace/blueprints/workbench-embeds.md, Surface table): the
// account and everything beyond the one item.
const WORKBENCH_HIDDEN_CATEGORIES = new Set(['projects', 'account', 'tokens']);

// The categories actually offered right now (offeredSettings).
export function visibleCategories(ctx: SettingsRowContext): SettingsCategorySpec[] {
  const offered = offeredSettings(SETTINGS_CATEGORIES, ctx);
  return ctx.workbench ? workbenchSettings(offered, WORKBENCH_HIDDEN_CATEGORIES) : offered;
}

/** A category's name as a path from the top level ("Account › Notifications"). */
export const settingsCategoryPath = (category: SettingsCategorySpec): string =>
  settingsPath(SETTINGS_CATEGORIES, category);
