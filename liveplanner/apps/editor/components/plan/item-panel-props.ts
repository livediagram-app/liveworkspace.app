// The item panel's props (ItemPanel.tsx, docs/specs/026-plan/plan-board.md "Working on a board"), apart so the panel
// stays one cohesive file; ItemPanel.tsx re-exports the type.
import type {
  BoardStatusTypes,
  Item,
  ItemFieldId,
  ItemFields,
  ItemFieldValue,
  ItemPatch,
  ItemPerson,
  ItemTypeDef,
  LabelUsesByField,
  LinkedGroup,
} from '@liveplanner/items';
import type { PlanContextValue } from './PlanContext';
import type { ItemOpenVia } from './item-trail';

export type ItemPanelProps = {
  item: Item;
  // The project's item types (docs/specs/026-plan/item-types.md).
  types: readonly ItemTypeDef[];
  // The card types the boards naming each status take: the Card Type picker offers the card's boards' types
  // (plan-board.md "The types it offers"). Absent: every type.
  statusTypes?: BoardStatusTypes;
  // The statuses this tab's boards use, by name, for the status picker.
  statuses: readonly { status: string; name: string }[];
  people: readonly ItemPerson[];
  // Each Labels field's labels with how many cards carry each (labelUsageByField): that field's menu.
  labels: LabelUsesByField;
  canEdit: boolean;
  // Archive, Trash and the type editor (ItemPanelMenu); absent: as canEdit.
  canRetire?: boolean;
  // Whether the save landed (false: refused), so a field can go back to what is saved.
  onSave: (field: string, value: ItemFieldValue | undefined) => void | Promise<boolean>;
  // Several fields in one write (the description and its formatting).
  onPatch: (patch: ItemPatch) => void;
  onType: (type: string) => void;
  // Switches the panel to another item (a card's parent, a child, a crumb), stepping the card trail.
  onOpenItem: (itemId: string, via: ItemOpenVia) => void;
  onTrash: () => void;
  onDuplicate: () => void;
  onFlag: () => void;
  // Archive the item, or restore an archived one (docs/specs/026-plan/items.md "Archive").
  onArchive: () => void;
  onClose: () => void;
  // Edit Card Type in the ⋯ menu: closes the panel and opens the card's type in the type editor.
  onEditType?: (() => void) | undefined;
  // Add to {Type} under a built-in value the card's type doesn't offer (plan-board.md "A built-in value its type doesn't
  // offer"): turns the field on for the type. Absent (a Participant, a Viewer), the row says so without it.
  onOfferField?: ((field: ItemFieldId) => void) | undefined;
  // Copy Card Link in the ⋯ menu (docs/specs/026-plan/plan-board.md "Its address"); absent, no row.
  onCopyLink?: (() => void) | undefined;
  // The cards opened before this one from inside the panel, ending on it (docs/specs/026-plan/plan-board.md
  // "Breadcrumb").
  trail: readonly Item[];
  // The cards linking here through a Card field, a group per field (docs/specs/026-plan/item-types.md "Card fields").
  linkedGroups?: readonly LinkedGroup[];
  // Make a new card of `typeId` already linked here through the group's field.
  // `start`: a card template's values, when New {Type} started the card from one, and `template` its id.
  onAddLinked?: (group: LinkedGroup, typeId: string, start?: ItemFields, template?: string) => void;
  // Link an existing card here through the group's field (docs/specs/026-plan/item-types.md "Link Existing"):
  // sets that card's field to this one; false: refused. `moved`: it linked to another card before.
  onLinkExisting?: (group: LinkedGroup, cardId: string, moved: boolean) => Promise<boolean>;
  // Each status's column name, for a child row's status.
  statusNames: ReadonlyMap<string, string>;
  // The card was just made by this person (openNewItem): its title is selected so typing names it.
  fresh?: boolean;
  // The Actions board's links (docs/specs/026-plan/linked-boards.md "On the board"): a linked card shows where its
  // action is and the way to it, and its assignee (the action's) reads only.
  linkedActions?: PlanContextValue['linkedActions'];
  // Maximise Card (docs/specs/026-plan/plan-board.md "Maximised"): this person's preference, and the way to change
  // it. Absent onMaximise, no button; a phone never maximises whatever `maximised` says.
  maximised?: boolean;
  onMaximise?: ((on: boolean) => void) | undefined;
};
