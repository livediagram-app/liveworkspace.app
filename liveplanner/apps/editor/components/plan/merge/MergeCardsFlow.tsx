'use client';

// Merge Into… (docs/specs/026-plan/items.md "Where it starts"): the card picker naming the card to keep, then the
// merge view on the pair. Drawn by PlanSheetsHost while a merge is being set up; either card gone closes it.
import { useEffect, useMemo } from 'react';
import { cardRefOrKey, isArchived, isTrashed } from '@liveplanner/items';
import type { PlanSlice } from '@/hooks/plan/usePlanSlice';
import { CardPickerDialog, type CardPickerRow } from '../CardPickerDialog';
import { byNewestChange, pickCardOf, useCardPickerSearch } from '../card-picker';
import { MergeCardsDialog } from './MergeCardsDialog';
import { mergeIntoHeroArt } from './MergeHeroArt';

export const MERGE_PICKER_TITLE = 'Merge Into…';
// One line under the title: the band never grows.
export const mergePickerText = (fromRef: string) =>
  `Pick the card to keep; ${fromRef} goes to the Trash.`;

function MergeIntoPicker({ plan }: { plan: PlanSlice }) {
  const ctx = plan.context;
  const from = plan.merging?.from;
  const fromItem = from ? ctx.items.get(from) : undefined;
  const fromRef = fromItem ? cardRefOrKey(fromItem, ctx.types) : '';
  const cards = useMemo<CardPickerRow[]>(() => {
    const out: CardPickerRow[] = [];
    for (const item of ctx.items.values()) {
      if (item.id === from || isTrashed(item) || isArchived(item)) continue;
      const holder = ctx.cardLocks?.get(item.id)?.[0];
      out.push({
        ...pickCardOf(item, ctx.types),
        ...(holder ? { note: `${holder.name} is editing it`, disabled: true } : {}),
      });
    }
    return out.sort(byNewestChange);
  }, [ctx.items, ctx.types, ctx.cardLocks, from]);
  const { query, setQuery, shown } = useCardPickerSearch(cards);
  return (
    <CardPickerDialog
      title={MERGE_PICKER_TITLE}
      help="planMergeCards"
      description={mergePickerText(fromRef)}
      art={mergeIntoHeroArt}
      cards={shown}
      query={query}
      onQuery={setQuery}
      listLabel="Cards to keep"
      emptyText="This plan has no other card to merge into."
      showType
      onPick={(card) => plan.pickMergeKeep(card.itemId)}
      onClose={plan.closeMerge}
    />
  );
}

export function MergeCardsFlow({ plan }: { plan: PlanSlice }) {
  const ctx = plan.context;
  const merging = plan.merging;
  const from = merging ? ctx.items.get(merging.from) : undefined;
  const keep = merging?.keep ? ctx.items.get(merging.keep) : undefined;
  // A card deleted or trashed meanwhile (by someone else) ends the merge.
  const gone = !from || isTrashed(from) || (!!merging?.keep && (!keep || isTrashed(keep)));
  const { closeMerge } = plan;
  useEffect(() => {
    if (gone) closeMerge();
  }, [gone, closeMerge]);
  if (!merging || gone) return null;
  if (!keep) return <MergeIntoPicker plan={plan} />;
  return (
    <MergeCardsDialog
      key={`${from.id}:${keep.id}`}
      plan={ctx}
      keep={keep}
      from={from}
      onSwap={plan.swapMerge}
      onClose={closeMerge}
    />
  );
}
