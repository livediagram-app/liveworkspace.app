import {
  emailSwitch,
  tourSwitch,
  offeredSettings,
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
import { HIGHLIGHT_PEER_CHANGES_ROW } from '@liveworkspace/workbench/components/dialogs/settings/rows/highlight-row';
import { MIDDLE_MOUSE_PAN_ROW } from '@liveworkspace/workbench/components/dialogs/settings/rows/mouse-row';
import {
  ALIGNMENT_GUIDES_ROW,
  UNUSED_IMAGE_CHOICE_ROW,
} from '@liveworkspace/workbench/components/dialogs/settings/rows/canvas-rows';
import { DATA_EXPORT_CATEGORY, COOKIE_CHOICE_ROW_TEXT } from '@liveworkspace/settings/account';
import {
  elementTourSeen,
  markElementTourSeen,
  offerElementTourAgain,
  type ElementTourKind,
} from '@/lib/element-tours';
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

import type {
  SettingsRowContext,
  SettingsToggleRowSpec,
  SettingsSliderRowSpec,
  SettingsCategorySpec,
} from './settings-row-specs';
export type {
  SettingsAppearanceRowSpec,
  SettingsTokensRowSpec,
  SettingsShortcutsRowSpec,
  SettingsHideCursorsRowSpec,
  SettingsIdentityRowSpec,
  SettingsDeleteAccountRowSpec,
  SettingsResetSettingsRowSpec,
  SettingsDefaultFoldersRowSpec,
  SettingsDesktopNotificationsRowSpec,
  SettingsRowSpec,
  SettingsCategorySpec,
} from './settings-row-specs';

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

// One element tour's switch (docs/specs/007-editor/element-tours.md "Settings"): on while its kind is still offered;
// on forgets its answer, off answers it. A stored `elementToursSeen` (the switch over them all, gone while the Portal
// is the only toured kind) still reads as every kind taken.
function elementTourSwitch(
  kind: ElementTourKind,
  row: Pick<SettingsToggleRowSpec, 'label' | 'description' | 'helpArticle' | 'keywords' | 'event'>,
): SettingsToggleRowSpec {
  return {
    kind: 'toggle',
    key: `elementTour-${kind}`,
    section: ELEMENT_TOURS_SECTION,
    ...row,
    read: (p) => !elementTourSeen(p, kind),
    write: (p, v) => (v ? offerElementTourAgain(p, kind) : markElementTourSeen(p, kind)),
  };
}

// Element tours are called Show Me wherever a person sees them (docs/specs/007-editor/element-tours.md "Naming").
const ELEMENT_TOURS_SECTION = 'Show Me';

export const SETTINGS_CATEGORIES: SettingsCategorySpec[] = [
  {
    id: 'editor',
    label: 'Editor',
    rows: [
      ALIGNMENT_GUIDES_ROW,
      UNUSED_IMAGE_CHOICE_ROW,
      {
        ...MIDDLE_MOUSE_PAN_ROW,
        description:
          'Hold the middle button and drag to pan, whatever tool is active. Off leaves the button to your browser.',
      },
    ],
  },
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
          'button labels names text captions bottom bar corner buttons zoom style icons only',
        description:
          'Names the buttons along the bottom (Search, Settings, the theme, Style) beside their icons.',
      },
      {
        ...UI_SCALE_ROW,
        description:
          'Sizes the panels, the toolbar and the corner buttons. The canvas, dialogs and menus stay as they are.',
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
        description: 'Undo and Redo, Style and zoom.',
        changed: 'UiScaleCornerButtons',
      }),
      {
        // Always Daylight (docs/specs/008-canvas/sky-and-weather.md "Time of day"). Missing means follow the clock.
        kind: 'toggle',
        key: 'alwaysDaylight',
        keywords:
          'daylight day night time of day clock evening dark sun light always bright spaces lighting',
        section: 'Spaces',
        label: 'Always Daylight',
        description:
          'Keeps Spaces in bright daylight instead of following your clock through morning, evening and night.',
        read: (p) => p.alwaysDaylight === true,
        write: (p, v) => ({ ...p, alwaysDaylight: v }),
        event: { category: 'UI', on: 'AlwaysDaylightOn', off: 'AlwaysDaylightOff' },
      },
      {
        // Wildlife (docs/specs/008-canvas/wildlife.md "Turning it off"). Missing means shown.
        kind: 'toggle',
        key: 'wildlife',
        section: 'Spaces',
        label: 'Wildlife',
        keywords:
          'wildlife birds pigeons butterflies ducks animals creatures nature garden outdoors flying distracting motion',
        description:
          'Birds, pigeons, butterflies and ducks out of doors in every Space. A Fish Tank keeps its fish either way.',
        read: (p) => p.wildlife !== false,
        write: (p, v) => ({ ...p, wildlife: v }),
        event: { category: 'UI', on: 'WildlifeOn', off: 'WildlifeOff' },
      },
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
    // old ids still land here, the Map's too though it left livehuddle (docs/specs/002-project-scope/not-in-livehuddle.md
    // "The Map").
    aliases: ['map', 'collaborate'],
    rows: [
      {
        ...PANEL_OPACITY_ROW,
        description:
          'Lets the canvas show through panels and the toolbar. A panel turns solid while you use it.',
      },
      HIDE_CURSORS_ROW,
      HIGHLIGHT_PEER_CHANGES_ROW,
      {
        section: 'Collaborate',
        // Your hearing ring (docs/specs/012-collaboration/proximity-audio.md "Your hearing ring"). Missing means shown.
        kind: 'toggle',
        key: 'hearingRing',
        label: 'Audio Proximity Ring',
        keywords:
          'audio proximity ring hearing range call voice microphone talking who can hear me circle zone show hide',
        description:
          'While you talk, a ring round your character shows where people can hear you. Off, nothing else about your microphone or the call changes.',
        read: (p) => p.hearingRing !== false,
        write: (p, v) => ({ ...p, hearingRing: v }),
        event: { category: 'UI', on: 'HearingRingOn', off: 'HearingRingOff' },
      },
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
    collapsedSections: [ELEMENT_TOURS_SECTION],
    sectionNotes: {
      [ELEMENT_TOURS_SECTION]: {
        note: 'Select a complex element and press Learn in the bottom bar to see how it works. A switch is on until you have taken its tour.',
      },
      'Offer Again': {
        note: 'Start a tour from the Learn button in the bottom bar, left of Tools: it offers the tour for what you are working on. A switch is on until you have taken its tour; switch one back on and close Settings to take it again now.',
      },
    },
    rows: [
      tourSwitch(
        'avatarTourSeen',
        {
          label: "Receptionist's Welcome",
          event: { category: 'UI', on: 'AvatarTourSeenOff', off: 'AvatarTourSeenOn' },
          keywords:
            'receptionist receptionist welcome tour walkthrough onboarding tutorial avatar character walk pad topics ask replay',
          description: 'The Receptionist greets you on the Avatar Pad with what to try first.',
          helpArticle: 'avatarTour',
        },
        'Offer Again',
      ),
      // Element tours (docs/specs/007-editor/element-tours.md "Settings"): their own closed section, one switch per
      // toured kind. No switch over them all while the Portal is the only one.
      elementTourSwitch('portal', {
        label: 'Portal',
        event: { category: 'UI', on: 'PortalTourSeenOff', off: 'PortalTourSeenOn' },
        keywords:
          'portal link travel teleport avatar shortcut tour walkthrough tutorial element show me how to use learn replay',
        description: 'With a portal selected.',
        helpArticle: 'portals',
      }),
      SUGGEST_NEXT_APP_ROW,
    ],
  },
  {
    id: 'documents',
    label: 'Explorer',
    // Was its own category (Settings › Spaces) beside the Explorer's: its old place in the panel still lands here.
    aliases: ['/spaces'],
    sectionNotes: {
      'Default Folders': {
        note: 'Where each kind of new space is saved when you create it without choosing a place.',
        helpArticle: 'defaultFolders',
      },
    },
    rows: [
      AUTO_OPEN_EXPLORER_ROW,
      HOME_BANNER_ROW,
      {
        ...DEFAULT_FOLDERS_ROW,
        label: 'Where New Spaces Go',
        keywords:
          'default folder where new spaces canvases documents go save location place file automatically always save placement',
        description: 'New spaces you make without choosing a place are saved in this folder.',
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
          'Your name and email come from your account. Signed out, your spaces belong to this browser.',
      },
      RESET_SETTINGS_ROW,
      {
        ...DELETE_ACCOUNT_ROW,
        description:
          'Removes your livehuddle spaces, folders and settings, then signs you out. There is no undo.',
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
          'A brief note when something happens off screen, like moving a space to a folder. Errors and warnings always show.',
      },
      {
        kind: 'toggle',
        // Join and leave sounds (docs/specs/012-collaboration/join-and-leave-sounds.md "Settings"). Missing means on.
        key: 'joinLeaveSounds',
        keywords:
          'sound chime audio join leave arrive enter knock bell ding quiet mute background tab presence people',
        section: 'In the Editor',
        label: 'Join and Leave Sounds',
        description:
          'A soft chime when someone arrives in the Space you have open, and a softer one when they leave, even while this tab is in the background.',
        helpArticle: 'livePresence',
        read: (p) => p.joinLeaveSounds !== false,
        write: (p, v) => ({ ...p, joinLeaveSounds: v }),
        event: { category: 'UI', on: 'JoinLeaveSoundsOn', off: 'JoinLeaveSoundsOff' },
      },
      {
        // Desktop Notifications (docs/specs/012-collaboration/nudge.md "Desktop Notifications"): the preference AND the
        // browser's permission, so it is drawn against both (settings-model.tsx).
        kind: 'desktopNotifications',
        key: 'desktopNotifications',
        keywords:
          'desktop notifications system os alert nudge background tab permission browser popup banner',
        section: 'In the Editor',
        label: 'Desktop Notifications',
        description:
          'When someone nudges you while this tab is in the background, your computer shows a notification. Your browser asks first.',
        helpArticle: 'livePresence',
      },
      // A guest gets the stand-in row instead of switches that could
      // never apply: the same shape the API tokens row uses, so "you need
      // an account for this" looks the same wherever it appears.
      {
        ...EMAIL_SIGN_IN_ROW,
        description:
          'We can email you when someone joins one of your spaces, answers a team invite, and for a few other moments. Which ones is an account setting.',
      },
      NOTIFY_INVITE_RESPONSE_ROW,
      emailSwitch('notifyDocumentJoin', {
        event: { category: 'UI', on: 'NotifyDocumentJoinOn', off: 'NotifyDocumentJoinOff' },
        keywords: 'email join collaborator opened document',
        label: 'Someone Joins My Space',
        description: 'A new person opens one of your shared spaces.',
      }),
      NOTIFY_TIPS_ROW,
      {
        ...NOTIFY_MILESTONES_ROW,
        description: 'A note when you hit one, like sharing your first space.',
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
        // Signed in, the Account section draws the tokens in place (the shared panel's API Tokens), and this editor
        // has no workbench pairings to add under it: the row is a guest's way in alone.
        available: (ctx) => !ctx.signedIn,
        keywords: 'api token key integration script developer access create revoke secret',
        description:
          'Let your scripts use livehuddle as you. Treat each like a password: it lasts six months, and you can revoke it any time.',
      },
    ],
  },
  // Your Data (liveworkspace/docs/specs/003-accounts/data-export.md "Settings"): downloading everything an account owns,
  // made in liveworkspace's Settings. Signed in, the Account section's Your Data draws it in place; a guest gets this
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

// The categories actually offered right now (offeredSettings).
export function visibleCategories(ctx: SettingsRowContext): SettingsCategorySpec[] {
  return offeredSettings(SETTINGS_CATEGORIES, ctx);
}

/** A category's name as a path from the top level ("Account › Notifications"). */
export const settingsCategoryPath = (category: SettingsCategorySpec): string =>
  settingsPath(SETTINGS_CATEGORIES, category);
