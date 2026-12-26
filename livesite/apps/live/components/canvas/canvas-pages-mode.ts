// Which pages the canvas draws (docs/specs/004-interface-design/site-editor.md "The canvas"): none while the start is
// open, so nothing waits behind it, and none on a site tab, for any role, whose pages are the site's and drawn by the
// site canvas. Pages mode's A4 page and its Contents sidebar would otherwise show over a site's frames.
export function canvasPagesMode<T>(
  pagesMode: T | null | undefined,
  at: { startOpen: boolean; siteTab: boolean },
): T | null {
  if (at.startOpen || at.siteTab || !pagesMode) return null;
  return pagesMode;
}
