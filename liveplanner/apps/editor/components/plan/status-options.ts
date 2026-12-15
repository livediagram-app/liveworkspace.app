// The columns a card may move to (docs/specs/026-plan/item-types.md "The statuses a type uses"): the Details Status
// picker and the phone header's status pill (plan-board.md "status pill") list the same ones, the same way.
import {
  entryRefusalText,
  typeAllowsStatus,
  typeStatusesOf,
  unmetEntryConditions,
  type ItemFields,
  type ItemTypeDef,
  type StatusPhase,
} from '@liveplanner/items';
import { PHASE_COLOURS } from '@liveplanner/plan-art';

// `blocked`: the card misses the state's Entry Rules (docs/specs/026-plan/card-conditions.md), in words.
export type StatusOption = { status: string; name: string; excluded?: true; blocked?: string };

// Only the statuses this card type uses, in its order, the same on every tab; a card already in one it leaves out
// shows it last, marked, and can move out of it but never back in. Given the card's `fields`, a state whose Entry
// Rules it misses says why (never the one it is in).
export function statusOptionsOf(
  type: ItemTypeDef,
  statuses: readonly { status: string; name: string }[],
  status: string,
  fields?: Readonly<ItemFields>,
): StatusOption[] {
  const byId = new Map(statuses.map((s) => [s.status, s]));
  const nameOf = (id: string) => byId.get(id)?.name;
  const options: StatusOption[] = typeStatusesOf(type, byId.keys()).flatMap((id) => {
    const s = byId.get(id);
    if (!s) return [];
    const unmet = fields && id !== status ? unmetEntryConditions(type, id, fields) : [];
    return [
      unmet.length
        ? {
            status: s.status,
            name: s.name,
            blocked: entryRefusalText(type, unmet, s.name, { status: nameOf }),
          }
        : { status: s.status, name: s.name },
    ];
  });
  const current = byId.get(status);
  if (current && !typeAllowsStatus(type, status))
    options.push({
      status: current.status,
      name: `${current.name} (not used by ${type.label})`,
      excluded: true,
    });
  return options;
}

// What a blocked state still needs, from its refusal: "POC Needed is ticked".
export const blockedNeeds = (blocked: string): string =>
  blocked.split(' until ').slice(1).join(' until ') || blocked;

// The pill's sheet: the open columns, then the done ones (a board's done columns: Done, Cancelled) in a group of their
// own, so a thumb never lands on one by accident.
export function statusPillGroups(
  options: readonly StatusOption[],
  phases: ReadonlyMap<string, StatusPhase>,
): { open: StatusOption[]; done: StatusOption[] } {
  const open: StatusOption[] = [];
  const done: StatusOption[] = [];
  for (const o of options) (phases.get(o.status) === 'done' ? done : open).push(o);
  return { open, done };
}

// A column's dot: the colour the first board naming the status gives its column, else its stage's colour.
export function statusDotColour(
  status: string,
  boards: readonly { colours?: ReadonlyMap<string, string> }[],
  phases: ReadonlyMap<string, StatusPhase>,
): string {
  for (const b of boards) {
    const c = b.colours?.get(status);
    if (c) return c;
  }
  return PHASE_COLOURS[phases.get(status) ?? 'todo'];
}
