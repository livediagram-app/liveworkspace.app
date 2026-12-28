'use client';

import { useEffect } from 'react';
import { useIsMobileViewport } from '../../hooks/ui/useIsMobileViewport';

// An Explorer withheld while open (a phone turned sideways, docs/specs/007-editor/editor-app.md "A phone held
// sideways") closes, so it is not still open, anchored to a menu button that has gone, when the phone is
// turned upright again; and one opened while withheld closes straight away.
export function useWithheldExplorerCloses(withheld: boolean, open: boolean, close: () => void) {
  useEffect(() => {
    if (withheld && open) close();
  }, [withheld, open, close]);
}

/**
 * Whether the editor's Explorer panel is withheld: by its frame (`withheld`: a workspace frame, a phone held sideways)
 * or by a phone at all, which has no Explorer panel (liveworkspace/docs/specs/011-workbench/phone-apps-drawer.md "The
 * rule", Work Tracker 2023: its logo opens the Apps drawer, whose Explorer tile goes to the Explorer page). A withheld
 * panel is not mounted, and one open (a window narrowed into a phone) closes.
 */
export function useExplorerPanelWithheld(
  withheld: boolean,
  open: boolean,
  close: () => void,
): boolean {
  const phone = useIsMobileViewport();
  const hidden = withheld || phone;
  useWithheldExplorerCloses(hidden, open, close);
  return hidden;
}
