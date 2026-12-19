'use client';

// Where Quick Style lives (docs/specs/008-canvas/quick-style-panel.md "On a phone, in Appearance", "On a tablet, in
// Appearance too"): a desktop's sidebar down the canvas's left, with its lane kept clear by every frame; or, on a
// phone and on a window narrower than the sidebar and a page fit beside (an upright tablet), rows in the page's
// Appearance, with no lane.
import { useMediaQuery } from '@liveworkspace/ui';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';

// The narrowest window that holds the sidebar beside a page (a tablet on its side, 1024 px, does).
export const QUICK_STYLE_SIDEBAR_MIN_WIDTH = 1024;

export function quickStyleInAppearanceQuery(): string {
  return `(max-width: ${QUICK_STYLE_SIDEBAR_MIN_WIDTH - 0.02}px)`;
}

/** Whether Quick Style is in the page's Appearance here, not the sidebar: a phone, or a window under 1024 px wide. */
export function useQuickStyleInAppearance(): boolean {
  const phone = useIsMobileViewport();
  const narrow = useMediaQuery(quickStyleInAppearanceQuery());
  return phone || narrow;
}
