'use client';

// A board's presets as Configure's cards (docs/specs/026-plan/plan-board.md "Configure"): drawn from its own cards
// (board-presets.ts), each with its PresetArt drawing; picking one sets the swimlanes, the sort and the card size at
// once, one undo step. Configure Board on a Board tab and a slot board's Configure Board both offer them.
import { useMemo, type ReactNode } from 'react';
import type { ShapeElement } from '@liveplanner/project';
import { normaliseBoardSetup } from '@liveplanner/items';
import { usePlan } from '@/components/plan/PlanContext';
import { trackSetup } from '@/components/plan/track-board-setup';
import { boardPresets } from './board-presets';
import { ConfigurePresetCard } from './configure-parts';
import { PresetArt } from './PresetArt';

/** The board's preset cards, best fit first; none for someone who may not change it. */
export function useBoardPresetCards(element: ShapeElement): ReactNode[] {
  const plan = usePlan();
  const stored = element.planBoard;
  // Worked out again only when the board's set-up or the plan changes, not on every render.
  const presets = useMemo(() => {
    const at = normaliseBoardSetup(stored);
    return at && plan?.canEdit ? boardPresets(at, plan.types, plan.items.values()) : [];
  }, [stored, plan]);
  const setup = normaliseBoardSetup(stored);
  if (!setup || !plan) return [];
  return presets.map((p) => (
    <ConfigurePresetCard
      key={p.id}
      title={p.title}
      detail={p.detail}
      reason={p.reason}
      active={p.active}
      art={(className) => <PresetArt id={p.art} className={className} />}
      onPick={() => {
        plan.updateBoard(element.id, p.apply(setup));
        trackSetup(`Preset.${p.id}`);
      }}
    />
  ));
}
