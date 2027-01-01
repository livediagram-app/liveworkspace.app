// A site's links to other websites that are gone (docs/specs/040-publishing/site-dashboard.md "Needs You"): each asked
// for once a day at most, when the dashboard is opened, through the SSRF-safe fetch every outside address goes through.
// Only what is surely gone is said: the name has no address, or the page answers 404 or 410.

import { dohResolve, type Resolve } from '@liveworkspace/api-kit/public-address';
import { fetchPublicBytes, PUBLIC_URL_MAX } from '@liveworkspace/api-kit/public-fetch';
import { isPlaceholderLink } from '@livesites/templates/site';
import { sectionRoot, type Site, type SiteNode } from '@livesites/design/site';
import type { DeadLink, DeadLinks } from '@livesites/api-schema/site-visits';
import { metaGet, metaSet } from '../publish/publish-schema';

/** Links asked for, a site. */
export const LINKS_MAX = 40;
/** How long an answer holds. */
export const LINKS_EVERY_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 5_000;
const AT_ONCE = 6;
const KEY = 'dead-links';
const USER_AGENT = 'livesites-links/1.0 (+https://www.livesites.app)';

type Why = DeadLink['why'];
type Kept = Record<string, { at: number; why: Why | null }>;

/** The site's https links to other websites, each once, in the site's order. A plain http one is left alone. */
export function outsideLinks(site: Site): string[] {
  const urls = new Set<string>();
  const walk = (node: SiteNode) => {
    const { link } = node.props;
    if (
      link?.kind === 'url' &&
      link.url.length <= PUBLIC_URL_MAX &&
      /^https:\/\//i.test(link.url) &&
      !isPlaceholderLink(link)
    )
      urls.add(link.url);
    for (const child of node.children ?? []) walk(child);
  };
  for (const section of site.sections) walk(sectionRoot(site, section));
  return [...urls].slice(0, LINKS_MAX);
}

/** Why a link is surely gone, or null for one that answers, or that can't be told. */
export async function goneWhy(
  url: string,
  resolve: Resolve = dohResolve,
  doFetch?: (request: Request) => Promise<Response>,
): Promise<Why | null> {
  // The resolver answers null when it failed, and nothing when the name has no address.
  let nameless = false;
  const got = await fetchPublicBytes(url, {
    // Its status is all that is wanted, so the body is let go at once.
    maxBytes: 1,
    timeoutMs: TIMEOUT_MS,
    headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,*/*' },
    resolve: async (host) => {
      const addresses = await resolve(host);
      nameless = addresses?.length === 0;
      return addresses;
    },
    ...(doFetch ? { fetch: doFetch } : {}),
  });
  if (got.ok) return null;
  if (got.reason === 'unresolved' && nameless) return 'no_site';
  if (got.reason === 'http_status' && (got.status === 404 || got.status === 410))
    return 'not_found';
  return null;
}

async function kept(db: D1Database): Promise<Kept> {
  try {
    return (JSON.parse((await metaGet(db, KEY)) ?? '{}') ?? {}) as Kept;
  } catch {
    return {};
  }
}

export async function deadLinks(
  db: D1Database,
  site: Site,
  {
    now = Date.now(),
    mayAsk = async () => true,
    ask = goneWhy,
  }: {
    now?: number;
    /** Asked before any link is, when there is one to ask: false keeps to what is known. */
    mayAsk?: () => Promise<boolean>;
    ask?: (url: string) => Promise<Why | null>;
  } = {},
): Promise<DeadLinks> {
  const urls = outsideLinks(site);
  const before = await kept(db);
  const answers: Kept = {};
  for (const url of urls) if (Object.hasOwn(before, url)) answers[url] = before[url]!;
  const due = urls.filter((url) => !(answers[url] && now - answers[url].at < LINKS_EVERY_MS));
  if (due.length > 0 && (await mayAsk())) {
    const queue = [...due];
    const work = async () => {
      for (let url = queue.shift(); url !== undefined; url = queue.shift())
        answers[url] = { at: now, why: await ask(url) };
    };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, due.length) }, work));
    await metaSet(db, KEY, JSON.stringify(answers));
  }
  const times = Object.values(answers).map((a) => a.at);
  return {
    links: urls.flatMap((url) => {
      const why = answers[url]?.why;
      return why ? [{ url, why }] : [];
    }),
    checkedAt: times.length ? Math.min(...times) : null,
  };
}
