// Offline comes along (liveworkspace/docs/specs/004-index/one-explorer.md "Offline comes along", Work Tracker 2018):
// the editor's side. The Explorer is on liveworkspace.app, which can't read this app's browser storage, so every door
// from the editor to it carries the app's Offline list in the address's fragment, and an open item's door for an
// Offline item goes to the app's own Offline view instead (`explorerDoorHref`). Links are rewritten as they are
// followed, never as they render: the list changes under a page, and a link drawn before the item was made must
// still carry it.
import type { App } from '@liveworkspace/index-client';
import { explorerDoorHref, readThisBrowser } from '@liveworkspace/explorer/this-browser';

let carrying: App | null = null;

/** `href` as a door to the Explorer from this page should be followed (unchanged when no app carries, outside a
 *  browser, or for a link that is no door to the Explorer). For an editor's own `location.assign` to the Explorer. */
export function carryToExplorer(href: string): string {
  if (!carrying || typeof window === 'undefined') return href;
  return explorerDoorHref(carrying, href, window.location, readThisBrowser(carrying));
}

// The link a click or middle click follows: an anchor with an address, not a download.
function followedLink(e: MouseEvent): HTMLAnchorElement | null {
  if (e.defaultPrevented) return null;
  if (e.type === 'click' && e.button !== 0) return null;
  if (e.type === 'auxclick' && e.button !== 1) return null;
  const target = e.target;
  if (!(target instanceof Element)) return null;
  const a = target.closest('a[href]');
  if (!(a instanceof HTMLAnchorElement) || a.hasAttribute('download')) return null;
  return a;
}

/** Rewrites every door to the Explorer this page follows, for `app`, until the returned function is called. Listens
 *  in the capture phase, so the address is set before the browser (or a new tab) follows it. */
export function startOfflineCarry(app: App): () => void {
  if (typeof document === 'undefined') return () => {};
  carrying = app;
  const onFollow = (e: MouseEvent) => {
    const a = followedLink(e);
    if (!a) return;
    const drawn = a.getAttribute('href')!;
    const next = carryToExplorer(a.href);
    if (next === a.href) return;
    a.setAttribute('href', next);
    // Put back once it is followed (a new tab leaves this page open): the next follow reads the list as it is then,
    // and an item since synced opens where it is now, not Offline.
    setTimeout(() => {
      if (a.getAttribute('href') === next) a.setAttribute('href', drawn);
    }, 0);
  };
  document.addEventListener('click', onFollow, true);
  document.addEventListener('auxclick', onFollow, true);
  return () => {
    if (carrying === app) carrying = null;
    document.removeEventListener('click', onFollow, true);
    document.removeEventListener('auxclick', onFollow, true);
  };
}
