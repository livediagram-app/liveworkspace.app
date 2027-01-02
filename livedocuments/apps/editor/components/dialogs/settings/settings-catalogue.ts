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
import { MIDDLE_MOUSE_PAN_ROW } from '@liveworkspace/workbench/components/dialogs/settings/rows/mouse-row';
import {
  ALIGNMENT_GUIDES_ROW,
  UNUSED_IMAGE_CHOICE_ROW,
} from '@liveworkspace/workbench/components/dialogs/settings/rows/canvas-rows';
import {
  AUTO_REBIND_ARROWS_ROW,
  ELEMENT_INDICATOR_STYLE_ROW,
  QUICK_ADD_ON_HOVER_ROW,
  QUICK_STYLE_PANEL_ENABLED_ROW,
  SHOW_MINIMAP_ROW,
  MAP_DIM_OUTSIDE_ROW,
  MAP_SIZE_ROW,
  SANKEY_TOUR,
  LAYER_STACK_TOUR,
  PYRAMID_TOUR,
  FUNNEL_TOUR,
  CYCLE_TOUR,
  HUB_TOUR,
  ONION_TOUR,
  CHEVRONS_TOUR,
  TIMELINE_TOUR,
  CHART_TOUR,
  STACK_TOUR,
} from '@liveworkspace/workbench/components/dialogs/settings/rows/drawing-rows';
import { DATA_EXPORT_CATEGORY, COOKIE_CHOICE_ROW_TEXT } from '@liveworkspace/settings/account';
import type { HelpArticleKey } from '@/lib/help-articles';
import {
  AUTO_ADVANCE_CHOICES,
  readPresentationConfig,
  SLIDE_SPEEDS,
  SLIDE_TRANSITIONS,
  SLIDE_ZOOMS,
  withPresentationConfig,
  type PresentationConfig,
} from '@/lib/presentation-config';
import type {
  SettingsCategoryId,
  SettingsIconId,
} from '@liveworkspace/workbench/components/dialogs/settings/settings-icons';
import type { TelemetryCategory } from '@livedocuments/api-schema';
import { type UserPreferences } from '@/lib/user-preferences';
import { PAGES_TOUR_KINDS, pagesKindSeen } from '@/lib/pages-tour';
import type { PageKind } from '@livedocuments/document';
import {
  ELEMENT_TOUR_KINDS,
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
import {
  readContentsPlacement,
  withContentsPlacement,
  type ContentsPlacement,
} from '@/lib/contents-placement';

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

// A tour of several tracks (lib/tour-tracks.ts): on while any track is still owed. Off answers every track; on
// forgets those answered. Its telemetry tokens are its seen flag's, as above.
// One element tour's switch (docs/specs/007-editor/element-tours.md "Settings"), nested under Element Tours: on while
// its kind is still offered; on forgets its answer, off answers it.
function elementTourSwitch(
  kind: ElementTourKind,
  row: Pick<SettingsToggleRowSpec, 'label' | 'description' | 'helpArticle' | 'keywords' | 'event'>,
): SettingsToggleRowSpec {
  return {
    kind: 'toggle',
    key: `elementTour-${kind}`,
    section: ELEMENT_TOURS_SECTION,
    parent: 'elementToursSeen',
    ...row,
    read: (p) => !elementTourSeen(p, kind),
    write: (p, v) => (v ? offerElementTourAgain(p, kind) : markElementTourSeen(p, kind)),
  };
}

// Element tours are called Show Me wherever a person sees them (docs/specs/007-editor/element-tours.md "Naming").
const ELEMENT_TOURS_SECTION = 'Show Me';

// One page kind's track of the Pages tour (lib/tour-tracks.ts), as its own row nested under Pages Tours, the switch
// over every kind (docs/specs/007-editor/user-preferences.md "Getting Started"). On while the track is owed; off answers it, on
// forgets its answer. Each track is named for itself ("Slides Tour"). The tour's single seen flag is cleared, so only the
// answered list speaks for the tracks.
function pagesTourTrackSwitch(
  kind: PageKind,
  row: Pick<SettingsToggleRowSpec, 'label' | 'description' | 'helpArticle' | 'keywords' | 'event'>,
): SettingsToggleRowSpec {
  return {
    kind: 'toggle',
    key: `pagesTourSeen-${kind}`,
    section: 'Offer Again',
    parent: 'pagesTourSeen',
    ...row,
    read: (p) => !pagesKindSeen(p, kind),
    write: (p, v) => {
      const answered = PAGES_TOUR_KINDS.filter(
        (k) => pagesKindSeen(p, k) && (v ? k !== kind : true),
      );
      return {
        ...p,
        pagesTourSeen: false,
        pagesTourKinds: v ? answered : [...new Set([...answered, kind])],
      };
    },
  };
}

function tourTracksSwitch(
  key: 'pagesTourSeen' | 'elementToursSeen',
  tracksKey: 'pagesTourKinds' | 'elementTourKinds',
  tracks: readonly string[],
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

// A presenter setting's row (docs/specs/012-collaboration/presentation-mode.md "Settings"): read and written through
// lib/presentation-config, which keeps the whole config in one preference. The telemetry token is the one the
// cog's change already sends, `Presentation-<field>`.
type PresentingKey = Exclude<keyof PresentationConfig, 'autoAdvanceSeconds'>;
function presentingToggle(
  field: { [K in PresentingKey]: PresentationConfig[K] extends boolean ? K : never }[PresentingKey],
  row: Pick<SettingsToggleRowSpec, 'section' | 'label' | 'description' | 'keywords' | 'alsoIn'>,
): SettingsToggleRowSpec {
  return {
    kind: 'toggle',
    key: `presentation-${field}`,
    helpArticle: 'slideDeck',
    ...row,
    read: (p) => readPresentationConfig(p)[field],
    write: (p, v) => withPresentationConfig(p, { [field]: v }),
    event: { category: 'UI', on: `Presentation-${field}On`, off: `Presentation-${field}Off` },
  };
}
function presentingChoice(
  field: 'transition' | 'speed' | 'zoom',
  row: Pick<SettingsChoiceRowSpec, 'section' | 'label' | 'description' | 'keywords' | 'options'>,
): SettingsChoiceRowSpec {
  return {
    kind: 'choice',
    key: `presentation-${field}`,
    helpArticle: 'slideDeck',
    ...row,
    read: (p) => readPresentationConfig(p)[field],
    write: (p, v) => withPresentationConfig(p, { [field]: v }),
    event: { category: 'UI', changed: `Presentation-${field}` },
  };
}

export const SETTINGS_CATEGORIES: SettingsCategorySpec[] = [
  {
    id: 'editor',
    label: 'Editor',
    // Pages was its own sub-category (Editor › Pages) until its row became Editor's Pages section: its old id still
    // lands here (docs/specs/007-editor/user-preferences.md).
    aliases: ['pages'],
    rows: [
      ALIGNMENT_GUIDES_ROW,
      AUTO_REBIND_ARROWS_ROW,
      ELEMENT_INDICATOR_STYLE_ROW,
      UNUSED_IMAGE_CHOICE_ROW,
      QUICK_ADD_ON_HOVER_ROW,
      {
        ...MIDDLE_MOUSE_PAN_ROW,
        description:
          'Hold the middle button and drag to pan, whatever tool is active. Off leaves the button to your browser.',
      },
      {
        // Pages mode's own settings (docs/specs/007-editor/pages-mode.md "Contents"), in Editor's Pages section.
        // docs/specs/007-editor/pages-mode.md "Contents": the sidebar's minimise and the
        // popover's dock button write the same choice.
        kind: 'choice',
        key: 'contentsPlacement',
        keywords:
          'contents pages page list sidebar side bar left panel filmstrip slides navigator thumbnails minimise minimize maximise maximize dock button',
        section: 'Pages',
        label: 'Contents',
        description:
          'Where the list of pages sits on a computer: docked down the left, or tucked into its button. A phone always has the button.',
        options: [
          { id: 'sidebar', label: 'Sidebar' },
          { id: 'button', label: 'Button' },
        ],
        read: readContentsPlacement,
        write: (p, v) => withContentsPlacement(p, v as ContentsPlacement),
        event: { category: 'UI', changed: 'ContentsPlacement' },
      },
    ],
  },
  {
    // The presenter settings (docs/specs/012-collaboration/presentation-mode.md "Settings"): how slides change, how
    // the deck plays and what shows while presenting. They follow the account; the cog in a running presentation
    // keeps only Transition, Speed and the two clocks, the things changed in front of the room.
    // A category of its own, right after Editor (docs/specs/007-editor/user-preferences.md).
    id: 'presenting',
    label: 'Presenting',
    // Presenting sat under Editor in the Settings panel's merged rail: its id there still lands here.
    aliases: ['/editor/presenting'],
    rows: [
      presentingChoice('transition', {
        section: 'Slides',
        label: 'Transition',
        description: 'How one slide gives way to the next.',
        keywords: 'slide transition animation fade cut move present presentation',
        options: SLIDE_TRANSITIONS.map((t) => ({ id: t.id, label: t.label })),
      }),
      presentingChoice('speed', {
        section: 'Slides',
        label: 'Speed',
        description: 'How long a transition takes.',
        keywords: 'transition speed quick slow duration present presentation',
        options: SLIDE_SPEEDS.map((t) => ({ id: t.id, label: t.label })),
      }),
      presentingChoice('zoom', {
        section: 'Slides',
        label: 'Slide Size',
        description:
          'Fill Screen blows a small slide up to fill the screen; Actual Size never zooms past 100%.',
        keywords: 'zoom fill screen actual size scale present presentation',
        options: SLIDE_ZOOMS.map((t) => ({ id: t.id, label: t.label })),
      }),
      {
        kind: 'choice',
        key: 'presentationAutoAdvance',
        section: 'Playback',
        label: 'Auto-Advance',
        description:
          'Move to the next slide on its own after this long; Off moves only when you say.',
        keywords: 'auto advance timer kiosk loop slideshow seconds present presentation',
        helpArticle: 'slideDeck',
        options: AUTO_ADVANCE_CHOICES.map((c) => ({ id: String(c.seconds), label: c.label })),
        read: (p) => String(readPresentationConfig(p).autoAdvanceSeconds),
        write: (p, v) => withPresentationConfig(p, { autoAdvanceSeconds: Number(v) }),
        event: { category: 'UI', changed: 'Presentation-autoAdvanceSeconds' },
      },
      presentingToggle('advanceOnClick', {
        section: 'Playback',
        label: 'Click to Advance',
        description: "Off if you'd rather only the keys and buttons move the deck.",
        keywords: 'click advance next mouse present presentation',
      }),
      presentingToggle('loop', {
        section: 'Playback',
        label: 'Loop the Deck',
        description: 'After the last slide, start again rather than ending.',
        keywords: 'loop repeat kiosk restart present presentation',
      }),
      presentingToggle('showPosition', {
        section: 'While Presenting',
        label: 'Show Position',
        description: "The 7 / 23 counter and the slide's name.",
        keywords: 'position counter slide number name hud present presentation',
      }),
      presentingToggle('keepControls', {
        section: 'While Presenting',
        label: 'Keep Controls Visible',
        description: 'Stop the controls fading out when the pointer rests.',
        keywords: 'controls hud fade visible present presentation',
      }),
      presentingToggle('hidePointer', {
        section: 'While Presenting',
        label: 'Hide the Pointer',
        description: 'A still cursor left on a projector is a distraction.',
        keywords: 'cursor pointer mouse hide projector present presentation',
      }),
      presentingToggle('showElapsed', {
        section: 'While Presenting',
        label: 'Show Elapsed Time',
        description: 'A clock counting from the moment you started.',
        keywords: 'clock timer elapsed time pacing present presentation',
        alsoIn: "a presentation's cog",
      }),
      presentingToggle('showBudget', {
        section: 'While Presenting',
        label: 'Show Slide Budget',
        description: 'Time on this slide against the minutes it was given.',
        keywords: 'budget minutes pacing timer slide time present presentation',
        alsoIn: "a presentation's cog",
      }),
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
          'button labels names text captions bottom bar corner buttons zoom style tidy up icons only',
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
          'Lets the canvas show through panels and the toolbar. A panel turns solid while you use it.',
      },
      {
        ...QUICK_STYLE_PANEL_ENABLED_ROW,
        label: 'Enable Quick Style Bar',
        keywords:
          'quick style bar colour color stroke fill width panel toolbar selection enable hide show turn off',
        description:
          "The most-used colours, widths and alignments beside the page of a selected shape or arrow. Off, they are all in the element's menu.",
      },
      SHOW_MINIMAP_ROW,
      MAP_DIM_OUTSIDE_ROW,
      MAP_SIZE_ROW,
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
    // The guided tours (docs/specs/007-editor/user-preferences.md "Getting Started"), a tour of several tracks one switch per
    // track ("Slides Tour"). A tour starts from the footer's Start Tour button
    // (docs/specs/007-editor/pages-tour.md "Where it appears"), and its switch turns itself off once taken.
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
      // The Pages tour: one switch over every kind of page, then each kind's own row beneath it
      // (docs/specs/007-editor/pages-tour.md).
      tourTracksSwitch(
        'pagesTourSeen',
        'pagesTourKinds',
        PAGES_TOUR_KINDS,
        (p) => PAGES_TOUR_KINDS.some((k) => !pagesKindSeen(p, k)),
        {
          label: 'Pages Tours',
          event: { category: 'UI', on: 'PagesTourSeenOff', off: 'PagesTourSeenOn' },
          keywords:
            'tour walkthrough onboarding tutorial pages slides infographic article flashcards all replay',
          description: 'Every Pages tour at once: slides, infographics, articles and flashcards.',
          helpArticle: 'pagesTour',
        },
      ),
      pagesTourTrackSwitch('slide', {
        label: 'Slides Tour',
        event: { category: 'UI', on: 'SlidesTourSeenOff', off: 'SlidesTourSeenOn' },
        keywords: 'tour walkthrough onboarding tutorial pages slides deck present replay',
        description: 'On a slide: layouts, backgrounds, the deck and presenting.',
        helpArticle: 'pagesTour',
      }),
      pagesTourTrackSwitch('infographic', {
        label: 'Infographic Tour',
        event: { category: 'UI', on: 'InfographicTourSeenOff', off: 'InfographicTourSeenOn' },
        keywords: 'tour walkthrough onboarding tutorial pages infographic poster layout replay',
        description: 'On an infographic page: layouts, backgrounds, page size and presenting.',
        helpArticle: 'pagesTour',
      }),
      pagesTourTrackSwitch('article', {
        label: 'Article Tour',
        event: { category: 'UI', on: 'ArticleTourSeenOff', off: 'ArticleTourSeenOn' },
        keywords: 'tour walkthrough onboarding tutorial pages article document writing replay',
        description: 'On an article: writing, the page toolbar, its style and fonts.',
        helpArticle: 'pagesTour',
      }),
      // Its own row since a taken track leaves the Start Tour button (Work Tracker #177): without one, a taken
      // Flashcards track had no switch to bring it back.
      pagesTourTrackSwitch('flashcard', {
        label: 'Flashcards Tour',
        event: { category: 'UI', on: 'FlashcardsTourSeenOff', off: 'FlashcardsTourSeenOn' },
        keywords: 'tour walkthrough onboarding tutorial pages flashcards cards study revise replay',
        description: 'On a flashcard page: the cards, their toolbar and their style.',
        helpArticle: 'flashcards',
      }),
      // Element tours (docs/specs/007-editor/element-tours.md "Settings"): their own closed section, one switch for
      // them all over one per toured kind.
      tourTracksSwitch(
        'elementToursSeen',
        'elementTourKinds',
        ELEMENT_TOUR_KINDS,
        (p) => ELEMENT_TOUR_KINDS.some((k) => !elementTourSeen(p, k)),
        {
          label: 'Show Me on Every Element',
          event: { category: 'UI', on: 'ElementToursSeenOff', off: 'ElementToursSeenOn' },
          keywords: 'tour walkthrough tutorial element sankey how to use learn replay',
          description: 'Every element’s Show Me at once.',
        },
        ELEMENT_TOURS_SECTION,
      ),
      elementTourSwitch('sankey', SANKEY_TOUR),
      elementTourSwitch('layer-stack', LAYER_STACK_TOUR),
      elementTourSwitch('pyramid', PYRAMID_TOUR),
      elementTourSwitch('funnel', FUNNEL_TOUR),
      elementTourSwitch('cycle', CYCLE_TOUR),
      elementTourSwitch('hub', HUB_TOUR),
      elementTourSwitch('onion', ONION_TOUR),
      elementTourSwitch('chevrons', CHEVRONS_TOUR),
      elementTourSwitch('timeline', TIMELINE_TOUR),
      elementTourSwitch('chart', CHART_TOUR),
      elementTourSwitch('stack', STACK_TOUR),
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
        note: 'Where each kind of new document is saved when you create it without choosing a place.',
        helpArticle: 'defaultFolders',
      },
    },
    rows: [
      AUTO_OPEN_EXPLORER_ROW,
      HOME_BANNER_ROW,
      {
        ...DEFAULT_FOLDERS_ROW,
        label: 'Where New Documents Go',
        keywords:
          'default folder where new documents go save location place file automatically always save placement template',
        description: 'New documents you make without choosing a place are saved in this folder.',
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
          'Your name and email come from your account. Signed out, your documents belong to this browser.',
      },
      RESET_SETTINGS_ROW,
      {
        ...DELETE_ACCOUNT_ROW,
        description:
          'Removes your livedocuments documents, folders and settings, then signs you out. There is no undo.',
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
          'A brief note when something happens off screen, like moving a document to a folder. Errors and warnings always show.',
      },
      {
        ...EMAIL_SIGN_IN_ROW,
        description:
          'We can email you when someone joins one of your documents, comments on it, assigns you an action, and for a few other moments. Which ones is an account setting.',
      },
      {
        ...NOTIFY_COMMENTS_ROW,
        label: 'Someone Comments on My Document',
        description: 'Someone leaves a comment on a document you own.',
      },
      NOTIFY_MENTIONS_ROW,
      NOTIFY_ACTION_ASSIGNED_ROW,
      NOTIFY_INVITE_RESPONSE_ROW,
      emailSwitch('notifyDocumentJoin', {
        event: { category: 'UI', on: 'NotifyDocumentJoinOn', off: 'NotifyDocumentJoinOff' },
        keywords: 'email join collaborator opened',
        label: 'Someone Joins My Document',
        description: 'A new person opens one of your shared documents.',
      }),
      NOTIFY_TIPS_ROW,
      {
        ...NOTIFY_MILESTONES_ROW,
        description: 'A note when you hit one, like sharing your first document.',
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
          'Let your scripts, and AI tools connected over MCP, use livedocuments as you. Treat each like a password: it lasts six months, and you can revoke it any time.',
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
const WORKBENCH_HIDDEN_CATEGORIES = new Set(['documents', 'account', 'tokens']);

// The categories actually offered right now (offeredSettings).
export function visibleCategories(ctx: SettingsRowContext): SettingsCategorySpec[] {
  const offered = offeredSettings(SETTINGS_CATEGORIES, ctx);
  return ctx.workbench ? workbenchSettings(offered, WORKBENCH_HIDDEN_CATEGORIES) : offered;
}

/** A category's name as a path from the top level ("Account › Notifications"). */
export const settingsCategoryPath = (category: SettingsCategorySpec): string =>
  settingsPath(SETTINGS_CATEGORIES, category);
