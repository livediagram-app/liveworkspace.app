// A site drawn as a picture (docs/specs/030-site/site-picture.md): what its page needs is read here, its pictures
// through the rules the site serves them by, its connected sections as the person asking and its faces from Google
// Fonts, and `@livesites/design/site-picture` draws it. For the tab's `render.svg` (an agent's PNG, the CLI, the
// interactive view) and the Explorer's preview (thumbnail.ts).
import { embedImages, type EmbedImageLimits } from '@liveworkspace/api-kit/embed-images';
import { previewFonts } from '@liveworkspace/api-kit/preview-fonts';
import type { ConnectedReader } from '@liveworkspace/connected-content';
import { mapLimit, CONNECTED_LIMITS } from '@liveworkspace/connected-content';
import { imageDimensions, sniffImageType } from '@liveworkspace/media';
import { pictureOrientation } from '@liveworkspace/media/orientation';
import { setConceptDrawer, type ConnectedState, type Site } from '@livesites/design/site';
import { drawConcept } from '@livesites/design/concept-draw';
import {
  prepareSitePicture,
  readFont,
  type PictureAsked,
  type PictureGiven,
  type PreparedPicture,
  type SitePicture,
} from '@livesites/design/site-picture';
import { readConnected } from './connected/publish-connected';
import { servableImageIds } from './db';
import { mediaClient } from './media';
import { fetchWebPicture, mediaIdOf, sourceOfPicture } from './publish/pictures';
import type { SiteEnv } from './types';

// A Concept Graphic section's picture is drawn by the canvas export's renderer (section-library.md "Concept graphics").
setConceptDrawer(drawConcept);

export type PictureReads = {
  limits: EmbedImageLimits;
  /** The picture is for resvg, which reads no WebP. */
  png?: boolean;
  /** Pictures at outside addresses are fetched, by the guarded fetch. */
  web?: boolean;
  /** Reads connected sections as the person asking; null when this caller can't. Absent reads none. */
  reader?: ConnectedReader | null;
};

/** How long one outside picture is waited for. */
const WEB_PICTURE_TIMEOUT_MS = 5000;
// EXIF orientations 5 to 8 lie on their side: the picture shows as tall as it is stored wide.
const SIDEWAYS = 5;

const ownOrigins = (env: SiteEnv): string[] => [
  env.APP_BASE_URL ?? 'https://www.livesites.app',
  'https://livesites.app',
  'https://www.livesites.app',
];

/** The page's connected sections as this person may read them: its content, or why there is none, by section. */
async function connectedOf(
  site: Site,
  asked: PictureAsked,
  reader: ConnectedReader | null,
): Promise<{ states: Record<string, ConnectedState>; pictures: Set<string> }> {
  const states: Record<string, ConnectedState> = {};
  const pictures = new Set<string>();
  const drawn = site.sections.filter(
    (s) => s.source && (asked.sectionId ? s.id === asked.sectionId : s.pageId === asked.pageId),
  );
  await mapLimit(drawn, CONNECTED_LIMITS.concurrency, async (section) => {
    if (!reader) {
      states[section.id] = { error: 'Connected content is drawn only for a signed-in person.' };
      return;
    }
    const read = await readConnected({ ...site, sections: [section] }, reader);
    const content = read.content[section.id];
    states[section.id] = content ?? {
      error: read.problems[0]?.message ?? "This section's content couldn't be read.",
    };
    for (const p of read.pictures) pictures.add(p);
  });
  return { states, pictures };
}

/** An inline picture's own size, from its bytes or, for an SVG, its root. */
function inlineSize(src: string): { width: number; height: number } | null {
  const comma = src.indexOf(',');
  try {
    const raw = src.slice(comma + 1);
    const text = src.slice(0, comma).endsWith(';base64') ? atob(raw) : decodeURIComponent(raw);
    if (!src.startsWith('data:image/svg')) {
      const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
      return sizeOf(bytes);
    }
    const root = text.slice(text.indexOf('<svg'), text.indexOf('>', text.indexOf('<svg')));
    const box = /\sviewBox="([^"]*)"/
      .exec(root)?.[1]
      ?.trim()
      .split(/[\s,]+/)
      .map(Number);
    const [width, height] = [box?.[2], box?.[3]].map((n, i) =>
      n && n > 0
        ? n
        : parseFloat(new RegExp(`\\s${i ? 'height' : 'width'}="([^"]*)"`).exec(root)?.[1] ?? ''),
    );
    return width && height && width > 0 && height > 0 ? { width, height } : null;
  } catch {
    return null;
  }
}

/** A picture's size as it shows, a photo stored on its side stood up. */
function sizeOf(bytes: Uint8Array): { width: number; height: number } | null {
  const type = sniffImageType(bytes);
  const size = type ? imageDimensions(bytes, type) : null;
  if (!size) return null;
  return pictureOrientation(bytes) >= SIDEWAYS ? { width: size.height, height: size.width } : size;
}

/** Every picture the page names, ready to draw or with why it is not. */
async function picturesOf(
  env: SiteEnv,
  siteId: string,
  addresses: readonly string[],
  connected: ReadonlySet<string>,
  reads: PictureReads,
): Promise<Map<string, PictureGiven>> {
  const out = new Map<string, PictureGiven>();
  const wanted: string[] = [];
  for (const src of addresses) {
    if (!src.startsWith('data:')) {
      wanted.push(src);
      continue;
    }
    const size = inlineSize(src);
    out.set(src, size ? { href: src, ...size } : { missing: 'it could not be read' });
  }
  const media = mediaClient(env);
  const idOf = new Map(wanted.map((a) => [a, mediaIdOf(a, ownOrigins(env))] as const));
  const ids = [...new Set([...idOf.values()].filter((id): id is string => !!id))];
  const servable = await servableImageIds(env, siteId, ids);
  const sizes = new Map<string, { width: number; height: number }>();
  const why = new Map<string, string>();
  const bytesOf = async (address: string): Promise<ArrayBuffer | null> => {
    const id = idOf.get(address);
    if (id) {
      // Only one the site may serve, or one a connected read gave this person.
      if (!servable.has(id) && !connected.has(address)) return null;
      // Named for whose picture it is, the connected item or the site: a moved one may hold its space's own copy
      // (media.md "Pictures follow their file").
      const object = await media?.bytes(id, sourceOfPicture(address, connected) ?? siteId);
      return object?.body ? new Response(object.body).arrayBuffer() : null;
    }
    if (!reads.web) {
      why.set(address, 'it is at an outside address');
      return null;
    }
    const got = await fetchWebPicture(address, {
      timeoutMs: WEB_PICTURE_TIMEOUT_MS,
      ...(reads.limits.maxBytesPerImage ? { maxBytes: reads.limits.maxBytesPerImage } : {}),
    });
    if (!got) why.set(address, 'its address did not answer with a picture in time');
    return got ? got.slice().buffer : null;
  };
  const read = await embedImages(
    wanted,
    async (address) => {
      const buffer = await bytesOf(address);
      if (!buffer) return null;
      const bytes = new Uint8Array(buffer);
      const type = sniffImageType(bytes);
      const size = sizeOf(bytes);
      if (!type || !size) return null;
      if (reads.png && type === 'image/webp') {
        why.set(address, 'a WebP picture shows on the site but not in this PNG');
        return null;
      }
      sizes.set(address, size);
      return { bytes: buffer, contentType: type };
    },
    {
      ...reads.limits,
      onOverLimit: (address) => why.set(address, 'it is too large to draw here'),
    },
  );
  for (const address of wanted) {
    const href = read.get(address);
    const size = sizes.get(address);
    out.set(
      address,
      href && size
        ? { href, ...size }
        : { missing: why.get(address) ?? 'it was not found, or this site may not show it' },
    );
  }
  return out;
}

async function facesOf(fonts: PreparedPicture['fonts']) {
  const table = fonts.map((f) => ({
    // Inter too: the shared fetch leaves out the one its PNG renderer carries, by this id.
    id: `site-${f.id}`,
    google: `${f.family.replace(/ /g, '+')}:wght@${f.weights.join(';')}`,
  }));
  const files = await previewFonts(
    table.map((f) => f.id),
    table,
  );
  return files.flatMap((bytes) => readFont(bytes) ?? []);
}

/** The page (or the section) asked for, drawn, or null when the site has none such. */
export async function drawSitePicture(
  env: SiteEnv,
  siteId: string,
  site: Site,
  asked: PictureAsked,
  reads: PictureReads,
): Promise<SitePicture | null> {
  const connected =
    reads.reader === undefined
      ? { states: {}, pictures: new Set<string>() }
      : await connectedOf(site, asked, reads.reader);
  const prepared = prepareSitePicture(site, { ...asked, connected: connected.states });
  if (!prepared) return null;
  const [pictures, faces] = await Promise.all([
    picturesOf(env, siteId, prepared.pictures, connected.pictures, reads),
    facesOf(prepared.fonts),
  ]);
  return prepared.draw({ faces, pictures });
}
