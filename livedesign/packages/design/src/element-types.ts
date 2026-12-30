// The elements of the shared model (@liveworkspace/design-model) as a design holds them: each links to another design
// by its id.
import type * as model from '@liveworkspace/design-model';
import type { ElementGrid as SharedElementGrid } from '@liveworkspace/element-model/element-grid';
import type { ElementIndex as SharedElementIndex } from '@liveworkspace/element-model/geometry';

/** A link to another design, its name cached so the picker and the badge show it without a round-trip. */
type DesignLink = { kind: 'design'; designId: string; name: string };

export type ShapeElement = model.ShapeElement<DesignLink>;
export type TextElement = model.TextElement<DesignLink>;
export type TableElement = model.TableElement<DesignLink>;
export type StickyElement = model.StickyElement<DesignLink>;
export type ImageElement = model.ImageElement<DesignLink>;
export type FreehandElement = model.FreehandElement<DesignLink>;
export type PathElement = model.PathElement<DesignLink>;
export type AnnotationElement = model.AnnotationElement<DesignLink>;
export type LinkCardElement = model.LinkCardElement<DesignLink>;
export type VideoElement = model.VideoElement<DesignLink>;
export type ArrowElement = model.ArrowElement<DesignLink>;
export type { PathNode, PathPoint } from '@liveworkspace/design-model/element-types';
export type TableCellStyle = model.TableCellStyle<DesignLink>;
export type ElementLink = model.ElementLink<DesignLink>;
export type BoxedElement = model.BoxedElement<DesignLink>;
export type Element = model.Element<DesignLink>;

export type ElementGrid = SharedElementGrid<Element>;
export type ElementIndex = SharedElementIndex<Element>;

// Does this element take a TYPED label — i.e. is dropping one an invitation
// to start writing? True for the paper-and-text kinds (sticky, shape, text,
// icon), false for the ones whose face is a picture or a control the user
// configures instead of writes: a sticker is artwork, so opening a text caret
// on it would offer to edit something that isn't its to edit.
const UNTYPED_SHAPES = new Set<string>([
  'sticker',
  // A tab window shows another tab (docs/specs/009-elements/tab-window.md); there is nothing to write on it.
  'tab-window',
  // An instance draws its main (docs/specs/009-elements/components.md); its text is changed through Overrides.
  'instance',
]);

export function takesTypedLabel(el: { type: string; shape?: string }): boolean {
  if (el.type === 'arrow') return false;
  if (el.type !== 'shape') return true;
  return !UNTYPED_SHAPES.has(el.shape ?? '');
}
