// The rows of the editors with arrows, a Map and element tours (livediagram, livedocuments and livedesign).
import {
  readElementIndicatorStyle,
  withElementIndicatorStyle,
  type ElementIndicatorStyle,
} from '../../../../lib/element-indicator-style';
import { MOUSE_DESKTOP_ONLY, offByDefault, onByDefault } from '../settings-row-kit';

// A phone never draws the minimap (each product's docs/specs/008-canvas/minimap.md), so all
// three of its rows are inert there and share this note.
type MapSize = 'short' | 'medium' | 'tall';
const MINIMAP_DESKTOP_ONLY =
  'The Map is desktop only, so this has no effect on a phone. Your choice still applies on a larger screen.';

export const AUTO_REBIND_ARROWS_ROW = {
  kind: 'toggle',
  key: 'autoRebindArrows',
  keywords: 'connector reattach sticky arrows connections',
  section: 'Canvas',
  label: 'Auto-Attach Arrows',
  description:
    'After a move, an arrow that cuts through its shape reattaches to the side facing its other end.',
  helpArticle: 'autoAttachArrows',
  // On by default (each product's docs/specs/007-editor/user-preferences.md), as the editor's own gate on the rebind
  // (autoRebindArrowsEnabled) reads it.
  ...onByDefault('autoRebindArrows'),
  event: { category: 'UI', on: 'AutoRebindOn', off: 'AutoRebindOff' },
} as const;

export const ELEMENT_INDICATOR_STYLE_ROW = {
  // each product's docs/specs/008-canvas/element-indicators.md: how an element shows its link, note,
  // action and comments.
  kind: 'choice',
  key: 'elementIndicatorStyle',
  keywords:
    'badges icons note action comment link markers indicators top corner footer metadata chip hide off',
  section: 'Canvas',
  label: 'Element Indicators',
  description:
    'How an element shows it has comments, an action or other markers: quiet icons at its top, a labelled footer, or nothing.',
  options: [
    { id: 'top', label: 'Top' },
    { id: 'footer', label: 'Footer' },
    { id: 'off', label: 'Off' },
  ],
  read: readElementIndicatorStyle,
  write: <P extends Parameters<typeof readElementIndicatorStyle>[0]>(p: P, v: string): P =>
    withElementIndicatorStyle(p, v as ElementIndicatorStyle),
  event: { category: 'UI', changed: 'ElementIndicators' },
} as const;

export const QUICK_ADD_ON_HOVER_ROW = {
  kind: 'toggle',
  key: 'quickAddOnHover',
  keywords: 'plus menu hover add shortcut',
  section: 'Mouse',
  desktopOnly: MOUSE_DESKTOP_ONLY,
  label: 'Quick-Add on Hover',
  description:
    "Opens the selected element's “+” menu as soon as you hover it, instead of on click.",
  helpArticle: 'quickAddOnHover',
  ...offByDefault('quickAddOnHover'),
  event: { category: 'UI', on: 'QuickAddHoverOn', off: 'QuickAddHoverOff' },
} as const;

export const QUICK_STYLE_PANEL_ENABLED_ROW = {
  kind: 'toggle',
  key: 'quickStylePanelEnabled',
  ...onByDefault('quickStylePanelEnabled'),
  section: 'Quick Style',
  event: { category: 'UI', on: 'QuickStylePanelOn', off: 'QuickStylePanelOff' },
} as const;

export const SHOW_MINIMAP_ROW = {
  section: 'Map',
  // The Map's switch, written out rather than a panelSwitch: it keeps its
  // older key and telemetry tokens so stored choices and the dashboard
  // carry over the rename from "Show Map".
  kind: 'toggle',
  key: 'showMinimap',
  keywords: 'minimap overview thumbnail navigator birds eye hide show turn off enable',
  illustration: 'showMinimap',
  label: 'Enable Map',
  desktopOnly: MINIMAP_DESKTOP_ONLY,
  description:
    'An overview of the whole canvas in the bottom-left corner, once a tab has a few elements. Drag it to move around.',
  ...onByDefault('showMinimap'),
  event: { category: 'UI', on: 'MinimapOn', off: 'MinimapOff' },
} as const;

export const MAP_DIM_OUTSIDE_ROW = {
  section: 'Map',
  kind: 'toggle',
  key: 'mapDimOutside',
  parent: 'showMinimap',
  keywords: 'shade minimap viewport dim',
  illustration: 'mapDimOutside',
  label: 'Dim Outside the View',
  desktopOnly: MINIMAP_DESKTOP_ONLY,
  description: 'Shades what is off screen, so the part you are looking at stands out.',
  ...onByDefault('mapDimOutside'),
  event: { category: 'UI', on: 'MapDimOn', off: 'MapDimOff' },
} as const;

export const MAP_SIZE_ROW = {
  section: 'Map',
  kind: 'choice',
  key: 'mapSize',
  parent: 'showMinimap',
  keywords: 'minimap height short medium tall',
  label: 'Map Size',
  desktopOnly: MINIMAP_DESKTOP_ONLY,
  description: 'How much of the corner the Map takes up.',
  options: [
    { id: 'short', label: 'Short' },
    { id: 'medium', label: 'Medium' },
    { id: 'tall', label: 'Tall' },
  ],
  read: (p: { mapSize?: MapSize }) => p.mapSize ?? 'medium',
  write: <P extends { mapSize?: MapSize }>(p: P, v: string): P => ({ ...p, mapSize: v as MapSize }),
  event: { category: 'UI', changed: 'MapSize' },
} as const;

export const SANKEY_TOUR = {
  label: 'Sankey Diagram',
  event: { category: 'UI', on: 'SankeyTourSeenOff', off: 'SankeyTourSeenOn' },
  keywords: 'tour walkthrough tutorial sankey flows bands nodes leftover replay',
  description: 'With a Sankey diagram selected.',
  helpArticle: 'sankeyDiagram',
} as const;

export const LAYER_STACK_TOUR = {
  label: 'Layer Stack',
  event: { category: 'UI', on: 'LayerStackTourSeenOff', off: 'LayerStackTourSeenOn' },
  keywords: 'tour walkthrough tutorial layer stack layers bands concept rows replay',
  description: 'With a layer stack selected.',
  helpArticle: 'conceptGraphics',
} as const;

export const PYRAMID_TOUR = {
  label: 'Pyramid',
  event: { category: 'UI', on: 'PyramidTourSeenOff', off: 'PyramidTourSeenOn' },
  keywords: 'tour walkthrough tutorial pyramid tiers triangle inverted concept rows replay',
  description: 'With a pyramid selected.',
  helpArticle: 'conceptGraphics',
} as const;

export const FUNNEL_TOUR = {
  label: 'Funnel',
  event: { category: 'UI', on: 'FunnelTourSeenOff', off: 'FunnelTourSeenOn' },
  keywords: 'tour walkthrough tutorial funnel conversion stages bands values concept rows replay',
  description: 'With a funnel selected.',
  helpArticle: 'conceptGraphics',
} as const;

export const CYCLE_TOUR = {
  label: 'Cycle',
  event: { category: 'UI', on: 'CycleTourSeenOff', off: 'CycleTourSeenOn' },
  keywords:
    'tour walkthrough tutorial cycle loop ring flywheel pdca steps clockwise flow concept replay',
  description: 'With a cycle selected.',
  helpArticle: 'conceptGraphics',
} as const;

export const HUB_TOUR = {
  label: 'Hub and Spoke',
  event: { category: 'UI', on: 'HubTourSeenOff', off: 'HubTourSeenOn' },
  keywords: 'tour walkthrough tutorial hub spoke satellites ecosystem centre concept replay',
  description: 'With a hub and spoke selected.',
  helpArticle: 'conceptGraphics',
} as const;

export const ONION_TOUR = {
  label: 'Onion',
  event: { category: 'UI', on: 'OnionTourSeenOff', off: 'OnionTourSeenOn' },
  keywords:
    'tour walkthrough tutorial onion rings concentric core layers architecture concept replay',
  description: 'With an onion selected.',
  helpArticle: 'conceptGraphics',
} as const;

export const CHEVRONS_TOUR = {
  label: 'Chevrons',
  event: { category: 'UI', on: 'ChevronsTourSeenOff', off: 'ChevronsTourSeenOn' },
  keywords:
    'tour walkthrough tutorial chevrons chevron process stages pipeline value chain stage bar concept replay',
  description: 'With a chevron process selected.',
  helpArticle: 'conceptGraphics',
} as const;

export const TIMELINE_TOUR = {
  label: 'Timeline',
  event: { category: 'UI', on: 'TimelineTourSeenOff', off: 'TimelineTourSeenOn' },
  keywords: 'tour walkthrough tutorial timeline milestones roadmap dates history concept replay',
  description: 'With a timeline selected.',
  helpArticle: 'conceptGraphics',
} as const;

export const CHART_TOUR = {
  label: 'Chart',
  event: { category: 'UI', on: 'ChartTourSeenOff', off: 'ChartTourSeenOn' },
  keywords: 'chart pie bar column line area scatter doughnut data graph tour',
  description: 'With a chart selected.',
  helpArticle: 'dataElements',
} as const;

export const STACK_TOUR = {
  label: 'Stack',
  event: { category: 'UI', on: 'StackTourSeenOff', off: 'StackTourSeenOn' },
  keywords: 'stack row column grid layout container reflow tour',
  description: 'With a stack selected.',
  helpArticle: 'stacks',
} as const;
