'use client';

// A blank plan takes its name from its first card (docs/specs/007-editor/templates-by-mode.md "The project's name"),
// as livediagram names a tab after its first label: while the plan is still "Untitled plan" (numbered or not), the
// first card given a title in this session names it ("Launch the site", cut to the name length). Only a change seen
// here counts: the plan's cards once loaded are the baseline, so opening an old untitled plan with cards renames
// nothing. Only for someone who can edit; a name the person typed is never replaced (the default naming checks it).
import { useEffect, useRef } from 'react';
import { itemTitle, type Item } from '@liveplanner/items';
import { truncateName } from '@liveplanner/project';
import { isUntitledProjectName } from '@liveplanner/templates';

/** The first titled card's name for the plan (oldest first, null when no card has a title), and how many have one. */
export function firstCardName(items: Iterable<Item>): { name: string | null; titled: number } {
  let first: Item | null = null;
  let titled = 0;
  for (const item of items) {
    if (!itemTitle(item).trim()) continue;
    titled += 1;
    if (!first || item.createdAt < first.createdAt) first = item;
  }
  return { name: first ? truncateName(itemTitle(first)) || null : null, titled };
}

export function useFirstCardProjectName({
  items,
  ready,
  projectName,
  nameProject,
  canEdit,
}: {
  items: ReadonlyMap<string, Item>;
  // The plan's cards have loaded: before that, an empty map is not "no cards".
  ready: boolean;
  projectName: string;
  nameProject: (name: string) => void;
  canEdit: boolean;
}): void {
  // The name the cards gave when they loaded; undefined until then.
  const baseline = useRef<string | null | undefined>(undefined);
  const untitled = isUntitledProjectName(projectName);
  useEffect(() => {
    if (!ready) return;
    const { name, titled } = firstCardName(items.values());
    if (baseline.current === undefined) {
      baseline.current = name;
      return;
    }
    // A card with a title already there when the plan opened: not a first card made here.
    if (baseline.current !== null || name === null) return;
    baseline.current = name;
    // Several at once are a start's example cards (a board preset), which name the plan after their board instead.
    if (canEdit && untitled && titled === 1) nameProject(name);
    // oxlint-disable-next-line react/exhaustive-deps -- nameProject is the editor's own setter, remade each render; the change it reacts to is the cards'
  }, [items, ready, untitled, canEdit]);
}
