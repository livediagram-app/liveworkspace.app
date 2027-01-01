// An example site built and packed for the host (docs/specs/040-publishing/blueprints/host.md "Example sites"): the
// same static build every published site takes (@livesites/site-build), its files, pictures and fonts in one JSON text
// the host reads only when one of the three is asked for. Runs in Node, at the host's build and in tests.
import { readFileSync } from 'node:fs';
import {
  freeAddressOrigin,
  type ExampleSiteName,
  type PackedSite,
} from '@livesites/api-schema/publish';
import { renderSitePage } from '@livesites/design/site';
import {
  buildSite,
  sha256Hex,
  type BuildAssets,
  type BuildResult,
  type FontFile,
} from '@livesites/site-build';
import { EXAMPLE_SITE_DOCS } from './index';

/** The basic Latin subset Google Fonts serves, which the files in ../fonts are. */
const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
/** The three families' files (../fonts/README.md): a variable one is every weight named. */
const FONT_FILES: Readonly<Record<string, { family: string; file: string; weights: number[] }>> = {
  fraunces: { family: 'Fraunces', file: 'fraunces-500.woff2', weights: [500] },
  inter: { family: 'Inter', file: 'inter.woff2', weights: [400, 500, 600, 700] },
  archivo: { family: 'Archivo', file: 'archivo.woff2', weights: [400, 500, 600, 700, 800] },
};

/** The width a drawing is named at: it is sharp at every size, so a page asks for one file whatever the screen. */
const PICTURE_WIDTH = 480;

/** The day the sitemap would carry; the pack has no sitemap, so nothing shows it. */
const BUILT_AT = '2027-01-01T00:00:00.000Z';

/** Files an example leaves out: it is in no sitemap, and a robots.txt under a path is read by nobody. */
const LEFT_OUT = new Set(['sitemap.xml', 'robots.txt']);

export type BuiltExample = BuildResult & { packed: PackedSite };

export async function buildExampleSite(name: ExampleSiteName): Promise<BuiltExample> {
  const { site, pictures } = EXAMPLE_SITE_DOCS[name];
  const images: BuildAssets['images'] = {};
  const media: Record<string, string> = {};
  for (const [id, { width, height, svg }] of Object.entries(pictures)) {
    const sha = await sha256Hex(svg);
    media[sha] = svg;
    images[`/pictures/${id}`] = {
      sha,
      width: PICTURE_WIDTH,
      height: Math.round((PICTURE_WIDTH * height) / width),
      contentType: 'image/svg+xml',
      bytes: svg.length,
    };
  }
  const fonts: FontFile[] = [];
  const fontFiles: Record<string, string> = {};
  for (const id of new Set([site.theme.type.heading, site.theme.type.body])) {
    const face = FONT_FILES[id];
    if (!face) throw new Error(`No font file for ${id}`);
    const bytes = readFileSync(new URL(`../fonts/${face.file}`, import.meta.url));
    const sha = await sha256Hex(new Uint8Array(bytes));
    fontFiles[sha] = bytes.toString('base64');
    for (const weight of face.weights)
      fonts.push({
        family: face.family,
        weight,
        style: 'normal',
        sha,
        unicodeRange: LATIN,
        bytes: bytes.byteLength,
      });
  }
  const built = await buildSite({
    site,
    siteId: name,
    builtAt: BUILT_AT,
    origin: freeAddressOrigin('https://www.livesites.app', name),
    free: true,
    badge: true,
    assets: { images, fonts },
    render: (s, pageId, extras) => renderSitePage(s, pageId, extras),
  });
  const files = Object.fromEntries(
    built.files
      .filter((f) => !LEFT_OUT.has(f.path))
      .map((f) => [f.path, { type: f.contentType, hash: f.hash, body: f.body }]),
  );
  return { ...built, packed: { files, media, fonts: fontFiles } };
}

/** The pack as the host's module holds it. */
export const packExampleSite = async (name: ExampleSiteName): Promise<string> =>
  JSON.stringify((await buildExampleSite(name)).packed);
