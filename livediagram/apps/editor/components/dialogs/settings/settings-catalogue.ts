import type {
  OwnSettingsRow,
  SettingsCategoryOf,
  SettingsRowContextOf,
  SettingsSpecs,
} from '@liveworkspace/workbench/components/dialogs/settings/settings-specs';
import {
  emailSwitch,
  panelSwitch,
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
import { CURRICULUM } from '@/lib/replay/curriculum';
import type { ReplayMode } from '@/lib/replay/topic';
import {
  markTopicTaken,
  offerTopicAgain,
  setModeTopics,
  topicsOwed,
  topicTaken,
} from '@/lib/watch-topics';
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
import type { TelemetryCategory } from '@livediagram/api-schema';
import { type UserPreferences } from '@/lib/user-preferences';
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
  readWhiteboardDockPosition,
  withWhiteboardDockPosition,
  type WhiteboardDockPosition,
} from '@/lib/whiteboard-dock-prefs';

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
  // How many parts this browser's Offline canvases have set aside (docs/specs/006-document/offline-mode.md "Moving
  // retired parts to the other apps"): with none there is nothing to offer.
  retiredParts?: number;
};

type Specs = SettingsSpecs<UserPreferences, HelpArticleKey, TelemetryCategory, SettingsRowContext>;
export type SettingsToggleRowSpec = Specs['toggle'] & {
  // The rows nested beneath this switch stay offered while it is off (Watch It Built's topics, Show Me's elements).
  nestedWhileOff?: boolean;
};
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

// Pages and boards set aside from documents kept Offline (docs/specs/006-document/offline-mode.md "Moving
// retired parts to the other apps"): not a preference, the way back to the offer. Only while there are any.
export type SettingsRetiredPartsRowSpec = OwnSettingsRow<
  'retiredParts',
  HelpArticleKey,
  SettingsRowContext
>;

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
  | SettingsCookieChoiceRowSpec
  | SettingsRetiredPartsRowSpec;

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

function tourTracksSwitch(
  key: 'elementToursSeen',
  tracksKey: 'elementTourKinds',
  tracks: readonly ElementTourKind[],
  owed: (p: UserPreferences) => boolean,
  row: Pick<SettingsToggleRowSpec, 'label' | 'description' | 'helpArticle' | 'keywords' | 'event'>,
  section?: string,
): SettingsToggleRowSpec {
  return {
    ...tourSwitch(key, row, section),
    nestedWhileOff: true,
    read: owed,
    write: (p, v) => {
      if (!v) return { ...p, [key]: true, [tracksKey]: [...tracks] };
      const { [tracksKey]: _answered, ...rest } = p;
      return { ...rest, [key]: false };
    },
  };
}

// Watch It Built's rows for a mode (docs/specs/007-editor/watch-it-built.md "Settings"): its switch, on while any of
// its topics is owed (off takes them all, on offers them all again), then one switch per topic beneath it. The mode's
// key is the stepped tour's old flag, kept so its telemetry tokens keep their series; the switch reads the topics.
// Each mode's Watch It Built rows are a closed section of their own (docs/specs/007-editor/watch-it-built.md
// "Settings"), as Show Me is.
const WATCH_SECTION = {
  diagram: 'Watch It Built in Diagram',
  draw: 'Watch It Built in Draw',
  workshop: 'Watch It Built in Workshop',
} as const satisfies Record<ReplayMode, string>;
const WATCH_NOTE =
  'Short replays from Watch It Built in the bottom bar. A switch is on until you have watched its topic; switch one back on and close Settings to watch it again.';

const WATCH_ARTICLE = {
  diagram: 'diagramTour',
  draw: 'drawTour',
  workshop: 'workshopTour',
} as const satisfies Record<ReplayMode, HelpArticleKey>;

function watchRows(
  mode: ReplayMode,
  key: 'tourSeen' | 'drawTourSeen' | 'workshopTourSeen',
  row: Pick<SettingsToggleRowSpec, 'label' | 'description' | 'keywords' | 'event'>,
): SettingsToggleRowSpec[] {
  const helpArticle = WATCH_ARTICLE[mode];
  const section = WATCH_SECTION[mode];
  const parent: SettingsToggleRowSpec = {
    ...tourSwitch(key, { ...row, helpArticle }, undefined),
    section,
    read: (p) => topicsOwed(p, mode).length > 0,
    write: (p, v) => setModeTopics(p, mode, !v),
    nestedWhileOff: true,
  };
  return [
    parent,
    ...CURRICULUM[mode].map((t): SettingsToggleRowSpec => ({
      kind: 'toggle',
      key: `watchTopic-${t.id}`,
      section,
      parent: key,
      label: t.title,
      description: t.line,
      keywords: `tour replay learn watch ${mode} ${t.title.toLowerCase()}`,
      helpArticle,
      event: { category: 'UI', on: `Watch${t.telemetry}SeenOff`, off: `Watch${t.telemetry}SeenOn` },
      read: (p) => !topicTaken(p, t.id),
      write: (p, v) => (v ? offerTopicAgain(p, t.id) : markTopicTaken(p, t.id)),
    })),
  ];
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
    // Draw was its own sub-category (Editor › Draw) until its one row became Editor's Draw section: its old id still
    // lands here (docs/specs/007-editor/user-preferences.md).
    aliases: ['draw'],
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
        // Settings that apply only in Draw mode (docs/specs/007-editor/user-preferences.md), in a section named Draw
        // as the mode switch names it (docs/specs/007-editor/editor-modes.md "Naming in the interface").
        // docs/specs/023-draw-mode/draw-mode.md "Where the dock sits": only Draw mode has a dock,
        // so only Draw mode moves with this.
        kind: 'choice',
        key: 'whiteboardDockPosition',
        keywords:
          'draw mode drawing mode whiteboard dock toolbar tools pens top bottom position tablet ipad drawing',
        section: 'Draw',
        label: 'Dock Position',
        description:
          'Where the dock of pens, shapes and tools sits. Bottom is closer to hand on a tablet.',
        helpArticle: 'drawMode',
        options: [
          { id: 'top', label: 'Top' },
          { id: 'bottom', label: 'Bottom' },
        ],
        read: readWhiteboardDockPosition,
        write: (p, v) => withWhiteboardDockPosition(p, v as WhiteboardDockPosition),
        event: { category: 'UI', changed: 'WhiteboardDockPosition' },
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
        keywords:
          'toolbar strip top bar menu button draw dock flyouts size bigger smaller zoom toolbar scale',
        description: "The toolbar strip and its menu button, and Draw's dock and its flyouts.",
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
    aliases: ['layers', 'quickStyle', 'map', 'collaborate'],
    rows: [
      {
        ...PANEL_OPACITY_ROW,
        description:
          'Lets the canvas show through panels and the toolbar. A panel turns solid while you use it.',
      },
      panelSwitch('layersPanelEnabled', {
        section: 'Layers',
        label: 'Enable Layers Panel',
        keywords: 'layers panel enable hide show turn off remove move to layer',
        description:
          'The panel, its corner button and “Move to layer”. Off, layers still keep their order, visibility and lock.',
        event: { category: 'UI', on: 'LayersPanelOn', off: 'LayersPanelOff' },
      }),
      {
        section: 'Layers',
        kind: 'toggle',
        key: 'layersShowPreview',
        parent: 'layersPanelEnabled',
        keywords: 'thumbnail preview layer picture',
        illustration: 'layerThumbnails',
        label: 'Layer Thumbnails',
        description: 'A small preview of what each layer holds.',
        read: (p) => p.layersShowPreview !== false,
        write: (p, v) => ({ ...p, layersShowPreview: v }),
        event: { category: 'UI', on: 'LayerPreviewOn', off: 'LayerPreviewOff' },
      },
      {
        section: 'Layers',
        kind: 'toggle',
        key: 'layersShowCount',
        parent: 'layersPanelEnabled',
        keywords: 'number badge count layer element counts',
        label: 'Layer Element Counts',
        description: 'How many elements each layer holds, beside its name.',
        read: (p) => p.layersShowCount !== false,
        write: (p, v) => ({ ...p, layersShowCount: v }),
        event: { category: 'UI', on: 'LayerCountOn', off: 'LayerCountOff' },
      },
      {
        section: 'Layers',
        kind: 'toggle',
        key: 'layerHoverPreview',
        parent: 'layersPanelEnabled',
        keywords: 'highlight hover layer preview solo',
        label: 'Preview Layer on Hover',
        description: 'Shows only that layer on the canvas while you rest on its row.',
        read: (p) => p.layerHoverPreview !== false,
        write: (p, v) => ({ ...p, layerHoverPreview: v }),
        event: { category: 'UI', on: 'LayerHoverPreviewOn', off: 'LayerHoverPreviewOff' },
      },
      {
        ...QUICK_STYLE_PANEL_ENABLED_ROW,
        label: 'Enable Quick Style Panel',
        keywords:
          'quick style colour color stroke fill width panel selection enable hide show turn off',
        description:
          "The most-used colours, widths and alignments beside a selected shape or arrow. Off, they are all in the element's menu.",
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
    // The guided tours (docs/specs/007-editor/user-preferences.md "Getting Started"), one switch each, a tour of several
    // tracks one per track ("Boards Tour", "Slides Tour"). A tour starts from the footer's Start Tour button
    // (docs/specs/007-editor/editor-tour.md "Where it appears"), and its switch turns itself off once taken.
    id: 'tours',
    label: 'Getting Started',
    // Was named Tours: its old place in the panel still lands here.
    aliases: ['/tours'],
    collapsedSections: [...Object.values(WATCH_SECTION), ELEMENT_TOURS_SECTION],
    sectionNotes: {
      ...Object.fromEntries(
        (Object.keys(WATCH_SECTION) as ReplayMode[]).map((m) => [
          WATCH_SECTION[m],
          { note: WATCH_NOTE, helpArticle: WATCH_ARTICLE[m] },
        ]),
      ),
      [ELEMENT_TOURS_SECTION]: {
        note: 'Select a complex element and press Learn in the bottom bar to see how it works. A switch is on until you have taken its tour.',
      },
    },
    rows: [
      // Watch It Built (docs/specs/007-editor/watch-it-built.md "Settings"): one switch per mode over its topics,
      // each topic's own switch nested beneath it.
      ...watchRows('diagram', 'tourSeen', {
        // Kept from the first Watch It Built (one replay, 8 November 2026) and the stepped Diagram tour before it.
        label: 'Watch It Built',
        event: { category: 'UI', on: 'TourSeenOff', off: 'TourSeenOn' },
        keywords:
          'tour walkthrough onboarding tutorial intro welcome getting started diagram shapes arrows palette look theme style search tidy replay learn',
        description:
          'Short replays of Diagram, offered from Start Tour until you have watched each.',
      }),
      ...watchRows('draw', 'drawTourSeen', {
        label: 'Watch It Built in Draw',
        event: { category: 'UI', on: 'DrawTourSeenOff', off: 'DrawTourSeenOn' },
        keywords:
          'tour walkthrough onboarding tutorial draw whiteboard pen marker sketch eraser shapes replay learn',
        description: 'Short replays of Draw.',
      }),
      ...watchRows('workshop', 'workshopTourSeen', {
        label: 'Watch It Built in Workshop',
        event: { category: 'UI', on: 'WorkshopTourSeenOff', off: 'WorkshopTourSeenOn' },
        keywords:
          'tour walkthrough onboarding tutorial workshop facilitate session retro timer vote poll replay learn',
        description: 'Short replays of Workshop.',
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
      elementTourSwitch('mind-node', {
        label: 'Mind Map',
        event: { category: 'UI', on: 'MindMapTourSeenOff', off: 'MindMapTourSeenOn' },
        keywords:
          'tour walkthrough tutorial mind map node tab enter child sibling branch tidy outline replay',
        description: 'With a mind map node selected.',
        helpArticle: 'mindMaps',
      }),
      elementTourSwitch('flowchart', {
        label: 'Flowchart',
        event: { category: 'UI', on: 'FlowchartTourSeenOff', off: 'FlowchartTourSeenOn' },
        keywords:
          'tour walkthrough tutorial flowchart step tab enter branch decision step type lane swimlane direction replay',
        description: 'With a flowchart step selected.',
        helpArticle: 'flowcharts',
      }),
      elementTourSwitch('org-chart', {
        label: 'Org Chart',
        event: { category: 'UI', on: 'OrgChartTourSeenOff', off: 'OrgChartTourSeenOn' },
        keywords:
          'tour walkthrough tutorial org chart organisation organization person role initials report peer team replay',
        description: 'With a person in an org chart selected.',
        helpArticle: 'orgCharts',
      }),
      elementTourSwitch('sequence', {
        label: 'Sequence',
        event: { category: 'UI', on: 'SequenceTourSeenOff', off: 'SequenceTourSeenOn' },
        keywords:
          'tour walkthrough tutorial sequence diagram participants messages call reply async lifeline numbered uml replay',
        description: 'With a sequence diagram selected.',
        helpArticle: 'sequenceDiagram',
      }),
      elementTourSwitch('chart', CHART_TOUR),
      elementTourSwitch('stack', STACK_TOUR),
      elementTourSwitch('entity', {
        label: 'Entity',
        event: { category: 'UI', on: 'EntityTourSeenOff', off: 'EntityTourSeenOn' },
        keywords: 'entity uml class er table fields record tour',
        description: 'With an entity selected.',
        helpArticle: 'entities',
      }),
      elementTourSwitch('lane', {
        label: 'Lane',
        event: { category: 'UI', on: 'LaneTourSeenOff', off: 'LaneTourSeenOn' },
        keywords: 'lane swimlane band gutter seam column tour',
        description: 'With a lane selected.',
        helpArticle: 'lanes',
      }),
      elementTourSwitch('boundary', {
        label: 'Boundary',
        event: { category: 'UI', on: 'BoundaryTourSeenOff', off: 'BoundaryTourSeenOn' },
        keywords: 'boundary zone region vpc cluster c4 container tour',
        description: 'With a boundary selected.',
        helpArticle: 'boundaries',
      }),
      elementTourSwitch('diagram-key', {
        label: 'Diagram Key',
        event: { category: 'UI', on: 'DiagramKeyTourSeenOff', off: 'DiagramKeyTourSeenOn' },
        keywords: 'diagram key legend line styles tag colours meanings tour',
        description: 'With a diagram key selected.',
        helpArticle: 'diagramKeys',
      }),
      SUGGEST_NEXT_APP_ROW,
    ],
  },
  {
    id: 'documents',
    label: 'Explorer',
    // Was its own category (Settings › Canvases) beside the Explorer's: its old place in the panel still lands here.
    aliases: ['/canvases'],
    sectionNotes: {
      'Default Folders': {
        note: 'Where each kind of new canvas is saved when you create it without choosing a place.',
        helpArticle: 'defaultFolders',
      },
    },
    rows: [
      AUTO_OPEN_EXPLORER_ROW,
      HOME_BANNER_ROW,
      {
        ...DEFAULT_FOLDERS_ROW,
        label: 'Where New Canvases Go',
        keywords:
          'default folder where new canvases documents go save location place file automatically always save placement diagrams drawings workshops',
        description:
          'New canvases you make without choosing a place are saved in these folders: one for diagrams, one for drawings and one for workshops.',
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
          'Your name and email come from your account. Signed out, your canvases belong to this browser.',
      },
      {
        kind: 'retiredParts',
        key: 'retiredParts',
        section: 'Offline',
        label: 'Offline Pages and Boards',
        keywords:
          'pages boards designs slides articles sheets forms logos wireframes move livedocuments liveplanner livedesign old this browser local',
        description:
          'Pages, boards and designs from this browser that now belong in livedocuments, liveplanner or livedesign. They wait here until you move them.',
        available: (ctx) => (ctx.retiredParts ?? 0) > 0 && !ctx.workbench,
      },
      RESET_SETTINGS_ROW,
      {
        ...DELETE_ACCOUNT_ROW,
        description:
          'Removes your livediagram canvases, folders and settings, then signs you out. There is no undo.',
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
          'A brief note when something happens off screen, like moving a canvas to a folder. Errors and warnings always show.',
      },
      {
        ...EMAIL_SIGN_IN_ROW,
        description:
          'We can email you when someone joins one of your canvases, comments on it, assigns you an action, and for a few other moments. Which ones is an account setting.',
      },
      {
        ...NOTIFY_COMMENTS_ROW,
        label: 'Someone Comments on My Canvas',
        description: 'Someone leaves a comment on a canvas you own.',
      },
      NOTIFY_MENTIONS_ROW,
      NOTIFY_ACTION_ASSIGNED_ROW,
      NOTIFY_INVITE_RESPONSE_ROW,
      emailSwitch('notifyDocumentJoin', {
        event: { category: 'UI', on: 'NotifyDocumentJoinOn', off: 'NotifyDocumentJoinOff' },
        keywords: 'email join collaborator opened document',
        label: 'Someone Joins My Canvas',
        description: 'A new person opens one of your shared canvases.',
      }),
      NOTIFY_TIPS_ROW,
      {
        ...NOTIFY_MILESTONES_ROW,
        description: 'A note when you hit one, like sharing your first canvas.',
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
          'Let your scripts, and AI tools connected over MCP, use livediagram as you. Treat each like a password: it lasts six months, and you can revoke it any time.',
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
