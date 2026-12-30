// When Pages mode counts the active tab as landed, so it frames the page you were last on (pages-mode.md "Back to the
// page you were on"): once the tab's content has loaded, or as the warm open paints it before the load. Never on a
// site tab (docs/specs/004-interface-design/site-editor.md "Opening a site moves nothing"): its pages are the site's,
// framed by the site's own Fit, and the landing frame (the empty row, at another zoom) and its reframing as the
// chrome loads in fought that Fit, the page jumping between zooms as the editor opened.
export function pagesTabLanded(tab: {
  site: boolean;
  loaded: boolean;
  hydrated: boolean;
  warmPainted: boolean;
}): boolean {
  if (tab.site) return false;
  return tab.loaded || (!tab.hydrated && tab.warmPainted);
}
