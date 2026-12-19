'use client';

// One name, one state (docs/specs/026-plan/plan-board.md "One name, one state"): a project whose boards hold two
// states of one name (a Plan template's tab added beside a board, a pasted or agent-written board, or a project
// from before the rule) merges them into the first, in tab, board and column order, so every client picks the
// same one. Its boards take the kept state (a board holding both drops the later column) and its cards move to it,
// as one write. Done by someone who may edit, once the cards have loaded, without an undo step: undoing it would
// only split the cards again. It runs whenever the project's duplicates change, so an undo that brings one back,
// or a board that arrives with one, is merged too. A card that lands in a merged state afterwards (a Plan template's
// example cards, written just after its tabs; a collaborator's late write) is moved to the kept state as it arrives,
// while no board holds the merged state again, and a card type whose statuses still name a merged state (one the
// type joined from the template's board before the merge) takes the kept one there too. The types' change is saved
// before the cards move: a card's write to a state its type does not name yet is refused (`status_excluded`).
import { useEffect, useMemo, useRef } from 'react';
import type { Tab } from '@liveplanner/project';
import {
  duplicateStatuses,
  mergeBoardStatuses,
  mergedStatusPatches,
  mergeTypeStatuses,
  normaliseBoardSetup,
  statusColumnsOfSetups,
  type Item,
  type ItemTypeCatalogue,
  type ItemWrite,
} from '@liveplanner/items';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { projectBoardSetups } from './usePlanStatusNames';

export function useMergeDuplicateStatuses(opts: {
  tabs: readonly Tab[];
  // Someone who may edit, with Plan in play and every tab loaded.
  enabled: boolean;
  itemsReady: boolean;
  items: ReadonlyMap<string, Item>;
  tickTabs: (map: (tabs: Tab[]) => Tab[]) => void;
  writeQuiet: (write: ItemWrite) => Promise<boolean>;
  // The card types, and their quiet change (useItemTypes), for the types' statuses; absent leaves the types alone.
  catalogue?: ItemTypeCatalogue | null;
  // Answers once the change is saved (or refused), so the cards move after it.
  quietTypes?: (
    remake: (stored: ItemTypeCatalogue | null) => ItemTypeCatalogue | null,
  ) => Promise<unknown> | void;
}): void {
  const { tabs, enabled, itemsReady, items, tickTabs, writeQuiet, catalogue, quietTypes } = opts;
  // In tab order (no tab first), so the kept state is the same for everyone.
  const merged = useMemo(
    () => duplicateStatuses(statusColumnsOfSetups(projectBoardSetups(tabs, ''))),
    [tabs],
  );
  const signature = [...merged].map(([from, to]) => `${from}>${to}`).join(',');
  // Every merge this session, each taken to the state it ends in (a merged state merged again follows on).
  const mergedSoFar = useRef(new Map<string, string>());
  // The cards as they are now, read when a move waits for the types; and whether one is waiting.
  const itemsNow = useLatest(items);
  const moving = useRef(false);
  // The card types first (a type still naming a merged state takes the kept one), then the cards in a merged state,
  // so no card lands in a state its type does not name yet. One move at a time.
  const move = (map: ReadonlyMap<string, string>): number => {
    const writeCards = () => {
      const patches = mergedStatusPatches(itemsNow.current.values(), map);
      if (patches.length) void writeQuiet({ kind: 'patches', patches });
      return patches.length;
    };
    if (!quietTypes || !mergeTypeStatuses(catalogue ?? null, map)) return writeCards();
    moving.current = true;
    void Promise.resolve(quietTypes((stored) => mergeTypeStatuses(stored, map)))
      .then(writeCards)
      .finally(() => {
        moving.current = false;
      });
    return mergedStatusPatches(items.values(), map).length;
  };
  useEffect(() => {
    if (!enabled || !itemsReady || merged.size === 0) return;
    const sofar = mergedSoFar.current;
    for (const [from, to] of merged) sofar.set(from, to);
    for (const [from, to] of sofar) if (merged.has(to)) sofar.set(from, merged.get(to)!);
    tickTabs((ts) =>
      ts.map((t) => {
        let changed = false;
        const elements = t.elements.map((el) => {
          if (el.type !== 'shape' || el.shape !== 'plan-board') return el;
          const setup = normaliseBoardSetup(el.planBoard);
          if (!setup || !setup.columns.some((c) => merged.has(c.status))) return el;
          changed = true;
          return { ...el, planBoard: mergeBoardStatuses(setup, merged) };
        });
        return changed ? { ...t, elements } : t;
      }),
    );
    const cards = move(merged);
    debugLog('[plan] states.merged', { states: merged.size, cards });
    // oxlint-disable-next-line react/exhaustive-deps -- runs once per set of duplicates: the merge empties it, and a new duplicate changes it
  }, [signature, enabled, itemsReady]);

  // Cards that arrive in a state merged away. Nothing to do (and no pass over the cards) until a merge has happened.
  useEffect(() => {
    const sofar = mergedSoFar.current;
    if (!enabled || !itemsReady || sofar.size === 0 || merged.size > 0 || moving.current) return;
    const held = new Set(
      statusColumnsOfSetups(projectBoardSetups(tabs, '')).map(([status]) => status),
    );
    const late = new Map([...sofar].filter(([from]) => !held.has(from)));
    if (late.size === 0) return;
    move(late);
    // oxlint-disable-next-line react/exhaustive-deps -- reruns as cards, boards or types change; the write callbacks are stable enough
  }, [items, tabs, catalogue, enabled, itemsReady, merged]);
}
