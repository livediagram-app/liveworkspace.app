// A site's fonts for a publish (docs/specs/040-publishing/publishing.md "Fonts", blueprint publish-api.md step 3):
// the Theme's faces read once from Google Fonts with a WOFF2-capable user agent, the `latin` and `latin-ext` subsets
// kept, each file stored once for every site at `fonts/<sha>.woff2` and served by the host from the site's own
// address, so a visitor's browser never asks Google. Remembered per stylesheet in `publish_meta`.

import { sha256Hex, type FontFile } from '@livesites/site-build';
import { FETCH_TIMEOUT_MS } from './constants';
import { metaGet, metaSet } from './publish-schema';

/** A browser Google Fonts answers with WOFF2 for. */
const WOFF2_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const SUBSETS = new Set(['latin', 'latin-ext']);
const FONT_MAX_BYTES = 2 * 1024 * 1024;

export type ParsedFace = {
  subset: string;
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  url: string;
  unicodeRange?: string;
};

/** The faces of a Google Fonts stylesheet, each with the subset its comment names. Pure. */
export function parseFontCss(css: string): ParsedFace[] {
  const faces: ParsedFace[] = [];
  const re = /\/\*\s*([a-z-]+)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g;
  for (const m of css.matchAll(re)) {
    const body = m[2]!;
    const prop = (name: string) => new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(body)?.[1]?.trim();
    const family = prop('font-family')?.replace(/^['"]|['"]$/g, '');
    const url = /url\((https:\/\/fonts\.gstatic\.com\/[^)\s]+\.woff2)\)/.exec(body)?.[1];
    const weight = Number(prop('font-weight') ?? 400);
    if (!family || !url || !Number.isFinite(weight)) continue;
    faces.push({
      subset: m[1]!,
      family,
      weight,
      style: prop('font-style') === 'italic' ? 'italic' : 'normal',
      url,
      ...(prop('unicode-range') ? { unicodeRange: prop('unicode-range') } : {}),
    });
  }
  return faces;
}

async function fetchCapped(
  url: string,
  doFetch: typeof fetch,
  init: RequestInit = {},
): Promise<ArrayBuffer | null> {
  try {
    const res = await doFetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    return buf.byteLength > FONT_MAX_BYTES ? null : buf;
  } catch {
    return null;
  }
}

/** The site's font files, stored; empty when Google Fonts can't be reached (system faces stand in, and the publish
 *  says so). */
export async function ensureFonts(
  db: D1Database,
  bucket: R2Bucket,
  href: string,
  doFetch: typeof fetch = fetch,
): Promise<{ fonts: FontFile[]; reached: boolean }> {
  if (!href) return { fonts: [], reached: true };
  const remembered = await metaGet(db, `fonts:${href}`);
  if (remembered) return { fonts: JSON.parse(remembered) as FontFile[], reached: true };
  const cssBuf = await fetchCapped(href, doFetch, {
    headers: { 'User-Agent': WOFF2_AGENT, Accept: 'text/css' },
  });
  if (!cssBuf) return { fonts: [], reached: false };
  const faces = parseFontCss(new TextDecoder().decode(cssBuf)).filter((f) => SUBSETS.has(f.subset));
  const byUrl = new Map<string, { sha: string; bytes: number } | null>();
  const fonts: FontFile[] = [];
  for (const face of faces) {
    if (!byUrl.has(face.url)) {
      const buf = await fetchCapped(face.url, doFetch);
      if (!buf) {
        byUrl.set(face.url, null);
      } else {
        const sha = await sha256Hex(buf);
        const key = `fonts/${sha}.woff2`;
        if (!(await bucket.head(key)))
          await bucket.put(key, buf, {
            httpMetadata: {
              contentType: 'font/woff2',
              cacheControl: 'public, max-age=31536000, immutable',
            },
          });
        byUrl.set(face.url, { sha, bytes: buf.byteLength });
      }
    }
    const file = byUrl.get(face.url);
    if (!file) return { fonts: [], reached: false };
    fonts.push({
      family: face.family,
      weight: face.weight,
      style: face.style,
      sha: file.sha,
      bytes: file.bytes,
      ...(face.unicodeRange ? { unicodeRange: face.unicodeRange } : {}),
    });
  }
  await metaSet(db, `fonts:${href}`, JSON.stringify(fonts));
  return { fonts, reached: true };
}
