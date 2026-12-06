// The badges (extension.md "Live links"): an item link gains its app's mark after its words, one icon wide, and a
// live dot when someone is in the item. New links are found as the page changes, in idle time, a batch at a time,
// up to LINKS_MAX on a page.
import { BADGE_CSS, BADGE_HOST } from './style';
import { shadowHost } from './dom';
import { findItemLinks, LINKS_MAX, type Found } from './find';
import { markElement } from './icons';

export const BADGE_TAG = 'lw-link-badge';
/** The least time between two looks for new links while the page keeps changing. */
export const SCAN_GAP_MS = 400;
export const LIVE_REFRESH_MS = 60_000;

type Badge = { host: HTMLElement; root: ShadowRoot; dot: HTMLElement | null };

type Deps = {
  scheme: () => 'light' | 'dark';
  live: (ids: string[]) => Promise<Record<string, true>>;
  idle?: (run: () => void) => void;
};

const onIdle = (run: () => void) =>
  'requestIdleCallback' in globalThis
    ? requestIdleCallback(run, { timeout: 1000 })
    : setTimeout(run, 50);

export function createBadges({ scheme, live, idle = onIdle }: Deps) {
  const seen = new WeakSet<HTMLAnchorElement>();
  const byId = new Map<string, Badge[]>();
  let count = 0;
  let queued: Node[] = [];
  let waiting = false;
  let lastScan = 0;
  let liveAt = 0;

  function add({ a, link }: Found) {
    const { host, root } = shadowHost(BADGE_TAG, BADGE_CSS, BADGE_HOST);
    host.setAttribute('aria-hidden', 'true');
    root.append(markElement(link.app, scheme(), 16));
    a.append(host);
    const list = byId.get(link.id) ?? [];
    list.push({ host, root, dot: null });
    byId.set(link.id, list);
    count += 1;
  }

  function paintLive(liveIds: Record<string, true>) {
    for (const [id, list] of byId) {
      for (const badge of list) {
        const on = Boolean(liveIds[id]);
        if (on && !badge.dot) {
          badge.dot = document.createElement('span');
          badge.dot.className = 'dot';
          badge.root.append(badge.dot);
        } else if (!on && badge.dot) {
          badge.dot.remove();
          badge.dot = null;
        }
      }
    }
  }

  async function refreshLive(force = false) {
    if (!byId.size || (!force && Date.now() - liveAt < LIVE_REFRESH_MS)) return;
    liveAt = Date.now();
    paintLive(await live([...byId.keys()]).catch(() => ({})));
  }

  function scan(roots: Node[]) {
    const before = byId.size;
    for (const root of roots) {
      if (count >= LINKS_MAX) break;
      if (!(root instanceof Element || root instanceof Document)) continue;
      if (root instanceof Element && root.tagName.toLowerCase() === BADGE_TAG) continue;
      for (const found of findItemLinks(root, LINKS_MAX - count, seen)) add(found);
    }
    if (byId.size !== before) void refreshLive(true);
  }

  function flush() {
    waiting = false;
    lastScan = Date.now();
    const roots = queued;
    queued = [];
    scan(roots);
  }

  /** Look under these nodes soon: in idle time, at most once per SCAN_GAP_MS. */
  function queue(nodes: Node[]) {
    if (count >= LINKS_MAX) return;
    queued.push(...nodes);
    if (waiting) return;
    waiting = true;
    const wait = Math.max(0, SCAN_GAP_MS - (Date.now() - lastScan));
    setTimeout(() => idle(flush), wait);
  }

  return {
    scan,
    queue,
    refreshLive,
    get count() {
      return count;
    },
    full: () => count >= LINKS_MAX,
    /** Whether an item's badges show the live dot. */
    isLive: (id: string) => Boolean(byId.get(id)?.some((b) => b.dot)),
    remove() {
      for (const list of byId.values()) for (const b of list) b.host.remove();
      byId.clear();
      count = 0;
    },
  };
}

export type Badges = ReturnType<typeof createBadges>;
