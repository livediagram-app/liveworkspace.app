'use client';

import { useThreadStore } from '@/components/plan/threads/CardThreadsContext';
import { itemsWithCounts } from '@/hooks/plan/thread-store';
import { donePhase } from '@liveplanner/items';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import type { Tab } from '@liveplanner/project';
import { tabAsSeen } from '@/lib/export-as-seen';
import { renderTabDrawingSvg } from '@/lib/tab-drawing';
import { ensureIconCatalogs } from '@liveworkspace/workbench/lib/icon-registry';
import { svgFrameOf } from '@liveworkspace/workbench/lib/svg-frame';
import { usePlan } from '@/components/plan/PlanContext';
import { useAppearance } from '@/hooks/ui/useAppearance';
import { useTabSheets } from './useTabSheets';
import { readAt } from '@liveworkspace/workbench/lib/read-at';

type TabSvg = {
  markup: string;
  // The drawing's own size in canvas units (the SVG's width / height), for fitting it to a pane.
  width: number;
  height: number;
  // Where the drawing starts in canvas space (the SVG's viewBox corner): canvas point `origin` is
  // drawn at the SVG's top-left.
  origin: { x: number; y: number };
  // The paper behind the drawing, so the pane around it reads as the same canvas.
  background: string;
};

// A tab drawn as the editor would show it (docs/specs/007-editor/split-view.md "The right pane"):
// the export renderer's SVG, in the viewer's appearance, with the project's Plan items. Re-rendered when the tab changes (an edit, a collaborator's op) at a deferred
// priority, so a burst of remote edits never competes with the editor beside it. A still, as every export is.
//
// Drawn by renderTabDrawingSvg: a Pages tab as its pages and a Form tab as its form, any other tab as its canvas, so
// the other pane and a Diagram slot show a tab the same way. Its Sheets draw their cells (useTabSheets): a Sheet tab
// as its image lays it out, grown to its filled cells.
export function useTabSvg(tab: Tab | undefined): TabSvg | null {
  const plan = usePlan();
  const threadStore = useThreadStore();
  const { appearance } = useAppearance();
  const deferredTab = useDeferredValue(tab);
  const drawn = useTabSheets(deferredTab);
  const [iconsReady, setIconsReady] = useState(false);

  useEffect(() => {
    let live = true;
    void ensureIconCatalogs().then(() => live && setIconsReady(true));
    return () => {
      live = false;
    };
  }, []);

  return useMemo(() => {
    if (!drawn) return null;
    const seen = tabAsSeen(drawn.tab, appearance);
    // Drawn again once the glyph catalogues land, so icons replace their placeholders.
    const markup = readAt(iconsReady, () =>
      renderTabDrawingSvg(seen, {
        pattern: false,
        ...(drawn.sheets ? { sheets: drawn.sheets } : {}),
        // Each card with its comment count, which its threads hold (docs/specs/026-plan/items.md "Comments").
        ...(plan
          ? {
              items: threadStore ? itemsWithCounts(plan.items, threadStore.counts()) : plan.items,
              itemTypes: plan.types,
              // The plan-wide done columns, for the blocked badge (docs/specs/026-plan/item-types.md "Blocked By").
              itemsDone: donePhase(plan.statusPhases),
              statusNames: plan.statusNames,
              viewerId: plan.self?.id,
            }
          : {}),
      }),
    );
    return {
      markup,
      ...svgFrameOf(markup),
      background: seen.backgroundColor ?? '#ffffff',
    };
  }, [drawn, appearance, plan, threadStore, iconsReady]);
}
