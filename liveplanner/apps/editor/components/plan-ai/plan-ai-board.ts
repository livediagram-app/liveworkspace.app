// Plan AI's changes to a board (docs/specs/026-plan/plan-ai.md "On a board"): change_items's add, set, move and delete,
// each named as an agent names it (plan-agents.md "Naming things as people do") and resolved against the board and the
// cards as they are, then made through the editor's own card writes: the new cards as one write, the moves as one, the
// changes as one and the Trash as one, each one undo step. The first change that can't be made stops the rest and says
// why; the ones before it are made. A field goes on the card type before its values (plan-ai.md "A field goes on the
// card type first", Work Tracker 1616): add_field, and a built-in field a set or add names that its type lacks, change
// the turn's card types first, saved as one write before the cards'. Pure but for `actions`.
import {
  applyCardTypeChanges,
  boardAddTypes,
  builtInFieldNamed,
  builtInsNotOffered,
  BUILT_IN_FIELD_NAMES,
  notOfferedWords,
  statusKey,
  typesOf,
  withInheritance,
  isTrashed,
  itemTitle,
  missingRequiredFields,
  requiredFieldsMessage,
  resolveFields,
  resolveItem,
  resolveStatus,
  resolveType,
  typeAllowsStatus,
  typeIn,
  validateFields,
  cardRefOrKey,
  type Item,
  type ItemCreate,
  type ItemFields,
  type ItemMoveOf,
  type ItemPatchOf,
  type ItemTypeDef,
  type PlanAiChange,
  type PlanBoardSetup,
  type CardTypeChange,
  type ItemTypeCatalogue,
} from '@liveplanner/items';
import { moveToColumns } from '@/components/plan/board-selection';
import { forPeople, type PlanAiApplied, type PlanAiLine } from './plan-ai-lines';

export type BoardActions = {
  addItems?: ((creates: readonly ItemCreate[]) => Promise<boolean>) | undefined;
  moveItems?: ((moves: readonly ItemMoveOf[]) => void) | undefined;
  patchItems?: ((patches: readonly ItemPatchOf[]) => void) | undefined;
  trashItems: (itemIds: readonly string[]) => number;
  // The plan's card types as stored and their one write: an Editor's alone. Absent, a change that needs a card type
  // changed stops and says an Editor can.
  catalogue?: ItemTypeCatalogue | null | undefined;
  saveCatalogue?: ((next: ItemTypeCatalogue) => void) | undefined;
};

class Stop extends Error {}

const must = <T extends { ok: boolean; message?: string }>(named: T): Extract<T, { ok: true }> => {
  if (!named.ok) throw new Stop(named.message ?? 'That couldn’t be read.');
  return named as Extract<T, { ok: true }>;
};

const str = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim() : undefined;

// A name the model gave, as text (a number names a card too).
const text = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';

const fieldsIn = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

// A value its field refused, named by the field's label where it has one.
const unfit = (type: ItemTypeDef, field: string | undefined): string => {
  const label = type.custom?.find((f) => f.id === field)?.label ?? field;
  return label ? `That value doesn’t fit the field “${label}”.` : 'A value doesn’t fit its field.';
};

/** Resolves `changes` against the board and its cards, then makes them through `actions`. */
export async function applyBoardChanges(input: {
  setup: PlanBoardSetup;
  items: ReadonlyMap<string, Item>;
  types: readonly ItemTypeDef[];
  // The plan's states, in order (usePlanStatusNames): the columns an All Cards board's adds and moves name.
  statusNames?: ReadonlyMap<string, string> | undefined;
  changes: readonly PlanAiChange[];
  actions: BoardActions;
}): Promise<PlanAiApplied> {
  const { setup, changes, actions } = input;
  let types = input.types;
  const live = [...input.items.values()].filter((i) => !isTrashed(i));
  // An All Cards or Archive board's one column names no state, so it is never written to a card (plan-ai.md "On a
  // board"): an All Cards board names the plan's states, an Archive board none.
  const columns = moveToColumns(setup, input.statusNames ?? new Map());
  const statuses = columns.map((c) => ({ status: c.status, name: c.name }));
  const noArchive = () => {
    if (setup.archive)
      throw new Stop('An Archive board takes no new or moved cards: archive a card from its menu.');
  };
  const naming = { statuses, items: live };
  // The board's types as the turn's card type changes leave them.
  const taken = () => boardAddTypes(setup, types);
  // The catalogue the turn's card type changes are made on, saved once when any were.
  let catalogue = actions.catalogue ?? null;
  let typesChanged = false;
  const creates: ItemCreate[] = [];
  const moves: ItemMoveOf[] = [];
  const patches: ItemPatchOf[] = [];
  const trashed: string[] = [];
  const lines: PlanAiLine[] = [];
  const refOf = (item: Item) => `${cardRefOrKey(item, types)} ${itemTitle(item)}`.trim();

  // Card type changes made on the turn's catalogue, each later change reading the types as they now are.
  const changeTypes = (made: readonly CardTypeChange[]) => {
    const r = applyCardTypeChanges(catalogue, made, statuses, live);
    if (!r.ok) throw new Stop(r.message);
    catalogue = r.catalogue;
    types = withInheritance(typesOf(catalogue));
    typesChanged = true;
  };
  // A card's type with the built-in fields `fields` names turned on (a set or an add naming Priority on a type without
  // it), its line said first; an Editor's alone.
  const offering = (type: ItemTypeDef, fields: Readonly<Record<string, unknown>>): ItemTypeDef => {
    const missing = builtInsNotOffered(fields, type);
    if (missing.length === 0) return type;
    if (!actions.saveCatalogue)
      throw new Stop(
        `${notOfferedWords(type, missing)}: an Editor can add ${missing.length === 1 ? 'it' : 'them'} in Card Types.`,
      );
    changeTypes([{ op: 'set', type: type.id, addFields: missing }]);
    lines.push({
      text: `Added the field ${missing.map((id) => BUILT_IN_FIELD_NAMES[id]).join(', ')} to ${type.label} cards`,
      ok: true,
    });
    return typeIn(types, type.id);
  };
  // add_field: a built-in field turned on, else a custom field of its kind, on the type named or on each type the board
  // takes that lacks it.
  const addField = (c: PlanAiChange): string => {
    const name = str(c['name']) ?? str(c['field']);
    if (!name) throw new Stop('Say which field to add.');
    const named = str(c['type']);
    const targets = named ? [must(resolveType(named, taken())).type] : taken();
    if (targets.length === 0)
      throw new Stop('This board takes no card type yet: add one in Card Types.');
    const builtIn = builtInFieldNamed(name);
    const label = builtIn ? BUILT_IN_FIELD_NAMES[builtIn] : name;
    const lacking = targets.filter((t) =>
      builtIn
        ? !t.fields.includes(builtIn)
        : !(t.custom ?? []).some((f) => statusKey(f.label) === statusKey(name)),
    );
    const which = (ts: readonly ItemTypeDef[]) => ts.map((t) => t.label).join(', ');
    if (lacking.length === 0) return `${which(targets)} cards already have ${label}`;
    if (!actions.saveCatalogue) throw new Stop('Only an Editor can change card types.');
    const options = Array.isArray(c['options'])
      ? c['options'].filter((o): o is string => typeof o === 'string')
      : undefined;
    changeTypes(
      lacking.map((t): CardTypeChange =>
        builtIn
          ? { op: 'set', type: t.id, addFields: [builtIn] }
          : {
              op: 'set',
              type: t.id,
              addCustom: [
                { name, kind: str(c['kind']) ?? 'text', ...(options ? { options } : {}) },
              ],
            },
      ),
    );
    return `Added the field ${label} to ${which(lacking)} cards`;
  };

  const resolve = (c: PlanAiChange): string => {
    switch (c.op) {
      case 'add': {
        noArchive();
        const named = str(c['type']);
        const asked = named ? must(resolveType(named, taken())).type : taken()[0];
        if (!asked) throw new Stop('This board takes no card type yet: add one in Card Types.');
        const given = must(resolveFields(fieldsIn(c['fields']), asked, naming));
        const type = offering(asked, given.fields);
        const wanted = str(c['status']);
        const status = wanted
          ? must(resolveStatus(wanted, statuses)).status
          : (columns.find((col) => typeAllowsStatus(type, col.status))?.status ??
            columns[0]?.status);
        // An All Cards board with no state to name makes the card with none (its No status row).
        if (!status && !setup.allCards)
          throw new Stop('This board has no column to put a card in.');
        const { fields } = given;
        const title = str(c['title']) ?? str(fields['title']) ?? type.newTitle ?? 'New card';
        const all: ItemFields = { ...(fields as ItemFields), title };
        const valid = validateFields(all, 'create');
        if (!valid.ok) throw new Stop(unfit(type, valid.field));
        const missing = missingRequiredFields(type, valid.fields);
        if (missing.length) throw new Stop(`${requiredFieldsMessage(type, missing)}.`);
        creates.push({
          type: type.id,
          fields: valid.fields,
          ...(status ? { place: { status } } : {}),
        });
        return `Added “${title}”`;
      }
      case 'set': {
        const { item } = must(resolveItem(text(c['item']), live));
        const was = typeIn(types, item.type);
        const { fields, clear = [] } = must(resolveFields(fieldsIn(c['fields']), was, naming));
        const type = offering(was, fields);
        const cleared = Array.isArray(c['clear'])
          ? c['clear'].flatMap((name) => {
              const key = Object.keys(
                must(resolveFields({ [String(name)]: null }, type, naming)).fields,
              );
              return key.length ? key : [];
            })
          : [];
        const set = fields as ItemFields;
        const valid = validateFields(set, 'patch');
        if (!valid.ok) throw new Stop(unfit(type, valid.field));
        patches.push({
          id: item.id,
          patch: {
            ...(Object.keys(valid.fields).length ? { set: valid.fields } : {}),
            ...(clear.length + cleared.length ? { clear: [...clear, ...cleared] } : {}),
          },
        });
        return `Changed ${refOf(item)}`;
      }
      case 'move': {
        noArchive();
        const { item } = must(resolveItem(text(c['item']), live));
        const { status, name } = must(resolveStatus(text(c['status']), statuses));
        moves.push({ id: item.id, move: { status } });
        return `Moved ${refOf(item)} to ${name}`;
      }
      case 'add_field':
        return addField(c);
      case 'delete': {
        const { item } = must(resolveItem(text(c['item']), live));
        trashed.push(item.id);
        return `Put ${refOf(item)} in the Trash`;
      }
      default:
        throw new Stop(`A board can’t take “${c.op}”.`);
    }
  };

  for (const change of changes) {
    try {
      lines.push({ text: resolve(change), ok: true });
    } catch (e) {
      if (!(e instanceof Stop)) throw e;
      lines.push({ text: forPeople(e.message), ok: false });
      break;
    }
  }

  let steps = 0;
  // The card types first, so the cards' values land in fields their types have.
  if (typesChanged && catalogue && actions.saveCatalogue) {
    actions.saveCatalogue(catalogue);
    steps++;
  }
  if (creates.length && actions.addItems) {
    const made = await actions.addItems(creates);
    if (made) steps++;
    else lines.push({ text: 'The new cards couldn’t be made.', ok: false });
  }
  if (moves.length && actions.moveItems) {
    actions.moveItems(moves);
    steps++;
  }
  if (patches.length && actions.patchItems) {
    actions.patchItems(patches);
    steps++;
  }
  if (trashed.length && actions.trashItems(trashed) > 0) steps++;
  return { lines, steps };
}
