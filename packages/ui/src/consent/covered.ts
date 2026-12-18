import { dialogOpenNow, subscribeDialogs } from '../toast/dialog-open';

// When the cookie notice steps aside (liveworkspace/docs/specs/008-telemetry/telemetry.md "The cookie choice"): while
// a modal is open (the shared Dialog, a workbench or canvas modal, a phone drawer: `aria-modal="true"`, or an open
// <dialog>) or an editor's sheet is up (a template start panel, which marks `<html>` with SHEET_OPEN_ATTRIBUTE through
// @liveworkspace/workbench's setStartPanelOpen). An editor's sheets live inside its root's stacking context, so a
// fixed card at the page's level would draw over their foot; hidden instead, it comes back once they close.

/** Set on `<html>` while an editor's start sheet is on screen. */
export const SHEET_OPEN_ATTRIBUTE = 'data-lw-sheet-open';

export const consentCoveredNow = (): boolean =>
  typeof document !== 'undefined' &&
  (document.documentElement.hasAttribute(SHEET_OPEN_ATTRIBUTE) || dialogOpenNow());

export function subscribeConsentCover(listener: () => void): () => void {
  if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return () => {};
  const offDialogs = subscribeDialogs(listener);
  const sheet = new MutationObserver(listener);
  sheet.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [SHEET_OPEN_ATTRIBUTE],
  });
  return () => {
    offDialogs();
    sheet.disconnect();
  };
}
