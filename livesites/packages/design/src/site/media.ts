// A picture's video or embed (docs/specs/030-site/video-and-embeds.md): what a picture carries when it is one, and
// reading it back defensively. The links are ./media-links.ts's, the drawing ./render-media.ts's. A mode of a picture
// rather than a node type, so its place and shape stay as it changes, and an older editor reads it as the picture.
import { isRecord } from './is-record';
import {
  cardUrl,
  isEmbedApp,
  parseVideoLink,
  safeCaptionsUrl,
  stillUrl,
  websiteUrl,
  type EmbedApp,
} from './media-links';

export const MEDIA_MODES = ['video', 'embed'] as const;
/** What a picture is instead of a picture; absent, it is one. */
export type MediaMode = (typeof MEDIA_MODES)[number];

/** How a layout dresses a video or an embed: a drawn browser window, a softened cover, a wash over the whole band, a
 *  small row's still, a shelf's card, a reading column. A layout's own, so a swap changes it. */
export const MEDIA_LOOKS = ['window', 'cover', 'wash', 'row', 'card', 'column'] as const;
export type MediaLook = (typeof MEDIA_LOOKS)[number];

type StillChoice = {
  /** Still Picture: My Own (the picture's `src` or `art`); absent, the one the source names. */
  own?: true;
  /** Opens large over the page; absent, in place. */
  large?: true;
};

export type SiteVideo = StillChoice & {
  /** The link, in its canonical form: the provider and id are read from it, never stored. */
  url: string;
  title?: string;
  /** The still the provider names (https). */
  poster?: string;
  /** Its length and where it starts, whole seconds. */
  length?: number;
  start?: number;
  /** A YouTube or Vimeo player's captions on from the start. */
  captionsOn?: true;
  /** A video file's captions: an https WebVTT file. */
  captions?: string;
};

type EmbedChoice = StillChoice & {
  title?: string;
  /** Its picture before it opens (https). A file of ours keeps none: its site link draws it (render-media.ts fileStill). */
  poster?: string;
  /** When Pressed or As It Nears; absent, a website's is `press` and a file's `near`. */
  load?: 'press' | 'near';
  /** Name and Open Link off. */
  bar?: false;
};

export type SiteEmbed =
  | (EmbedChoice & {
      kind: 'web';
      url: string;
      /** The button's words; absent, "Open <title>". */
      button?: string;
    })
  | (EmbedChoice & {
      kind: 'file';
      app: EmbedApp;
      itemId: string;
      /** The file's site link (view only, no comments): never an editing link's code. */
      code: string;
      /** The file's own name when it was chosen, for the editor alone: a published page asks for it, as for the file's
       *  picture, through the site link instead (render-media.ts). `title` is only ever what a person typed. */
      name?: string;
      /** The one tab shown; absent, every tab. */
      tab?: { id: string; name: string };
    })
  | { kind: 'card'; url: string; title?: string; line?: string; poster?: string; own?: true };

export const MEDIA_LIMITS = {
  title: 200,
  line: 300,
  button: 60,
  /** A day: longer is no film. */
  seconds: 86_400,
  heightMin: 160,
  heightMax: 1600,
  /** A small raster of our own file (LIVE_POSTER_MAX_CHARS). */
  poster: 60_000,
} as const;

const words = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
const seconds = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v >= 1
    ? Math.min(MEDIA_LIMITS.seconds, Math.round(v))
    : undefined;
/** An object's set keys alone. */
const set = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export function parseVideo(v: unknown): SiteVideo | undefined {
  if (!isRecord(v)) return undefined;
  const link = parseVideoLink(v.url);
  if (!link) return undefined;
  return set<SiteVideo>({
    url: link.url,
    title: words(v.title, MEDIA_LIMITS.title),
    poster: stillUrl(v.poster),
    length: seconds(v.length),
    start: seconds(v.start) ?? link.start,
    own: v.own === true ? true : undefined,
    large: v.large === true ? true : undefined,
    captionsOn: v.captionsOn === true ? true : undefined,
    captions: link.provider === 'file' ? safeCaptionsUrl(v.captions) : undefined,
  });
}

const PART_ID = /^[A-Za-z0-9_.:-]{1,128}$/;
const CODE = /^[A-Za-z0-9_-]{1,128}$/;

export function parseEmbed(v: unknown): SiteEmbed | undefined {
  if (!isRecord(v)) return undefined;
  const load: 'press' | 'near' | undefined =
    v.load === 'press' || v.load === 'near' ? v.load : undefined;
  const still = { poster: stillUrl(v.poster), own: v.own === true ? (true as const) : undefined };
  const title = words(v.title, MEDIA_LIMITS.title);
  if (v.kind === 'card') {
    const url = cardUrl(v.url);
    return url
      ? set<SiteEmbed>({
          kind: 'card',
          url,
          title,
          line: words(v.line, MEDIA_LIMITS.line),
          ...still,
        })
      : undefined;
  }
  const choice = {
    title,
    ...still,
    large: v.large === true ? (true as const) : undefined,
    load,
    bar: v.bar === false ? (false as const) : undefined,
  };
  if (v.kind === 'web') {
    const url = websiteUrl(v.url);
    return url
      ? set<SiteEmbed>({
          kind: 'web',
          url,
          button: words(v.button, MEDIA_LIMITS.button),
          ...choice,
        })
      : undefined;
  }
  if (v.kind !== 'file' || !isEmbedApp(v.app)) return undefined;
  // A file with no code stays, drawn as gone: a site's copy keeps where it was until it is chosen again.
  const code = typeof v.code === 'string' && CODE.test(v.code) ? v.code : '';
  if (typeof v.itemId !== 'string' || !PART_ID.test(v.itemId)) return undefined;
  const tab =
    isRecord(v.tab) && typeof v.tab.id === 'string' && PART_ID.test(v.tab.id)
      ? { id: v.tab.id, name: words(v.tab.name, MEDIA_LIMITS.title) ?? '' }
      : undefined;
  return set<SiteEmbed>({
    kind: 'file',
    app: v.app,
    itemId: v.itemId,
    code,
    name: words(v.name, MEDIA_LIMITS.title),
    tab,
    ...choice,
  });
}

/**
 * When an embed loads: its own choice, else a website's on a press and a file's as the visitor gets near. A Cover
 * layout waits for a press, or its cover would never be seen.
 */
export const embedLoads = (e: SiteEmbed, look?: string): 'press' | 'near' =>
  e.kind === 'card'
    ? 'press'
    : (e.load ?? (e.kind === 'file' && look !== 'cover' ? 'near' : 'press'));

/** "4:12", "1:02:05". */
export function clock(total: number): string {
  const s = Math.max(0, Math.round(total));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** Seconds from "4:12", "1:02:05" or "90"; null for anything else. */
export function clockSeconds(text: string | undefined): number | null {
  const parts = (text ?? '').trim().split(':');
  if (parts.length > 3 || parts.some((p) => p.length < 1 || p.length > 5)) return null;
  let total = 0;
  for (const [i, p] of parts.entries()) {
    if ([...p].some((c) => c < '0' || c > '9')) return null;
    const n = Number(p);
    if (i > 0 && n > 59) return null;
    total = total * 60 + n;
  }
  return total <= MEDIA_LIMITS.seconds ? total : null;
}

/** A site with no file embed's site link, name or picture: what a stranger reads through a Community post, and what a copy
 *  carries, since a link is one site's own. The files read as gone until they are chosen again. The very same value
 *  back when it has none. */
export function withoutFileLinks<T>(value: T): T {
  if (Array.isArray(value)) {
    const next: unknown[] = value.map((v: unknown) => withoutFileLinks(v));
    return next.some((v, i) => v !== value[i]) ? (next as T) : value;
  }
  if (!isRecord(value)) return value;
  if (value.kind === 'file' && typeof value.itemId === 'string' && typeof value.code === 'string') {
    if (!value.code && !('poster' in value) && !('name' in value)) return value;
    const { poster: _poster, name: _name, ...rest } = value;
    return { ...rest, code: '' } as T;
  }
  let changed = false;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = withoutFileLinks(v);
    changed ||= out[k] !== v;
  }
  return changed ? (out as T) : value;
}
