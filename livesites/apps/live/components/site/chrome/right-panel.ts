'use client';
// The right panel (docs/specs/004-interface-design/site-editor.md "Right panel"): what it holds and whether it is open,
// read by the panel, by the corner card that heads it, and by Fit. One answer, so the card joins exactly while the
// panel is there.
import { useMediaQuery } from '@liveworkspace/ui';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { useSiteEditor, type SiteEditorState } from '../site-editor-store';

/** The panel's width, in its own px (at the panels' UI scale). */
export const SITE_RIGHT_PANEL_WIDTH = 300;
/** Style's, wider so its theme previews are bigger, still two to a row (Thomas, 2026-12-29). */
export const SITE_STYLE_PANEL_WIDTH = 380;

/** The panel's width, in its own px, for what it shows. */
export function rightPanelWidth(content: RightPanelContent): number {
  return content === 'style' ? SITE_STYLE_PANEL_WIDTH : SITE_RIGHT_PANEL_WIDTH;
}

/** From this window width up, an Editor's Fit keeps the panel's lane free; narrower, the panel floats over the frame. */
export const SITE_RIGHT_LANE_MIN_WINDOW = 1200;

export type RightPanelContent = 'connect' | 'style' | 'design' | null;

/** What the right panel shows for this state, or null (closed). An Editor's alone. */
export function rightPanelContent(
  s: Pick<SiteEditorState, 'panel' | 'selection'>,
  canEdit: boolean,
): RightPanelContent {
  if (!canEdit) return null;
  if (s.panel === 'connect' || s.panel === 'style') return s.panel;
  return s.selection ? 'design' : null;
}

export function useSiteRightPanel(canEdit: boolean): {
  content: RightPanelContent;
  /** On screen, px. */
  width: number;
  /** Whether an Editor's Fit keeps the lane (a window wide enough). */
  lane: boolean;
} {
  const phone = useIsMobileViewport();
  const wide = useMediaQuery(`(min-width: ${SITE_RIGHT_LANE_MIN_WINDOW}px)`);
  const scale = useUiScale('panels');
  const content = useSiteEditor((s) => rightPanelContent(s, canEdit));
  return {
    content: phone ? null : content,
    width: rightPanelWidth(content) * scale,
    lane: !phone && canEdit && wide,
  };
}
