// What a document product binds into the shared edit engine (docs/specs/024-agents/blueprints/edit-operations.md in
// each): its own fields and validators, what its containers and pages do, its templates and its command's name.
import type { Element, ElementId, Tab } from '@liveworkspace/document-model';
import type { TextRoomBox } from '@liveworkspace/element-model/text-fit';
import type { EditRejection } from '../wire';

// A tab with what a product's page model reads of it: the shared tab leaves pages to the products.
export type PagedTab = Tab & { pages?: unknown; pageOrientation?: unknown };

export type EditRules = {
  // The product's command, in a hint that names it (`<app> schema <kind>`).
  app: string;
  // Every stored field of every element type, the product's own among them.
  fieldNames: Readonly<Record<Element['type'], readonly string[]>>;
  // A shape kind's own fields besides the shared ones.
  shapeKindFields?: (kind: string) => readonly string[];
  // What one of the product's own fields takes, when `value` is not it.
  ownFieldTakes?: (key: string, value: unknown) => string | null;
  elementValidationIssue(el: unknown): { field: string; rule: string } | null;
  isValidTab(tab: unknown): boolean;
  // What removing `el` takes with it as a container, in element order; absent, a container goes alone.
  heldWith?: (el: Element, elements: readonly Element[]) => ElementId[];
  // The boxes a text keeps to when longer words are written in it.
  textRoomOf(tab: PagedTab, elements: readonly Element[]): readonly TextRoomBox[];
  // The product's own refusal of what a valid changeset would leave.
  refusalOf?: (before: Tab, next: PagedTab) => EditRejection | null;
};

// The templates a replace builds from; `Kind` is the product's template kind.
export type ReplaceRules<Kind extends string = string> = {
  resolveTemplate(name: string): Kind | null;
  closestTemplatesHint(name: string): string;
  validTemplateKinds(): string;
  buildTemplateTab(tabId: string, name: string, kind: Kind, themeId?: string): Tab;
  templateOntoTab(tab: Tab, kind: Kind, themeId?: string): Tab;
  // What a new tab of raw elements holds besides them.
  newTabContent?: () => object;
};
