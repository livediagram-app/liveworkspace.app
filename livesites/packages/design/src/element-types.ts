// The elements of the shared model (@liveworkspace/design-model) as a site's tabs hold them: each links to another
// site by its id. The components, checks and live operations over them are bound here too.
import * as model from '@liveworkspace/design-model';
import { createElementOps } from '@liveworkspace/element-model/element-ops';
import type { ElementGrid as SharedElementGrid } from '@liveworkspace/element-model/element-grid';
import type { ElementIndex as SharedElementIndex } from '@liveworkspace/element-model/geometry';
import { isSectionThreadHost } from './site/section-threads';
import type { Tab } from './tab-type';

/** A link to another site, its name cached so the picker and the badge show it without a round-trip. */
type SiteLink = { kind: 'site'; siteId: string; name: string };

export type ShapeElement = model.ShapeElement<SiteLink>;
export type TextElement = model.TextElement<SiteLink>;
export type TableCellStyle = model.TableCellStyle<SiteLink>;
export type TableElement = model.TableElement<SiteLink>;
export type StickyElement = model.StickyElement<SiteLink>;
export type ImageElement = model.ImageElement<SiteLink>;
export type FreehandElement = model.FreehandElement<SiteLink>;
export type PathElement = model.PathElement<SiteLink>;
export type AnnotationElement = model.AnnotationElement<SiteLink>;
export type LinkCardElement = model.LinkCardElement<SiteLink>;
export type VideoElement = model.VideoElement<SiteLink>;
export type ArrowElement = model.ArrowElement<SiteLink>;
export type ElementLink = model.ElementLink<SiteLink>;
export type BoxedElement = model.BoxedElement<SiteLink>;
export type Element = model.Element<SiteLink>;

export type ElementGrid = SharedElementGrid<Element>;
export type ElementIndex = SharedElementIndex<Element>;

export type CanvasComponent = model.CanvasComponent<Element>;
export type ComponentLibrary = model.ComponentLibrary<Element>;
export type ComponentLookup = model.ComponentLookup<Element>;
export type InstanceElement = model.InstanceElement<ShapeElement>;

export type ElementOp = model.ElementOp<Element>;
export type RoomElementOp = model.RoomElementOp<Element>;
export const { applyElementOp, applyRoomElementOp, applyElementOps, invertElementOps } =
  createElementOps<Element>();

export const isValidElement = model.isValidElement as (el: unknown) => el is Element;
export const isValidTab = model.isValidTab as (tab: unknown) => tab is Tab;
export const isValidCanvasComponent = model.isValidCanvasComponent as (
  v: unknown,
) => v is CanvasComponent;

// A section's comment thread host (docs/specs/030-site/section-comments.md) is live as a whole, so no undo takes a
// conversation away.
export const graftLiveTabState = model.createLiveTabGraft({
  isLive: (el) => isSectionThreadHost(el as Element),
});
