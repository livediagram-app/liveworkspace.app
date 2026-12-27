// A closed account's name off the people a plan's JSON holds by hashed id (docs/specs/026-plan/items.md "Created and
// Last Edited"): a card's Assignee and other Person fields, one person or several, a Time Spent field's people and its
// rows, and a Session tab's presenters. `hashes` are the person's `itemPersonId`s; each becomes the Deleted account
// person, once in a list. A Votes field's dots carry only the hashed id and no name, and stay.
import { isItemPerson } from '@liveplanner/items';
import { ANONYMISED_ITEM_PERSON } from '../db/items';

const { id: GONE, name, color } = ANONYMISED_ITEM_PERSON;

export function anonymisePeopleText(
  text: string,
  hashes: readonly string[],
): { value: string; changed: boolean } {
  const same = { value: text, changed: false };
  if (!hashes.some((h) => text.includes(h))) return same;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return same;
  }
  const theirs = new Set(hashes);
  let changed = false;
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) {
      const out = node.map(walk);
      // Two of their ids (an account's and its guest's) in one list are one Deleted account.
      const first = out.indexOf(ANONYMISED_ITEM_PERSON);
      return out.filter((v, i) => v !== ANONYMISED_ITEM_PERSON || i === first);
    }
    if (typeof node !== 'object' || node === null) return node;
    if (isItemPerson(node) && theirs.has(node.id)) {
      changed = true;
      return ANONYMISED_ITEM_PERSON;
    }
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(node)) {
      if (key === 'by' && typeof child === 'string' && theirs.has(child)) {
        changed = true;
        out[key] = GONE;
      } else if (theirs.has(key) && typeof child === 'object' && child !== null) {
        changed = true;
        out[GONE] = { name, color };
      } else out[key] = walk(child);
    }
    return out;
  };
  const value = walk(parsed);
  return changed ? { value: JSON.stringify(value), changed } : same;
}
