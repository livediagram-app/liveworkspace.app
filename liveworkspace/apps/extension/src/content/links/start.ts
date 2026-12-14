// The links script's start (extension.md "Live links"): badges on our item links, the hover card and Paste as, on any
// site but ours. It stops, badges and all, when Live links is turned off while the page is open.
import { appOfHost, type ItemLink } from '../../shared/apps';
import { onSettings, readSettings, type Settings } from '../../shared/settings';
import { copyText } from '../../ui/clipboard';
import { rpc } from '../../ui/rpc';
import { createBadges } from './badges';
import type { CardActions } from './card';
import { createChip } from './chip';
import { createHover } from './hover';
import { createLayer } from './layer';

const prefersDark = () => globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
export const schemeOf = (choice: Settings['appearance']): 'light' | 'dark' =>
  choice === 'light' || choice === 'dark' ? choice : prefersDark() ? 'dark' : 'light';

function actions(
  a: HTMLAnchorElement,
  link: ItemLink,
  close: () => void,
  scheme: () => 'light' | 'dark',
): CardActions {
  return {
    open: () => {
      close();
      void rpc.open({ url: a.href });
    },
    panel: () => {
      close();
      void rpc.openInPanel({ itemId: link.id });
    },
    copy: () => copyText(a.href),
    signIn: () => {
      close();
      void rpc.signIn();
    },
    requestAccess: () =>
      rpc.linkRequestAccess({ id: link.id }).then(
        () => true,
        () => false,
      ),
    preview: (item) => rpc.preview({ id: item.id, v: item.updatedAt, appearance: scheme() }),
  };
}

/** Start on this page; the returned stop takes everything back off it. */
export function startLinks(settings: Settings): () => void {
  let choice = settings.appearance;
  const scheme = () => schemeOf(choice);
  const stopAll = new AbortController();
  const { signal } = stopAll;
  const layer = createLayer();

  const badges = createBadges({ scheme, live: (ids) => rpc.linkBadges({ ids }) });
  createHover({
    layer,
    scheme,
    signal,
    read: (href) => rpc.linkCard({ href }),
    actions: (a, link, close) => actions(a, link, close, scheme),
  });
  createChip({
    layer,
    scheme,
    signal,
    title: (link) =>
      rpc.item({ id: link.id }).then(
        (item) => item?.title ?? null,
        () => null,
      ),
  });

  badges.scan([document]);
  const watch = new MutationObserver((records) => {
    const added: Node[] = [];
    for (const r of records)
      for (const n of r.addedNodes) if (n.nodeType === Node.ELEMENT_NODE) added.push(n);
    if (added.length) badges.queue(added);
    // Every badge a page may have is placed: stop watching, the hover card still works on every link.
    if (badges.full()) watch.disconnect();
  });
  if (!badges.full())
    watch.observe(document.body ?? document.documentElement, { childList: true, subtree: true });
  document.addEventListener(
    'visibilitychange',
    () => document.visibilityState === 'visible' && void badges.refreshLive(),
    { signal },
  );
  const ticker = setInterval(
    () => document.visibilityState === 'visible' && void badges.refreshLive(),
    60_000,
  );
  const offSettings = onSettings((next) => {
    choice = next.appearance;
  });

  return () => {
    stopAll.abort();
    watch.disconnect();
    clearInterval(ticker);
    offSettings();
    badges.remove();
    layer.remove();
  };
}

/** The script's entry: nothing on our own sites, once per page, and only while Live links is on. */
export async function main() {
  const flag = globalThis as { __liveworkspaceLinks?: boolean };
  if (flag.__liveworkspaceLinks || appOfHost(location.host)) return;
  flag.__liveworkspaceLinks = true;
  const settings = await readSettings();
  if (!settings.liveLinks) return;
  let stop: (() => void) | null = startLinks(settings);
  onSettings((next) => {
    if (!next.liveLinks && stop) {
      stop();
      stop = null;
    } else if (next.liveLinks && !stop) stop = startLinks(next);
  });
}
