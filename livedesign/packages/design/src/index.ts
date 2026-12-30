// The model livedesign draws with: the shared design model (@liveworkspace/design-model), bound to a design's elements,
// pages and stored tabs, with what only a design has: logo, photo and 3D model pages, and what its editor, its agents
// and its tests ask of the model. See docs/specs/006-design/design-structure.md and
// docs/specs/008-canvas/canvas-and-palette.md.
export * from '@liveworkspace/design-model';

// Names the shared model has too, bound to a design's own here: named, so they win over the line above.
export type {
  AnnotationElement,
  ArrowElement,
  BoxedElement,
  Element,
  ElementGrid,
  ElementIndex,
  ElementLink,
  FreehandElement,
  ImageElement,
  LinkCardElement,
  PathElement,
  ShapeElement,
  StickyElement,
  TableCellStyle,
  TableElement,
  TextElement,
  VideoElement,
} from './element-types';
export {
  applyElementOp,
  applyElementOps,
  applyRoomElementOp,
  invertElementOps,
  isValidElement,
  isValidTab,
  type ElementOp,
  type RoomElementOp,
} from './element-union';
export type { ComponentLibrary, ComponentLookup, InstanceElement } from './components';
export { pageAt, rowPageAt, type LaidOutPage, type Page } from './page';
export type { Tab } from './tab-type';
export { pageExportFrame } from './page-frame';
export { migrateIncomingElements } from './stored-tab';

// The rest of each module that adds to a shared one.
export * from './comments';
export * from './component-resolve';
export * from './component-validate';
export * from './components';
export * from './display-fonts';
export * from './element-deltas';
export * from './element-union';
export * from './fonts';
export * from './label-text-scale';
export * from './layers';
export * from './page';
export * from './page-content';
export * from './page-default-background';
export * from './page-image';
export * from './page-ink';
export * from './page-link';
export * from './retired-patterns';
export * from './shape-kind';
export * from './shape-variants';
export * from './stored-tab';
export * from './svg-render-describe';
export * from './svg-render-pages';
export * from './tab-new-page-background';
export * from './tab-theme-apply';
export * from './wireframe-device';
export * from './wireframe-page';
export { takesTypedLabel } from './element-types';

export * from './tab-stats';
export * from './drawn-count';
export * from './bulk-data';
export * from './bulk-create';
export * from './bulk-overflow';
// Inspect (docs/specs/007-editor/wireframe-pages.md "Inspect"): a wireframe element's measurements and spacing.
export * from './inspect-element';
export * from './inspect-spacing';
export * from './page-lock';
export * from './logo-page';
export * from './element-mirror';
export * from './element-symmetry';
export * from './logo-guide-snap';
export * from './paginate';
export * from './page-units';
export * from './pages-edits';
export * from './photo-pages';
export * from './model-pages';
export * from './pages-background-copy';
export * from './component-make';
export * from './component-links';
export * from './component-session';
export * from './component-patch';
export * from './component-factories';
export * from './animation-membership';
export * from './youtube';
// The whole-design `livedesign.design` envelope and the per-tab JSON and Markdown export (the editor and the
// CLI's pull files).
export * from './design-envelope';
export * from './export-tab-text';
export * from './text-presets';
export * from './whiteboard';
export * from './segment-geometry';
export * from './duplicate';
export * from './savable';
// Every stored field per element type (docs/specs/024-agents/blueprints/edit-operations.md).
export * from '@liveworkspace/design-model/element-fields';
export { ELEMENT_FIELD_VALUES, fieldTakes, fieldValueIssue } from './element-field-values';

// Deterministic auto-layout for agent-built diagrams and the editor's Auto Layout.
export * from '@liveworkspace/element-model/auto-layout';
// The editor's Tidy Up profile (docs/specs/008-canvas/layout-cleanup.md): whether a style suits a tab.
export { tidyLayoutElements, tidyMindmapFits } from '@liveworkspace/element-model/auto-layout-tidy';
// The layout engine's gaps, which edit operations place and make room by.
export { LAYER_GAP, SIBLING_GAP } from '@liveworkspace/element-model/auto-layout-shared';
// The nodes a layout leaves loose swept into rows, and the room a container keeps round its members.
export { FRAME_PAD, FRAME_TOP, sweepEdgelessNodes } from './auto-layout-sweep';

// Authoring input shared by the MCP, the api and the CLI (docs/specs/015-api/mcp-server.md §4.7a):
// raw elements made safe, labels capped and boxes sized to them.
export * from './element-normalise';
export * from './label-box';
export * from './label-backdrop';
export { paperMarkBackdrops, withPaperLabelInks, withPaperMarkInks } from './paper-label-ink';
// Human-readable name for an element's kind ('Square', 'Table', 'Icon', ...),
// used by selection captions and any surface that names what's selected.
export * from './element-kind-label';
export * from './shape-hit';
export * from './shape-area';
export * from './indicator-placement';
export * from './arrow-rebind';
// What a save changed, merged over the stored tab by id (docs/specs/012-collaboration/collab-race-hardening.md).
export * from './tab-save-changes';
export * from './layer-operations';
// Tab-folder grouping + order normalization (docs/specs/006-design/tab-folders.md). One home
// shared by the tab-bar renderer, the client save path, and the
// server route so the contiguous-run invariant has a single
// implementation.
export * from './tab-folders';
