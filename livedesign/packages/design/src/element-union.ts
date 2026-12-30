// The guards that ask what an element is or can hold (docs/specs/006-design/design-structure.md), over the shared
// union (./element-types), and the shared live operations bound to it.
import { isSelfDrawingShape } from '@liveworkspace/element-model/data-shapes';
import { createElementOps } from '@liveworkspace/element-model/element-ops';
import type * as model from '@liveworkspace/design-model';
import * as checks from '@liveworkspace/design-model/validate';
import type { Element } from './element-types';
import type { Tab } from './tab-type';

export { isBoxed } from '@liveworkspace/design-model/element-union';
export type { BoxedElement, Element, ElementLink } from './element-types';

export type ElementOp = model.ElementOp<Element>;
export type RoomElementOp = model.RoomElementOp<Element>;
export const { applyElementOp, applyRoomElementOp, applyElementOps, invertElementOps } =
  createElementOps<Element>();

export const isValidElement = checks.isValidElement as (el: unknown) => el is Element;
export const isValidTab = checks.isValidTab as (tab: unknown) => tab is Tab;

// True when the element carries a non-empty text label: the plain-text
// `label` every labelable kind mirrors (shape / text / sticky / freehand /
// link-card and arrows). Drives the selection toolbar's "Edit Text" button,
// which only appears once an element actually has text to edit. Tables
// (per-cell `cells`), images (`alt`), and annotations (`note`) carry no
// single `label`, so this reads false for them: matching the inline label
// editor, which targets `label`-bearing elements only.
export function elementHasText(element: Element): boolean {
  const label = (element as { label?: string }).label;
  return typeof label === 'string' && label.trim().length > 0;
}

// True when the element KIND can carry the plain-text `label`: whether or
// not one is set yet. Shapes qualify except the self-drawing data shapes
// (progress / rail / rating / charts), which the inline editor refuses;
// text / sticky / freehand / arrows all edit `label` too. A link-card is
// deliberately OUT: its view renders link metadata, never `label`, and its
// double-click opens the link picker (docs/specs/009-elements/link-cards.md): an Add-text button there
// entered an edit state with no editor on screen.
// Drives the selection toolbar's "Edit Text" / "Add Text" button, which
// shows on every text-capable element (an empty one included, so the
// affordance teaches that text can be added).
export function elementSupportsText(element: Element): boolean {
  if (element.type === 'shape') return !isSelfDrawingShape(element.shape);
  return (
    element.type === 'text' ||
    element.type === 'sticky' ||
    element.type === 'freehand' ||
    element.type === 'arrow'
  );
}
