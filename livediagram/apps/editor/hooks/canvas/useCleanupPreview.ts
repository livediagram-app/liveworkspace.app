'use client';

// Hover-to-preview for the Tidy Up popover's tiles (docs/specs/008-canvas/layout-cleanup.md "Hover to see
// it first"). On a desktop pointer, hovering Auto-align or one of the Auto Layout styles lays the tab
// out live behind the popover; the change only sticks on press, and pulling the pointer off the tile
// puts everything back.
//
// It is the style-preset preview (docs/specs/010-palette/style-presets.md) one level up: that one previews a
// look on the selected elements, this one previews a POSITION on all of them.
// The mechanics are the same and matter for the same reasons:
//
//   - Every hover lays out from the tab as the author has it, never from the
//     preview on screen, so sweeping across the tiles shows each style cleanly
//     instead of stacking them.
//   - Preview and revert are present-only (no undo snapshot, no activity emit),
//     so a sweep can't spam history or the realtime channel, and the revert
//     takes back only what the preview moved: what a colleague changed
//     meanwhile stays (workbench useTabPreview).
//   - The commit is the existing command, untouched. The press reverts first
//     and commits second in the same React batch, so the two updaters compose
//     and undo returns to the true pre-hover layout.

import { useEffect, useEffectEvent, type MutableRefObject } from 'react';
import type { Element, Tab } from '@livediagram/document';
import type { CleanupKind } from '@/lib/tab-cleanup';
import type { CleanupVerdict } from '@/lib/tidy-verdict';
import { registerSettle } from '@liveworkspace/workbench/lib/settle';
import { loadTidyEngine, tidyEngine } from '@/lib/tidy-engine';
import { useTabPreview } from '@liveworkspace/workbench/hooks/canvas/useTabPreview';

type CleanupPreviewApi = {
  /** Lay the tab out as this cleanup would, without committing anything. */
  previewCleanup: (kind: CleanupKind) => void;
  /** Put the tab back as it was. Safe to call with no preview in flight. */
  endCleanupPreview: () => void;
  /**
   * Whether this cleanup is worth offering (lib/tidy-verdict.ts), judged on the tab as the author
   * has it: the pre-hover snapshot while a preview is on screen, the live tab otherwise.
   */
  assessCleanupKind: (kind: CleanupKind) => CleanupVerdict;
};

export function useCleanupPreview(deps: {
  editsBlocked: boolean;
  activeId: string;
  tabsRef: MutableRefObject<Tab[]>;
  tickTabs: (mapTabs: (tabs: Tab[]) => Tab[]) => void;
  // Flipped on while a preview is on screen so autosave skips the ephemeral
  // tick: the preview mutates `tabs` to render, but must never be persisted.
  previewingRef: MutableRefObject<boolean>;
}): CleanupPreviewApi {
  const { editsBlocked, activeId, tabsRef, tickTabs, previewingRef } = deps;
  const preview = useTabPreview<Element, Tab>({ tabsRef, tickTabs, previewingRef });

  // A look under the pointer is no edit: off before what is unsaved is read.
  const settle = useEffectEvent(preview.end);
  useEffect(() => registerSettle(() => settle()), []);

  const previewCleanup = (kind: CleanupKind) => {
    if (editsBlocked) return;
    // The popover loads the tidiers as it opens; a hover in the moment before they arrive shows nothing.
    const engine = tidyEngine();
    if (!engine) {
      void loadTidyEngine();
      return;
    }
    const tab = tabsRef.current.find((t) => t.id === activeId);
    if (!tab?.elements.length) return;
    // Layers are read live: a preview never changes them, and their locks decide what stays put.
    preview.show(activeId, (elements) => engine.cleanupElements(elements, kind, tab.layers));
  };

  // Called by the popover only once the tidiers have loaded; before that there is nothing to judge with,
  // and offering the tidier is the safe default (its press is then judged by the command).
  const assessCleanupKind = (kind: CleanupKind): CleanupVerdict => {
    const engine = tidyEngine();
    if (!engine) return { kind: 'ok' };
    const tab = tabsRef.current.find((t) => t.id === activeId);
    return engine.assessCleanup(preview.originals(activeId), kind, tab?.layers);
  };

  return { previewCleanup, endCleanupPreview: preview.end, assessCleanupKind };
}
