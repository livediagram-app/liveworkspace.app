// The element union (docs/specs/006-design/design-structure.md): every boxed kind plus the arrow,
// the cross-tab link any element carries, and the guards that ask what an element is or can hold.
// Re-exported from the package root (./index).
import type { ArrowElement } from './arrow-types';
import type { TabId, ElementId } from '@liveworkspace/model-core/basics';
import type { ScreenLink } from './page-link';
import type {
  ShapeElement,
  TextElement,
  TableElement,
  StickyElement,
  ImageElement,
  FreehandElement,
  PathElement,
  AnnotationElement,
  LinkCardElement,
  VideoElement,
} from './element-types';

// Another item of the product's own (a design, a site), its name cached on the element so the picker and badge show it
// without a round-trip. Each product stores the item's id in a field of its own and binds the exact shape as `L`; this is
// what every one has. `never` is an element that links to none, which every product's elements accept.
export type ItemLink = { kind: 'design' | 'site'; name: string };

// Cross-tab link on any element. `tab` jumps to another tab of the same item, `L` navigates to a different item
// entirely. Element-specific linking (jump-and-focus a specific element) is in the spec but not in the UI yet.
export type ElementLink<L = ItemLink> =
  | { kind: 'tab'; tabId: TabId }
  | { kind: 'element'; tabId: TabId; elementId: ElementId }
  | L
  // An external web address. Followed by opening in a new tab; stored
  // verbatim (the UI normalises a bare host to https:// on entry). Used
  // by both element links and per-cell table links (docs/specs/008-canvas/canvas-and-palette.md).
  | { kind: 'url'; url: string }
  // A screen of this tab, or the screen shown before, followed in Prototype mode
  // (docs/specs/007-editor/wireframe-pages.md "Clickable prototypes"; ./page-link).
  | ScreenLink;

// --- Element union ---------------------------------------------------------

export type BoxedElement<L = ItemLink> =
  | ShapeElement<L>
  | TextElement<L>
  | StickyElement<L>
  | ImageElement<L>
  | FreehandElement<L>
  | PathElement<L>
  | TableElement<L>
  | AnnotationElement<L>
  | LinkCardElement<L>
  | VideoElement<L>;
export type Element<L = ItemLink> = BoxedElement<L> | ArrowElement<L>;

export function isBoxed<E extends Element>(element: E): element is Exclude<E, { type: 'arrow' }> {
  return (
    element.type === 'shape' ||
    element.type === 'text' ||
    element.type === 'sticky' ||
    element.type === 'image' ||
    element.type === 'freehand' ||
    element.type === 'path' ||
    element.type === 'table' ||
    element.type === 'annotation' ||
    element.type === 'link-card' ||
    element.type === 'video'
  );
}
