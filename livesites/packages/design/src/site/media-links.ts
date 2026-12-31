// Which links a video or an embed may hold (docs/specs/030-site/video-and-embeds.md "Which links work"): read by the
// URL parser, then left to right by segment, never by a pattern that can look back, so a very long link costs what it
// is long. An id is taken whole or not at all, so nothing typed reaches a player's address but the id.
import { youtubePosterUrl, youtubeVideoId } from '@liveworkspace/model-core/youtube';
import { classifyHost } from '@liveworkspace/model-core/private-host';

export const LINK_MAX = 2000;
const POSTER_MAX = 60_000;

/** The apps whose files a site embeds (the platform's LIVE_EMBED_APPS). */
export const EMBED_APPS = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'liveknowledge',
] as const;
export type EmbedApp = (typeof EMBED_APPS)[number];
export const isEmbedApp = (v: unknown): v is EmbedApp =>
  typeof v === 'string' && (EMBED_APPS as readonly string[]).includes(v);

export type VideoLink =
  | { provider: 'youtube'; id: string; url: string; start?: number }
  | { provider: 'vimeo'; id: string; hash?: string; url: string; start?: number }
  | { provider: 'file'; type: 'video/mp4' | 'video/webm'; url: string; start?: undefined };

/** An absolute URL from what was typed, or null: at most LINK_MAX long, no user name or password, no control
 *  character. */
function read(v: unknown): URL | null {
  if (typeof v !== 'string') return null;
  const text = v.trim();
  if (!text || text.length > LINK_MAX) return null;
  try {
    const url = new URL(text);
    return url.username || url.password ? null : url;
  } catch {
    return null;
  }
}

const every = (s: string, ok: (c: string) => boolean) => s.length > 0 && [...s].every(ok);
const digit = (c: string) => c >= '0' && c <= '9';
const hex = (c: string) => digit(c) || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');

/** A `t` or `start` value as seconds: `90`, `90s`, `1m30s`, `1h2m3s`. */
function startOf(value: string | null): number | undefined {
  if (!value || value.length > 12) return undefined;
  let total = 0;
  let n = '';
  for (const c of value) {
    if (digit(c)) n += c;
    else {
      const unit = c === 'h' ? 3600 : c === 'm' ? 60 : c === 's' ? 1 : 0;
      if (!unit || !n) return undefined;
      total += Number(n) * unit;
      n = '';
    }
  }
  total += Number(n || 0);
  return total >= 1 && total <= 86_400 ? total : undefined;
}

/** A Vimeo link's id and an unlisted video's hash, from its path's segments. */
function vimeoOf(url: URL): { id: string; hash?: string } | null {
  const parts = url.pathname.split('/').filter(Boolean);
  let at = 0;
  if (parts[0] === 'video') at = 1;
  else if (parts[0] === 'channels') at = 2;
  else if (parts[0] === 'groups' && parts[2] === 'videos') at = 3;
  const id = parts[at] ?? '';
  if (id.length < 6 || id.length > 12 || !every(id, digit)) return null;
  const hash = parts[at + 1] ?? url.searchParams.get('h') ?? '';
  return hash.length >= 6 && hash.length <= 20 && every(hash, hex) ? { id, hash } : { id };
}

/** What a pasted video link is, or null for one that is none of the three. */
export function parseVideoLink(v: unknown): VideoLink | null {
  const url = read(v);
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) return null;
  const youtube = youtubeVideoId(url.toString());
  if (youtube) {
    const start = startOf(url.searchParams.get('t') ?? url.searchParams.get('start'));
    return {
      provider: 'youtube',
      id: youtube,
      url: `https://www.youtube.com/watch?v=${youtube}`,
      ...(start ? { start } : {}),
    };
  }
  const host = url.hostname.toLowerCase();
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const found = vimeoOf(url);
    if (!found) return null;
    const start = startOf(url.hash.startsWith('#t=') ? url.hash.slice(3) : null);
    return {
      provider: 'vimeo',
      ...found,
      url: `https://vimeo.com/${found.id}${found.hash ? `/${found.hash}` : ''}`,
      ...(start ? { start } : {}),
    };
  }
  if (url.protocol !== 'https:' || classifyHost(url.hostname).private) return null;
  const path = url.pathname.toLowerCase();
  const type = path.endsWith('.webm')
    ? 'video/webm'
    : path.endsWith('.mp4') || path.endsWith('.m4v')
      ? 'video/mp4'
      : null;
  return type ? { provider: 'file', type, url: url.toString() } : null;
}

export const VIDEO_REFUSED =
  "That isn't a video link. Paste one from YouTube or Vimeo, or a link to an MP4 or WebM file.";

/** The still a video's source names: the one kept with it, else YouTube's, which its id gives. */
export function videoPoster(video: { url: string; poster?: string }): string | undefined {
  if (video.poster) return video.poster;
  const link = parseVideoLink(video.url);
  return link?.provider === 'youtube' ? youtubePosterUrl(link.id) : undefined;
}

/** Whether a host is one of ours, whose pages are embedded as files and never framed as a website. */
export function isOurHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return [...EMBED_APPS, 'livehuddle', 'livesites', 'liveworkspace'].some(
    (app) => host === `${app}.app` || host.endsWith(`.${app}.app`),
  );
}

/** A website that may be embedded, as it is kept, or null: https on its usual port, a public name, not ours. An http
 *  link is read as https, as the published page asks for everything. */
export function websiteUrl(v: unknown): string | null {
  const url = read(v);
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:') || url.port) return null;
  const host = classifyHost(url.hostname);
  if (host.private || host.kind === 'address' || isOurHost(url.hostname)) return null;
  url.protocol = 'https:';
  return url.toString();
}

/** A link card's address: any public https page, ours included (a livehuddle Space). */
export function cardUrl(v: unknown): string | null {
  const url = read(v);
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:')) return null;
  if (classifyHost(url.hostname).private) return null;
  url.protocol = 'https:';
  return url.toString();
}

/** A file's captions: an https `.vtt` file on a public host. */
export function safeCaptionsUrl(v: unknown): string | undefined {
  const url = read(v);
  if (!url || url.protocol !== 'https:' || classifyHost(url.hostname).private) return undefined;
  return url.pathname.toLowerCase().endsWith('.vtt') ? url.toString() : undefined;
}

const RASTER = ['data:image/webp;base64,', 'data:image/jpeg;base64,', 'data:image/png;base64,'];

/** A still kept with a video or embed: an https picture, or a small raster of our own file. */
export function stillUrl(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  if (v.startsWith('data:'))
    return v.length <= POSTER_MAX && RASTER.some((r) => v.startsWith(r)) ? v : undefined;
  const url = read(v);
  return url?.protocol === 'https:' && !classifyHost(url.hostname).private
    ? url.toString()
    : undefined;
}

/** The domain a visitor reads: `tablebell.example`, never its `www.`. */
export function domainOf(address: string): string {
  try {
    const host = new URL(address).hostname;
    return host.startsWith('www.') ? host.slice(4) : host;
  } catch {
    return '';
  }
}

export const YOUTUBE_FRAME_ORIGIN = 'https://www.youtube-nocookie.com';
export const VIMEO_FRAME_ORIGIN = 'https://player.vimeo.com';

/** A player's address, asked for only once a visitor presses play. The page's own origin is added there. */
export function playerSrc(link: VideoLink, start?: number, captionsOn?: boolean): string | null {
  if (link.provider === 'youtube') {
    const q = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1', enablejsapi: '1' });
    if (start) q.set('start', String(start));
    if (captionsOn) q.set('cc_load_policy', '1');
    return `${YOUTUBE_FRAME_ORIGIN}/embed/${link.id}?${q}`;
  }
  if (link.provider === 'vimeo') {
    const q = new URLSearchParams({
      ...(link.hash ? { h: link.hash } : {}),
      autoplay: '1',
      dnt: '1',
    });
    if (captionsOn) q.set('texttrack', 'en');
    return `${VIMEO_FRAME_ORIGIN}/video/${link.id}?${q}${start ? `#t=${start}s` : ''}`;
  }
  return null;
}

/** Where a video is watched in a tab of its own, from `start`. */
export function watchUrl(link: VideoLink, start?: number): string {
  if (!start || link.provider === 'file') return link.url;
  return link.provider === 'youtube' ? `${link.url}&t=${start}s` : `${link.url}#t=${start}s`;
}
