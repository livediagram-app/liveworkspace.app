// The model livesites draws with: the shared design model (@liveworkspace/design-model), bound to a site's elements,
// pages and stored tabs, with what only a site has. See docs/specs/006-site/site-structure.md and
// docs/specs/008-canvas/canvas-and-palette.md.
export * from '@liveworkspace/design-model';
export type {
  AnnotationElement,
  ArrowElement,
  BoxedElement,
  CanvasComponent,
  ComponentLibrary,
  ComponentLookup,
  Element,
  ElementGrid,
  ElementIndex,
  ElementLink,
  ElementOp,
  FreehandElement,
  ImageElement,
  InstanceElement,
  LinkCardElement,
  PathElement,
  RoomElementOp,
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
  graftLiveTabState,
  invertElementOps,
  isValidCanvasComponent,
  isValidElement,
  isValidTab,
} from './element-types';
export type { Tab } from './tab-type';
export {
  PAGE_SIZES,
  layOutPages,
  pageDimensions,
  pageHasOrientation,
  pageInkFor,
  pageKindOf,
  pageLabel,
  pageSizeLabel,
  pagesInkFor,
  pagesOf,
  tabWithTheme,
  textGroundOf,
  withPageBackgroundsFollowingTheme,
  withPageInkFor,
  withPages,
  type LaidOutPage,
  type Page,
  type PageKind,
  type PageSizeId,
} from './page';
export * from './page-named';
export {
  laidOutPagesOf,
  renderElementsToSvg,
  renderPageToSvg,
  renderPagesToSvg,
} from './svg-render';
export {
  downgradeLinks,
  migrateIncomingElements,
  migrateIncomingTab,
  migrateStoredTab,
  upgradeLegacyLinks,
} from './stored-tab';
export * from './youtube';
export * from './drawn-count';
export * from './tab-stats';
// The whole-site `livesites.site` envelope and the per-tab JSON and Markdown export (the editor and the CLI's pull
// files).
export * from './site-envelope';
export * from './export-tab-text';
// What a save changed, merged over the stored tab by id (docs/specs/012-collaboration/collab-race-hardening.md).
export * from './tab-save-changes';
