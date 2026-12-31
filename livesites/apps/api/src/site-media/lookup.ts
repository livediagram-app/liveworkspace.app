// What a link a person pasted is (docs/specs/030-site/video-and-embeds.md "Which links work", "In the editor"), for the
// editor's Add a Video and Add an Embed, an agent's set_media and each publish. A video's title, still and length come
// from its provider's oEmbed; a website's, and whether it may be framed, from its page. Every outside read goes through
// the platform's guarded fetches (api-kit public-fetch.ts, unfurl-fetch.ts) and nothing is kept.
import { fetchPublicBytes, type PublicFetchOptions } from '@liveworkspace/api-kit/public-fetch';
import { unfurl } from '@liveworkspace/api-kit/unfurl-fetch';
import {
  APP_ITEMS,
  appOfAnyOrigin,
  appOfSite,
  siteHrefFrom,
  siteOfApp,
  type AppName,
} from '@liveworkspace/sites';
import {
  cardUrl,
  domainOf,
  isEmbedApp,
  parseVideoLink,
  stillUrl,
  videoPoster,
  websiteUrl,
  type EmbedApp,
  type VideoLink,
} from '@livesites/design/site';
import { impersonates, unesc } from '@livesites/site-build';
import { SITE_MEDIA_WORDS, type FoundPage, type SiteMediaFound } from '@livesites/api-schema';

export const MEDIA_USER_AGENT = 'livesites-embed/1.0 (+https://www.livesites.app)';
const OEMBED_MAX_BYTES = 64 * 1024;
const OEMBED_TIMEOUT_MS = 8_000;

export type LookupOptions = Pick<PublicFetchOptions, 'resolve' | 'fetch'>;

/** Where one of our own files' embed and its page are, from the app's own address (a staging site names staging). */
export function fileHrefFrom(appOrigin: string) {
  const host = new URL(appOrigin).host;
  return (app: EmbedApp, code: string) => {
    const site = siteOfApp(app);
    const origin = new URL(siteHrefFrom(site, site.url, host)).origin;
    const c = encodeURIComponent(code);
    return {
      // `readonly=1`: a viewer whatever the link, as an unfolded share link is.
      frame: `${origin}${(APP_ITEMS[app].share.embedPath ?? '').replace(':code', c)}&readonly=1`,
      open: `${origin}${APP_ITEMS[app].sharePath}${c}`,
    };
  };
}

const PART = /^[A-Za-z0-9_.:-]{1,128}$/;

/** One of our own apps' links: the file by its share code or its own address, or null for another page of theirs. */
export function ourFileOf(raw: string): { app: AppName; code?: string; itemId?: string } | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const site = appOfAnyOrigin(url.origin);
  const app = site ? appOfSite(site) : null;
  if (!app) return null;
  const code = url.searchParams.get('s') ?? '';
  const [sharePath] = APP_ITEMS[app].sharePath.split('?');
  if (PART.test(code) && (url.pathname === sharePath || url.pathname === '/embed'))
    return { app, code };
  const { itemPath } = APP_ITEMS[app];
  const id = url.pathname.startsWith(itemPath)
    ? url.pathname.slice(itemPath.length).split('/')[0]!
    : '';
  // A file's own address with a share code beside it is the link's (the bar's address after one opens).
  if (PART.test(id) && id !== 'shared')
    return PART.test(code) ? { app, code } : { app, itemId: id };
  return null;
}

type Oembed =
  | { state: 'found'; title?: string; poster?: string; length?: number }
  /** Removed or private; or its owner lets it play only on its own site; or nothing answered. */
  | { state: 'gone' | 'tab-only' | 'unknown' };

const text = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;

/** What a YouTube or Vimeo video's provider says of it. */
export async function videoInfo(
  link: Exclude<VideoLink, { provider: 'file' }>,
  options: LookupOptions = {},
): Promise<Oembed> {
  const at =
    link.provider === 'youtube'
      ? 'https://www.youtube.com/oembed'
      : 'https://vimeo.com/api/oembed.json';
  const got = await fetchPublicBytes(`${at}?format=json&url=${encodeURIComponent(link.url)}`, {
    maxBytes: OEMBED_MAX_BYTES,
    timeoutMs: OEMBED_TIMEOUT_MS,
    headers: { Accept: 'application/json', 'User-Agent': MEDIA_USER_AGENT },
    ...options,
  });
  if (!got.ok) {
    if (got.status === 404 || got.status === 400) return { state: 'gone' };
    if (link.provider === 'youtube' && got.status === 403) return { state: 'gone' };
    if (link.provider === 'youtube' && got.status === 401) return { state: 'tab-only' };
    return { state: 'unknown' };
  }
  try {
    const o = JSON.parse(new TextDecoder().decode(got.bytes)) as Record<string, unknown>;
    const title = text(o.title, 200);
    const poster = stillUrl(o.thumbnail_url);
    const length =
      typeof o.duration === 'number' && o.duration >= 1 ? Math.round(o.duration) : undefined;
    return {
      state: 'found',
      ...(title ? { title } : {}),
      ...(poster ? { poster } : {}),
      ...(length ? { length } : {}),
    };
  } catch {
    return { state: 'unknown' };
  }
}

type PageInfo = { page: FoundPage; frames: boolean; answered: boolean } | null;

/** What a public page says of itself, and whether any website may frame it; null for an address that isn't public. */
export async function pageInfo(url: string, options: LookupOptions = {}): Promise<PageInfo> {
  const out = await unfurl(new URL(url), MEDIA_USER_AGENT, options);
  if ('disallowed' in out) return null;
  const { result, page } = out;
  // The unfurl reads a page's head as written, references and all.
  const read = (v: unknown) => (typeof v === 'string' ? unesc(v) : v);
  const title = text(read(result.title), 200);
  const line = text(read(result.description), 300);
  const poster = stillUrl(read(result.image));
  return {
    page: {
      url: result.url,
      ...(title ? { title } : {}),
      ...(line ? { line } : {}),
      ...(poster ? { poster } : {}),
    },
    frames: page ? page.frames && page.status < 400 : true,
    answered: !!page,
  };
}

const fileTitle = (url: string) => {
  const name = decodeURIComponentSafe(new URL(url).pathname.split('/').pop() ?? '');
  const dot = name.lastIndexOf('.');
  return (dot > 0 ? name.slice(0, dot) : name).replaceAll('-', ' ').replaceAll('_', ' ').trim();
};
function decodeURIComponentSafe(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

export type LookupRefused = { status: number; error: string; message: string };

/** What `raw` is, or why it can't be used, in words. */
export async function lookUpMedia(
  raw: string,
  options: LookupOptions = {},
): Promise<{ found: SiteMediaFound } | LookupRefused> {
  const link = parseVideoLink(raw);
  if (link) {
    const base = { url: link.url, ...(link.start ? { start: link.start } : {}) };
    if (link.provider === 'file') {
      const title = fileTitle(link.url);
      return {
        found: { kind: 'video', provider: 'file', video: { ...base, ...(title ? { title } : {}) } },
      };
    }
    const info = await videoInfo(link, options);
    if (info.state === 'gone')
      return { found: { kind: 'video', provider: link.provider, video: base, gone: true } };
    const poster = (info.state === 'found' ? info.poster : undefined) ?? videoPoster(base);
    return {
      found: {
        kind: 'video',
        provider: link.provider,
        video: {
          ...base,
          ...(info.state === 'found' && info.title ? { title: info.title } : {}),
          ...(info.state === 'found' && info.length ? { length: info.length } : {}),
          ...(poster ? { poster } : {}),
        },
      },
    };
  }
  const ours = ourFileOf(raw);
  if (ours && isEmbedApp(ours.app)) return { found: { kind: 'file', ...ours } };
  const site = websiteUrl(raw);
  // A page of ours that is no file to embed (a livehuddle Space, a published site): a link card.
  const address = site ?? cardUrl(raw);
  if (!address) {
    const whole = /^https?:\/\//i.test(raw.trim());
    return whole
      ? { status: 422, error: 'not_allowed', message: SITE_MEDIA_WORDS.notAllowed }
      : { status: 422, error: 'not_a_link', message: SITE_MEDIA_WORDS.notALink };
  }
  if (!site && !ours && !appOfAnyOrigin(new URL(address).origin))
    return { status: 422, error: 'not_allowed', message: SITE_MEDIA_WORDS.notAllowed };
  const info = await pageInfo(address, options);
  if (!info) return { status: 422, error: 'not_allowed', message: SITE_MEDIA_WORDS.notAllowed };
  // Where it went: a page that sends its visitors to another address is framed at that one.
  const landed = site ? websiteUrl(info.page.url) : cardUrl(info.page.url);
  if (!landed) return { status: 422, error: 'not_allowed', message: SITE_MEDIA_WORDS.notAllowed };
  if (site && impersonates(landed))
    return { status: 422, error: 'lookalike', message: SITE_MEDIA_WORDS.lookalike };
  const page = { ...info.page, url: landed };
  const domain = domainOf(landed);
  if (!site) return { found: { kind: 'card', page, domain } };
  if (!info.answered)
    return { status: 422, error: 'unreachable', message: SITE_MEDIA_WORDS.unreachable };
  return {
    found: { kind: 'website', page, domain, ...(info.frames ? {} : { refuses: true as const }) },
  };
}
