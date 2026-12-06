// An embedded file's picture on the public site (docs/specs/030-knowledgebase/publishing.md "Embedded files on the
// public site"; blueprint P42, P43): the file's own vector preview, asked of the media service when the page is drawn
// (never per read), in the light and the dark appearance, cleaned as an untrusted SVG, kept in the published snapshot
// and served under the site at /kb/<site>/media/<id> like every other published picture (`img-src 'self'`). Asked
// only for a file the index has cleared (published-embeds.ts askEmbedScopes); the media service asks the index again
// before it draws one.
import { PREVIEW_APPEARANCES, type PreviewAppearance } from '@liveworkspace/media';
import { mediaClient } from '../media';
import type { DocumentEnv } from '../types';

/** The largest preview kept, in characters: a bigger one shows the embed's poster instead. A C4 diagram's is about
 *  25 KB; the cap leaves room for a dense one and keeps a page's snapshot row well inside the store's limits. */
export const EMBED_SVG_MAX_CHARS = 400_000;

/** How long one file's two pictures may take before the page is drawn without them (and again at the next read). */
const EMBED_PICTURE_TIMEOUT_MS = 8_000;

/** How many files' pictures are asked at once. */
const EMBED_PICTURE_CONCURRENCY = 6;

const ID = /^ep-(\d{1,16})-(light|dark)-([A-Za-z0-9_-]{1,64})$/;

/** A picture's id: the file, the appearance and the version it was drawn at, so a newer drawing is a new address. */
export const embedPictureId = (itemId: string, appearance: PreviewAppearance, version: number) =>
  `ep-${Math.max(0, Math.floor(version))}-${appearance}-${itemId}`;

export const isEmbedPictureId = (id: string): boolean => ID.test(id);

/** One kept picture: its id and its cleaned SVG. */
export type KeptPicture = { image: string; svg: string };

/** A file's pictures, light and (when drawn) dark. */
export type EmbedPicture = { light: KeptPicture; dark: KeptPicture | null };

/** What drawing a batch's pictures learned: each file's pictures, and per file the version a page records for it
 *  (the index's `updatedAt` it was drawn at, or 0 when the service could not be asked, so it is asked again). */
export type EmbedPictures = {
  pictures: Map<string, EmbedPicture>;
  versions: Map<string, number>;
  failed: Set<string>;
};

// A comment, and the elements a picture never keeps, with everything inside them.
const BLOCKED_NAMES = 'script|foreignObject|iframe|object|embed|audio|video';
const BLOCKED = new RegExp(`<!--|<(${BLOCKED_NAMES})\\b[^<>]*>`, 'gi');
const STILL_BLOCKED = new RegExp(`<(${BLOCKED_NAMES})\\b`, 'i');

// What may load something: a link or source attribute, and a CSS url(). What follows each is read left to right by
// allowedRef, never by a regex, so each costs the same whatever follows.
const LOADING_ATTRIBUTE = /(?<=\s)(xlink:href|href|src)\s*=\s*(["'])/gi;
const LOADING_URL = /url\(\s*(["']?)/gi;
// An animation's target: one that sets a link would load (or run) whatever its `to` or `values` say.
const ANIMATED_NAME = /(?<=\s)attributeName\s*=\s*(["'])/gi;

/** The references a picture keeps, lower-cased: an in-picture fragment (a gradient, a marker, a `use`) and a raster
 *  data image. Anything else (another scheme, a data image that is SVG or text, an entity-encoded one, a web address)
 *  is made inert. An allow-list, so a scheme nobody listed (javascript:, vbscript:, data:text/html) never passes. */
const ALLOWED_REFS = [
  '#',
  'data:image/png;base64,',
  'data:image/jpeg;base64,',
  'data:image/gif;base64,',
  'data:image/webp;base64,',
];

/** Where the value starting at `at` begins, past the blanks and control characters a browser skips there. */
function skipBlank(svg: string, at: number): number {
  let i = at;
  while (i < svg.length && svg.charCodeAt(i) <= 0x20) i += 1;
  return i;
}

const startsWithFolded = (svg: string, at: number, prefix: string): boolean =>
  svg.slice(at, at + prefix.length).toLowerCase() === prefix;

/** Whether the value starting at `at` is a reference a picture keeps. */
function allowedRef(svg: string, at: number): boolean {
  const from = skipBlank(svg, at);
  return ALLOWED_REFS.some((prefix) => startsWithFolded(svg, from, prefix));
}

/** Whether the animation target starting at `at` is a link (`href` or `xlink:href`). */
function animatesLink(svg: string, at: number): boolean {
  let from = skipBlank(svg, at);
  if (startsWithFolded(svg, from, 'xlink:')) from += 6;
  return startsWithFolded(svg, from, 'href');
}

/** `svg` without comments and the BLOCKED elements, in one pass: each one's close is looked for once, from where it
 *  opens, so the work stays linear. One left open is refused (null), not searched for again. */
function withoutBlocked(svg: string): string | null {
  const lower = svg.toLowerCase();
  let out = '';
  let from = 0;
  BLOCKED.lastIndex = 0;
  for (let m = BLOCKED.exec(svg); m; m = BLOCKED.exec(svg)) {
    out += svg.slice(from, m.index);
    if (m[0] === '<!--') {
      const at = svg.indexOf('-->', m.index + 4);
      if (at < 0) return null;
      from = at + 3;
    } else if (m[0].endsWith('/>')) {
      from = m.index + m[0].length;
    } else {
      const close = `</${m[1]!.toLowerCase()}`;
      const at = lower.indexOf(close, m.index + m[0].length);
      if (at < 0) return null;
      const end = lower.indexOf('>', at);
      if (end < 0) return null;
      from = end + 1;
    }
    BLOCKED.lastIndex = from;
  }
  return out + svg.slice(from);
}

/** An SVG from another app, made safe to serve as a picture: no script, no event handler, no foreign content, no
 *  reference outside itself but a raster data image, no entity. Null when it is not one SVG, or is too big. The
 *  answer is also served with a sandboxing CSP and only ever placed in an <img>, where nothing in it runs. */
export function cleanEmbedSvg(text: string): string | null {
  if (text.length === 0 || text.length > EMBED_SVG_MAX_CHARS) return null;
  if (/<!(DOCTYPE|ENTITY)/i.test(text)) return null;
  const body = text.replace(/^\s*<\?xml[^>]*\?>\s*/, '');
  if (!/^<svg[\s>]/i.test(body)) return null;
  const kept = withoutBlocked(body);
  if (kept === null || STILL_BLOCKED.test(kept)) return null;
  // Each pass renames or defuses what it finds and keeps the rest as it is, so none searches past its own match:
  // an event handler becomes an inert data attribute, a link out an inert `data-x-<name>` (its value kept, loading
  // nothing), a url() out a fragment that names nothing, an animation of a link an inert attribute (so it animates
  // nothing), an @import an at-rule nobody reads.
  const svg = kept
    .replace(/(?<=\s)on([a-z]+)\s*=/gi, 'data-x-$1=')
    .replace(
      LOADING_ATTRIBUTE,
      (all: string, name: string, quote: string, at: number, whole: string) =>
        allowedRef(whole, at + all.length) ? all : `data-x-${name.replace(':', '-')}=${quote}`,
    )
    .replace(LOADING_URL, (all: string, quote: string, at: number, whole: string) =>
      allowedRef(whole, at + all.length) ? all : `url(${quote}#x-`,
    )
    .replace(ANIMATED_NAME, (all: string, quote: string, at: number, whole: string) =>
      animatesLink(whole, at + all.length) ? `data-x-attributename=${quote}` : all,
    )
    .replace(/@import/gi, '@x-import');
  // A closing tag must still be there: a cut-off answer is not drawn.
  return /<\/svg>\s*$/i.test(svg) ? svg.trim() : null;
}

const timeout = <T>(work: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });

type Drawn = { version: number; picture: EmbedPicture | null };

// One file's two pictures. Null picture: nothing to draw, or outside the knowledgebase's scope.
async function drawOne(
  media: NonNullable<ReturnType<typeof mediaClient>>,
  documentId: string,
  itemId: string,
  updatedAt: number,
): Promise<Drawn> {
  const [light, dark] = await timeout(
    Promise.all(
      PREVIEW_APPEARANCES.map((appearance) => media.embedPreview(documentId, itemId, appearance)),
    ),
    EMBED_PICTURE_TIMEOUT_MS,
  );
  const version = Math.max(updatedAt, light?.version ?? 0);
  const kept = (answer: typeof light, appearance: PreviewAppearance): KeptPicture | null => {
    const svg = answer ? cleanEmbedSvg(answer.svg) : null;
    return svg ? { image: embedPictureId(itemId, appearance, version), svg } : null;
  };
  const lightPicture = kept(light, 'light');
  return {
    version,
    picture: lightPicture ? { light: lightPicture, dark: kept(dark, 'dark') } : null,
  };
}

/** The pictures of the files `shown` (id to the index's `updatedAt`), skipping those in `memo` (drawn already in this
 *  refresh) and adding to it. With no media service (no key: a local run without one, a test), none is drawn and
 *  nothing is failed: each embed shows its poster. */
export async function drawEmbedPictures(
  env: DocumentEnv,
  documentId: string,
  shown: ReadonlyMap<string, number>,
  memo: EmbedPictures,
): Promise<void> {
  const media = mediaClient(env);
  const due = [...shown].filter(([id]) => !memo.versions.has(id) && !memo.failed.has(id));
  if (!media || due.length === 0) {
    if (!media) for (const [id, updatedAt] of due) memo.versions.set(id, updatedAt);
    return;
  }
  for (let i = 0; i < due.length; i += EMBED_PICTURE_CONCURRENCY) {
    const chunk = due.slice(i, i + EMBED_PICTURE_CONCURRENCY);
    const drawn = await Promise.allSettled(
      chunk.map(([id, updatedAt]) => drawOne(media, documentId, id, updatedAt)),
    );
    drawn.forEach((result, n) => {
      const [id] = chunk[n]!;
      if (result.status === 'fulfilled') {
        memo.versions.set(id, result.value.version);
        if (result.value.picture) memo.pictures.set(id, result.value.picture);
        return;
      }
      memo.failed.add(id);
      memo.versions.set(id, 0);
      console.warn('[publishing] embed_picture_failed', {
        documentId,
        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
    });
  }
}

export const noEmbedPictures = (): EmbedPictures => ({
  pictures: new Map(),
  versions: new Map(),
  failed: new Set(),
});
