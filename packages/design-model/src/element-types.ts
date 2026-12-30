// The boxed elements' types (shape, text, table, sticky, image, freehand, path, annotation, link card, video), each
// family a module of its own. Pure types, re-exported through index.ts, generic over the link to another item of the
// product's own (ItemLink, ./element-union), which each product binds. Imports are type-only, so no runtime cycle.

export type { ChartLegendPosition, ShapeElement } from './shape-element-types';
export type {
  TextSizing,
  TextElement,
  TableCellStyle,
  TableElement,
  StickyElement,
} from './text-element-types';
export type {
  FreehandElement,
  PathHandleMode,
  PathPoint,
  PathNode,
  PathElement,
} from './drawn-element-types';
export type {
  ImageElement,
  AnnotationElement,
  LinkCardMeta,
  LinkCardElement,
  VideoElement,
} from './placed-element-types';
