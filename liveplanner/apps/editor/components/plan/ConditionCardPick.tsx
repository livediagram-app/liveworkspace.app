'use client';

// A card condition's card (docs/specs/026-plan/card-conditions.md "Conditions"): the card picked, or Pick a Card, over
// the shared card picker with its search, so every live card of the field's types can be found however many the plan
// holds. A card in the Trash, or gone, is never offered, and one the condition still names says so.
import { useMemo, useState } from 'react';
import {
  isTrashed,
  itemTitle,
  linkTypesOf,
  type CustomFieldDef,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { Button } from '@liveplanner/ui';
import { CardPickerDialog } from './CardPickerDialog';
import { byNewestChange, pickCardOf, useCardPickerSearch, type PickCard } from './card-picker';

const NO_TYPES: readonly ItemTypeDef[] = [];

/** The cards a condition on `field` can name: live, of the field's types, newest change first. */
export function conditionCards(
  field: CustomFieldDef | undefined,
  cards: ReadonlyMap<string, Item> | undefined,
  types: readonly ItemTypeDef[] = NO_TYPES,
): PickCard[] {
  // Another plan's cards are none of this plan's (item-types.md "Card fields across plans"): Is Empty only.
  if (field?.linkPlan) return [];
  const of = new Set(field ? linkTypesOf(field) : []);
  return [...(cards?.values() ?? [])]
    .filter((c) => !isTrashed(c) && (of.size === 0 || of.has(c.type)))
    .map((c) => pickCardOf(c, types))
    .sort(byNewestChange);
}

export function ConditionCardPick({
  field,
  value,
  cards,
  types,
  invalid,
  hintId,
  readOnly,
  onPick,
}: {
  field: CustomFieldDef | undefined;
  // The picked card's id; '' for none yet.
  value: string;
  cards: ReadonlyMap<string, Item> | undefined;
  types: readonly ItemTypeDef[] | undefined;
  invalid: boolean;
  hintId: string | undefined;
  readOnly: boolean | undefined;
  onPick: (cardId: string) => void;
}) {
  const [picking, setPicking] = useState(false);
  const held = value ? cards?.get(value) : undefined;
  const name = !value
    ? 'Pick a Card'
    : held
      ? `${itemTitle(held) || 'Untitled'}${isTrashed(held) ? ' (in the Trash)' : ''}`
      : 'A card no longer here';
  return (
    <>
      <Button
        variant="secondary"
        size="xs"
        className="min-w-0 max-w-full sm:max-w-[16rem]"
        aria-label={value ? `Card: ${name}. Change` : name}
        aria-describedby={hintId}
        aria-haspopup="dialog"
        aria-invalid={invalid || undefined}
        disabled={readOnly}
        onClick={() => setPicking(true)}
      >
        <span className="truncate">{name}</span>
      </Button>
      {picking ? (
        <CardPick
          field={field}
          cards={cards}
          types={types}
          onPick={(id) => {
            setPicking(false);
            onPick(id);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </>
  );
}

// The dialog, its rows worked out only while it is open.
function CardPick({
  field,
  cards,
  types,
  onPick,
  onClose,
}: {
  field: CustomFieldDef | undefined;
  cards: ReadonlyMap<string, Item> | undefined;
  types: readonly ItemTypeDef[] | undefined;
  onPick: (cardId: string) => void;
  onClose: () => void;
}) {
  const rows = useMemo(() => conditionCards(field, cards, types), [field, cards, types]);
  const picker = useCardPickerSearch(rows);
  return (
    <CardPickerDialog
      title="Pick a Card"
      help="planCardTypes"
      description="The card the condition looks for."
      cards={picker.shown}
      query={picker.query}
      onQuery={picker.setQuery}
      listLabel="Cards in this plan"
      emptyText="This plan has no cards for this field yet."
      showType={(types?.length ?? 0) > 1}
      onPick={(card) => onPick(card.itemId)}
      onClose={onClose}
    />
  );
}
