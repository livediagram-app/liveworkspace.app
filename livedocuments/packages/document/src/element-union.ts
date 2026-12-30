// The element union over this product's elements (docs/specs/006-document/document-structure.md). The guards are the
// shared ones (@liveworkspace/document-model/element-union), narrowing to this product's types.
import { isBoxed as isDocumentBoxed } from '@liveworkspace/document-model/element-union';
import type { ArrowElement } from '@liveworkspace/document-model/arrow-types';
import type {
  ArticleNoteElement,
  FreehandElement,
  ImageElement,
  LinkCardElement,
  StickyElement,
  VideoElement,
} from '@liveworkspace/document-model/element-types';
import type { ShapeElement, TableElement, TextElement } from './element-types';

export type BoxedElement =
  | ShapeElement
  | TextElement
  | StickyElement
  | ImageElement
  | FreehandElement
  | TableElement
  | ArticleNoteElement
  | LinkCardElement
  | VideoElement;
export type Element = BoxedElement | ArrowElement;

export const isBoxed: (element: Element) => element is BoxedElement = isDocumentBoxed;
