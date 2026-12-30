// This product's boxed elements: the ones every document product stores (@liveworkspace/document-model/element-types),
// carrying this product's assigned action.
import type * as shared from '@liveworkspace/document-model/element-types';
import type { ElementAction } from './element-action';

export type ArticleNoteElement = shared.ArticleNoteElement<ElementAction>;
export type FreehandElement = shared.FreehandElement<ElementAction>;
export type ImageElement = shared.ImageElement<ElementAction>;
export type LinkCardElement = shared.LinkCardElement<ElementAction>;
export type ShapeElement = shared.ShapeElement<ElementAction>;
export type StickyElement = shared.StickyElement<ElementAction>;
export type TableElement = shared.TableElement<ElementAction>;
export type TextElement = shared.TextElement<ElementAction>;
export type VideoElement = shared.VideoElement<ElementAction>;
