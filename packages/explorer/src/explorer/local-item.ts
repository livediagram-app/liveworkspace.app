// One Offline item's own app and whether it opens here (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on
// liveworkspace.app"): on liveworkspace.app Offline lists several apps' items at once, each wearing its own app's mark,
// kind and picture, and another browser's can't be opened. Everywhere else an item is the page's app's and opens.
import type { App } from '@liveworkspace/index-client';
import type { ThisBrowserItem } from '../this-browser';
import { kindWords, type Words } from '../words';
import { useExplorer } from './context';
import { useHostExtras } from './host';

/** The app `item` belongs to: the host's word for it, else (and for no item) the page's app. */
export function useLocalApp(item: ThisBrowserItem | null): App {
  const { app } = useExplorer();
  const { thisBrowser } = useHostExtras();
  return (item && thisBrowser?.appOf?.(item)) || app;
}

/** What `item` is called: its own app's kind where the host names apps per item, else the page's words. */
export function useLocalKind(item: ThisBrowserItem): Words {
  const { kind } = useExplorer();
  const { thisBrowser } = useHostExtras();
  const own = useLocalApp(item);
  return thisBrowser?.appOf ? kindWords(own) : kind;
}

/** Why `item` can't be opened here, or null when it can. */
export function useLocalUnavailable(item: ThisBrowserItem | null): string | null {
  const { thisBrowser } = useHostExtras();
  return (item && thisBrowser?.unavailable?.(item)) || null;
}

/** A link's props for opening `item`: its address, or, where it can't be opened here, no address (so it is no
 *  link), marked disabled, its reason as its description (the card says it in words too). */
export function useLocalLink(item: ThisBrowserItem | null): {
  href?: string;
  'aria-disabled'?: true;
  'aria-description'?: string;
} {
  const { thisBrowser } = useHostExtras();
  const away = useLocalUnavailable(item);
  if (!item || !thisBrowser) return {};
  if (away) return { 'aria-disabled': true, 'aria-description': away };
  return { href: thisBrowser.itemHref(item) };
}
