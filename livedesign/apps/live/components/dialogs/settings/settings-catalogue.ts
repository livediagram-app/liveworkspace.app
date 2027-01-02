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
import type { SettingsCategoryId, SettingsIconId } from './settings-icons';
import type { TelemetryCategory } from '@livedesign/api-schema';
import { type UserPreferences } from '@/lib/user-preferences';
import { PAGES_TOUR_KINDS, pagesKindSeen } from '@/lib/pages-tour';
import type { PageKind } from '@livedesign/design';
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
import {
  LOGO_GUIDE_PARTS,
  readLogoGuideParts,
  readLogoGuideStrength,
  withLogoGuidePart,
  type LogoGuidePart,
  type LogoGuideStrength,
} from '@/lib/logo-guide-prefs';

// One logo guide's switch (docs/specs/007-editor/logo-pages.md "Construction guides"): a tile in
// Settings > Editor's Logo Pages section's Guides Shown grid, as in a logo page's Guides popover. The token
// is written out per guide so the telemetry dashboard reads it.
function logoGuidePart(
  part: LogoGuidePart,
  event: SettingsToggleOptionSpec['event'],
): SettingsToggleOptionSpec {
  return {
    key: `logoGuide-${part}`,
    label: LOGO_GUIDE_PARTS.find((p) => p.id === part)!.label,
    read: (p) => readLogoGuideParts(p).has(part),
    write: (p, v) => withLogoGuidePart(p, part, v),
    event,
  };
}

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

type SettingsToggleOptionSpec = Specs['toggleOption'];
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
// forgets its answer. Each track is named for itself ("Logo Tour"). The tour's single seen flag is cleared, so only the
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

export const SETTINGS_CATEGORIES: SettingsCategorySpec[] = [
  {
    id: 'editor',
    label: 'Editor',
    // Pages was its own sub-category (Editor › Pages) until its rows became Editor's Pages and Logo Pages sections:
    // its old id still lands here (docs/specs/007-editor/user-preferences.md).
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
        // Pages mode's own settings, in Editor's Pages and Logo Pages sections (docs/specs/007-editor/logo-pages.md
        // "Construction guides"): the master switch, then how strong and which guides, nested under it.
        // docs/specs/007-editor/pages-mode.md "Contents": the sidebar's minimise and the
        // popover's dock button write the same choice.
        kind: 'choice',
        key: 'contentsPlacement',
        keywords:
          'contents pages page list sidebar side bar left panel filmstrip navigator thumbnails minimise minimize maximise maximize dock button',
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
      {
        kind: 'toggle',
        key: 'logoGuides',
        keywords: 'logo guides construction grid keylines safe area centre lines snap artboard',
        section: 'Logo Pages',
        label: 'Logo Guides',
        description:
          'Draws centre lines, keylines, the safe area and a grid over a logo page; the keylines snap. A page you set on its own keeps its choice.',
        helpArticle: 'logoPages',
        alsoIn: "a logo page's Guides button",
        read: (p) => p.logoGuides !== false,
        write: (p, v) => ({ ...p, logoGuides: v }),
        event: { category: 'UI', on: 'LogoGuidesOn', off: 'LogoGuidesOff' },
      },
      {
        kind: 'choice',
        key: 'logoGuideStrength',
        keywords: 'logo guides strength opacity faint strong contrast',
        section: 'Logo Pages',
        parent: 'logoGuides',
        label: 'Logo Guide Strength',
        description: 'How strongly the guides show over the artwork.',
        options: [
          { id: 'faint', label: 'Faint' },
          { id: 'medium', label: 'Medium' },
          { id: 'strong', label: 'Strong' },
        ],
        read: readLogoGuideStrength,
        write: (p, v) => ({ ...p, logoGuideStrength: v as LogoGuideStrength }),
        event: { category: 'UI', changed: 'LogoGuideStrength' },
      },
      {
        // One switch per guide (docs/specs/007-editor/logo-pages.md "Construction guides") as one
        // grid; each event written out, so the telemetry dashboard reads its tokens.
        kind: 'toggleGroup',
        key: 'logoGuideParts',
        keywords:
          'logo guides centre lines diagonals safe area circles square grid construction keylines',
        section: 'Logo Pages',
        parent: 'logoGuides',
        label: 'Guides Shown',
        description: 'Which guides draw while they are on.',
        toggles: [
          logoGuidePart('centre', {
            category: 'UI',
            on: 'LogoGuideCentreLinesOn',
            off: 'LogoGuideCentreLinesOff',
          }),
          logoGuidePart('diagonals', {
            category: 'UI',
            on: 'LogoGuideDiagonalsOn',
            off: 'LogoGuideDiagonalsOff',
          }),
          logoGuidePart('safe', {
            category: 'UI',
            on: 'LogoGuideSafeAreaOn',
            off: 'LogoGuideSafeAreaOff',
          }),
          logoGuidePart('circles', {
            category: 'UI',
            on: 'LogoGuideCirclesOn',
            off: 'LogoGuideCirclesOff',
          }),
          logoGuidePart('square', {
            category: 'UI',
            on: 'LogoGuideSquareOn',
            off: 'LogoGuideSquareOff',
          }),
          logoGuidePart('grid', { category: 'UI', on: 'LogoGuideGridOn', off: 'LogoGuideGridOff' }),
        ],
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
    // (docs/specs/006-design/layers.md "Retired: the Layers panel"), so an old link still opens Panels.
    aliases: ['layers', 'quickStyle', 'map', 'collaborate'],
    rows: [
      {
        ...PANEL_OPACITY_ROW,
        description:
          'Lets the canvas show through panels and the toolbar. A panel turns solid while you use it.',
      },
      {
        ...QUICK_STYLE_PANEL_ENABLED_ROW,
        label: 'Enable Quick Style Sidebar',
        keywords:
          'quick style sidebar bar colour color stroke fill width marker highlighter panel toolbar selection enable hide show turn off',
        description:
          "The most-used colours, widths and alignments in a sidebar down the canvas's left, for a selected shape or arrow or a marker in hand. Off, they are all in the element's menu.",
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
    // track ("Logo Tour"). A tour starts from the footer's Start Tour button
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
            'tour walkthrough onboarding tutorial pages wireframe logo photo 3d model all replay',
          description: 'Every Pages tour at once: wireframes, logos, photos and 3D models.',
          helpArticle: 'pagesTour',
        },
      ),
      pagesTourTrackSwitch('wireframe', {
        label: 'Wireframe Tour',
        event: { category: 'UI', on: 'WireframeTourSeenOff', off: 'WireframeTourSeenOn' },
        keywords: 'tour walkthrough onboarding tutorial pages wireframe screen layout replay',
        description: 'On a wireframe page: layouts, backgrounds and device.',
        helpArticle: 'pagesTour',
      }),
      pagesTourTrackSwitch('logo', {
        label: 'Logo Tour',
        event: { category: 'UI', on: 'LogoTourSeenOff', off: 'LogoTourSeenOn' },
        keywords: 'tour walkthrough onboarding tutorial pages logo artboard brand replay',
        description: 'On a logo artboard: layouts, guides, mirroring and combining shapes.',
        helpArticle: 'pagesTour',
      }),
      pagesTourTrackSwitch('photo', {
        label: 'Photo Tour',
        event: { category: 'UI', on: 'PhotoTourSeenOff', off: 'PhotoTourSeenOn' },
        keywords: 'tour walkthrough onboarding tutorial pages photo picture layers filters replay',
        description: 'On a photo page: the tools, layers, adjustments and filters.',
        helpArticle: 'pagesTour',
      }),
      pagesTourTrackSwitch('model', {
        label: '3D Model Tour',
        event: { category: 'UI', on: 'ModelTourSeenOff', off: 'ModelTourSeenOn' },
        keywords: 'tour walkthrough onboarding tutorial pages 3d model print shapes holes replay',
        description: 'On a 3D model page, Watch It Built: the basics, a keyring and icons.',
        helpArticle: 'pagesTour',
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
    id: 'designs',
    label: 'Explorer',
    // Was its own category (Settings › Designs) beside the Explorer's: its old place in the panel still lands here.
    aliases: ['/designs'],
    rows: [
      AUTO_OPEN_EXPLORER_ROW,
      HOME_BANNER_ROW,
      {
        ...DEFAULT_FOLDERS_ROW,
        label: 'Where New Designs Go',
        keywords:
          'default folder where new designs go save location place file automatically always save placement designs kanban retrospective template',
        description:
          'New designs you make without choosing a place are saved in these folders. Kanban and Retrospective designs can have their own.',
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
          'Your name and email come from your account. Signed out, your designs belong to this browser.',
      },
      RESET_SETTINGS_ROW,
      {
        ...DELETE_ACCOUNT_ROW,
        description:
          'Removes your livedesign designs, folders and settings, then signs you out. There is no undo.',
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
          'A brief note when something happens off screen, like moving a design to a folder. Errors and warnings always show.',
      },
      {
        ...EMAIL_SIGN_IN_ROW,
        description:
          'We can email you when someone joins one of your designs, comments on it, assigns you an action, and for a few other moments. Which ones is an account setting.',
      },
      {
        ...NOTIFY_COMMENTS_ROW,
        label: 'Someone Comments on My Design',
        description: 'Someone leaves a comment on a design you own.',
      },
      NOTIFY_MENTIONS_ROW,
      NOTIFY_ACTION_ASSIGNED_ROW,
      NOTIFY_INVITE_RESPONSE_ROW,
      emailSwitch('notifyDesignJoin', {
        event: { category: 'UI', on: 'NotifyDesignJoinOn', off: 'NotifyDesignJoinOff' },
        keywords: 'email join collaborator opened',
        label: 'Someone Joins My Design',
        description: 'A new person opens one of your shared designs.',
      }),
      NOTIFY_TIPS_ROW,
      {
        ...NOTIFY_MILESTONES_ROW,
        description: 'A note when you hit one, like sharing your first design.',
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
          'Let your scripts, and AI tools connected over MCP, use livedesign as you. Treat each like a password: it lasts six months, and you can revoke it any time.',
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
const WORKBENCH_HIDDEN_CATEGORIES = new Set(['designs', 'account', 'tokens']);

// The categories actually offered right now (offeredSettings).
export function visibleCategories(ctx: SettingsRowContext): SettingsCategorySpec[] {
  const offered = offeredSettings(SETTINGS_CATEGORIES, ctx);
  return ctx.workbench ? workbenchSettings(offered, WORKBENCH_HIDDEN_CATEGORIES) : offered;
}

/** A category's name as a path from the top level ("Account › Notifications"). */
export const settingsCategoryPath = (category: SettingsCategorySpec): string =>
  settingsPath(SETTINGS_CATEGORIES, category);
