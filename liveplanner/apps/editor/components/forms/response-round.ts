// The survey round a form response's card is in, by name (docs/specs/030-forms/forms.md "Which round a response is in"):
// the form's own name for it while its Form tab is loaded, "Round <n>" from the card alone otherwise, and nothing for a
// card of a form in no rounds. Pure.
import {
  FROM_FORM_FIELD,
  ROUND_FIELD,
  defaultRoundName,
  readForm,
  readFromForm,
  roundOfCard,
} from '@liveplanner/forms';
import type { Item } from '@liveplanner/items';
import type { Tab } from '@liveplanner/project';

export function responseRoundName(
  item: Pick<Item, 'fields'>,
  tabs: readonly Pick<Tab, 'id' | 'form'>[] | undefined,
): string | undefined {
  const from = readFromForm(item.fields[FROM_FORM_FIELD]);
  if (!from) return undefined;
  const kept = item.fields[ROUND_FIELD];
  const rounds = readForm(tabs?.find((t) => t.id === from.tabId)?.form)?.rounds;
  if (!rounds) return typeof kept === 'number' ? defaultRoundName(kept) : undefined;
  const number = roundOfCard(kept, rounds.length);
  return number === null ? undefined : rounds[number - 1]!.name;
}
