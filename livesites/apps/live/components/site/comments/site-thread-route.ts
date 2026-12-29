// Where a section's thread opens from outside the site editor (docs/specs/030-site/section-comments.md "On the
// canvas"): the Comments panel, the Inbox's link and every other `openComments` caller name a thread by its host's
// element id. While a site is open its panels set this, and a host id opens on the canvas instead of as an element's.
/** Answers true when it opened the thread named by `elementId` (a section thread host's id). */
export const siteThreadRoute: { current: ((elementId: string) => boolean) | null } = {
  current: null,
};

/** Open `elementId` as a section's thread, when a site is open and it names one. */
export function openSiteThread(elementId: string): boolean {
  return siteThreadRoute.current?.(elementId) ?? false;
}
