// The rule a shortcut's form writes over one it made before: its name stays the person's own once they have changed it,
// and follows the new choice until then. Pure.

import type { ItemRuleBody } from '@liveworkspace/automations/item';

type Named = { id: string; name: string };

/** `make` builds the rule for a choice, given the rules whose names are taken; `was` is the choice it held before. */
export function changedRule<Choice>(
  existing: (Named & Pick<ItemRuleBody, 'chain'>) | null,
  was: Choice | null,
  next: Choice,
  rules: readonly Named[],
  make: (choice: Choice, rules: readonly Named[]) => ItemRuleBody,
): ItemRuleBody {
  const body = make(
    next,
    rules.filter((r) => r.id !== existing?.id),
  );
  if (!existing) return body;
  const given = was === null ? null : make(was, []).name;
  // Its own first name, with or without the number a taken one was given.
  const own =
    given !== null &&
    existing.name.startsWith(given) &&
    /^( \(?\d+\)?)?$/.test(existing.name.slice(given.length));
  return {
    ...body,
    name: own ? body.name : existing.name,
    ...(existing.chain === undefined ? {} : { chain: existing.chain }),
  };
}
