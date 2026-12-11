'use client';

// One name, one state (docs/specs/026-plan/plan-board.md "One name, one state"): a project whose boards hold two
// states of one name (a Plan template's tab added beside a board, a pasted or agent-written board, or a project
// from before the rule) merges them into the first, in tab, board and column order, so every client picks the
// same one. Its boards take the kept state (a board holding both drops the later column) and its cards move to it,
// as one write. Done by someone who may edit, once the cards have loaded, without an undo step: undoing it would
// only split the cards again. It runs whenever the project's duplicates change, so an undo that brings one back,
// or a board that arrives with one, is merged too. A card that lands in a merged state afterwards (a Plan template's
// example cards, written just after its tabs; a collaborator's late write) is moved to the kept state as it arrives,
// while no board holds the merged state again.
import { useEffect, useMemo, useRef } from 'react';
import type { Tab } from '@liveplanner/project';
import {
  duplicateStatuses,
  mergeBoardStatuses,
  mergedStatusPatches,
  normaliseBoardSetup,
  statusColumnsOfSetups,
  type Item,
  type ItemWrite,
} from '@liveplanner/items';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { projectBoardSetups } from './usePlanStatusNames';

export function useMergeDuplicateStatuses(opts: {
  tabs: readonly Tab[];
  // Someone who may edit, with Plan in play and every tab loaded.
  enabled: boolean;
  itemsReady: boolean;
  items: ReadonlyMap<string, Item>;
  tickTabs: (map: (tabs: Tab[]) => Tab[]) => void;
  writeQuiet: (write: ItemWrite) => Promise<boolean>;
}): void {
  const { tabs, enabled, itemsReady, items, tickTabs, writeQuiet } = opts;
  // In tab order (no tab first), so the kept state is the same for everyone.
  const merged = useMemo(
    () => duplicateStatuses(statusColumnsOfSetups(projectBoardSetups(tabs, ''))),
    [tabs],
  );
  const signature = [...merged].map(([from, to]) => `${from}>${to}`).join(',');
  // Every merge this session, each taken to the state it ends in (a merged state merged again follows on).
  const mergedSoFar = useRef(new Map<string, string>());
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
    const patches = mergedStatusPatches(items.values(), merged);
    if (patches.length) void writeQuiet({ kind: 'patches', patches });
    debugLog('[plan] states.merged', { states: merged.size, cards: patches.length });
    // oxlint-disable-next-line react/exhaustive-deps -- runs once per set of duplicates: the merge empties it, and a new duplicate changes it
  }, [signature, enabled, itemsReady]);

  // Cards that arrive in a state merged away. Nothing to do (and no pass over the cards) until a merge has happened.
  useEffect(() => {
    const sofar = mergedSoFar.current;
    if (!enabled || !itemsReady || sofar.size === 0 || merged.size > 0) return;
    const held = new Set(
      statusColumnsOfSetups(projectBoardSetups(tabs, '')).map(([status]) => status),
    );
    const late = new Map([...sofar].filter(([from]) => !held.has(from)));
    if (late.size === 0) return;
    const patches = mergedStatusPatches(items.values(), late);
    if (patches.length) void writeQuiet({ kind: 'patches', patches });
    // oxlint-disable-next-line react/exhaustive-deps -- reruns as cards or boards change; the write callback is stable enough
  }, [items, tabs, enabled, itemsReady, merged]);
}
