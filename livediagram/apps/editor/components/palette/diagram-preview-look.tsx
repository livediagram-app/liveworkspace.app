'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { PreviewLook } from '@/lib/diagram-previews';

// The active tab's look, for the Diagrams gallery's previews (lib/diagram-previews, docs/specs/010-palette/
// palette-top-level-categories.md "Diagrams"): its scheme, canvas and type, so a card shows what lands on THIS tab.
// Given by the canvas host, which holds the tab, rather than threaded through the chrome and the palette's props.
// Only the look's own fields, kept while they are unchanged: an edit to the tab's elements never reaches the palette.

// Outside an editor (a test, a story) the previews are drawn on a Default tab.
const NO_LOOK: PreviewLook = {};

const PreviewLookContext = createContext<PreviewLook>(NO_LOOK);

export function DiagramPreviewLookProvider({
  tab,
  children,
}: {
  tab: PreviewLook;
  children: ReactNode;
}) {
  const {
    theme,
    backgroundColor,
    backgroundPattern,
    patternColor,
    backgroundOpacity,
    font,
    finish,
    defaultTextSize,
  } = tab;
  const look = useMemo(
    () => ({
      theme,
      backgroundColor,
      backgroundPattern,
      patternColor,
      backgroundOpacity,
      font,
      finish,
      defaultTextSize,
    }),
    [
      theme,
      backgroundColor,
      backgroundPattern,
      patternColor,
      backgroundOpacity,
      font,
      finish,
      defaultTextSize,
    ],
  );
  return <PreviewLookContext.Provider value={look}>{children}</PreviewLookContext.Provider>;
}

/** The active tab's look, the previews are drawn in. */
export function useDiagramPreviewLook(): PreviewLook {
  return useContext(PreviewLookContext);
}
