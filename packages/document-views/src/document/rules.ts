// What a document product binds into the shared views (docs/specs/024-agents/blueprints/document-views.md in each): how
// it reads a stored tab's pages, its `pages` view, and the attributes only its own elements have.
import type { Element, Tab } from '@liveworkspace/document-model';
import type { ViewResult } from '../budget';
import type { ViewDoor } from '../tab-views';
import type { ViewAttribute } from '../view-attribute';
import type { ViewModel } from './model';

// A page as the views name it; a page with no kind is an infographic page.
export type ViewPage = { id: string; name?: string; kind?: string };
// A tab with what a product's page model reads of it: the shared tab leaves pages to the products.
export type PagedTab = Tab & { pages?: unknown; pageOrientation?: unknown; pageDesign?: unknown };

export type DocumentViewRules = {
  pagesOf(tab: PagedTab): readonly ViewPage[];
  pagesView(model: ViewModel, options: { budget?: number; door?: ViewDoor }): ViewResult<unknown>;
  // Attributes of the product's own fields: those every line prints after the icon, with the fields the diff takes them
  // to speak for, and those printed after the style keys.
  attributesOf?: (el: Element) => ViewAttribute[];
  attributeFields?: readonly string[];
  styleAttributesOf?: (el: Element) => ViewAttribute[];
  // The product's name in a selection reference (its CLI's command too), and the most refs one lists.
  app: string;
  selectionMaxRefs: number;
};
