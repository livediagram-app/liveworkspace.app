// The element union (docs/specs/006-site/site-structure.md): every boxed kind plus the arrow,
// the cross-tab link any element carries, and the guards that ask what an element is or can hold.
// Re-exported from the package root (./index).
// Value import from the data-shapes LEAF module (it imports only types from
// the package root, so no cycle at runtime): elementSupportsText excludes the
// self-drawing data shapes the same way the inline editor does.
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

// Cross-tab link on any element. `tab` jumps to another tab on the same
// design; `design` navigates to a different design entirely (with
// the site's name cached on the element so the picker / badge can
// show it without a round-trip). Element-specific linking
// (jump-and-focus a specific element) is in the spec but not in the
// UI yet.
export type ElementLink =
  | { kind: 'tab'; tabId: TabId }
  | { kind: 'element'; tabId: TabId; elementId: ElementId }
  | { kind: 'site'; siteId: string; name: string }
  // An external web address. Followed by opening in a new tab; stored
  // verbatim (the UI normalises a bare host to https:// on entry). Used
  // by both element links and per-cell table links (docs/specs/008-canvas/canvas-and-palette.md).
  | { kind: 'url'; url: string }
  // A screen of this tab, or the screen shown before, followed in Prototype mode
  // (docs/specs/007-editor/wireframe-pages.md "Clickable prototypes"; ./page-link).
  | ScreenLink;

// --- Element union ---------------------------------------------------------

export type BoxedElement =
  | ShapeElement
  | TextElement
  | StickyElement
  | ImageElement
  | FreehandElement
  | PathElement
  | TableElement
  | AnnotationElement
  | LinkCardElement
  | VideoElement;
export type Element = BoxedElement | ArrowElement;

export function isBoxed(element: Element): element is BoxedElement {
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
