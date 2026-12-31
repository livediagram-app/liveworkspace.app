// A site as a picture for the assistant (docs/specs/030-site/site-picture.md): the api draws the page, since it holds
// the site, its pictures and who may read them; here it becomes a PNG, with a line saying what it does not show. A
// picture that can't be drawn is that line alone, never a blank one.
import { SITE_FOOTER, SITE_HEADER, type Breakpoint, type Site } from '@livesites/design/site';
import {
  namedSitePage,
  namedSiteSection,
  type PictureSection,
} from '@livesites/design/site-picture';
import { sitePictureFacts, type SitePictureFacts } from '@livesites/api-schema';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { apiFetch } from './api';

type ImageBlock = { type: 'image'; data: string; mimeType: string };
type TextBlock = { type: 'text'; text: string };
export type PictureOf = { page?: string; section?: string; breakpoint?: Breakpoint };

/** What `page` and `ref` ask to see, or a refusal in words naming the pages there are. `page` wins over a page's
 *  ref; a ref the site view already refused never gets here. */
export function pictureAsked(
  site: Site,
  args: { page?: string | number; ref?: string; breakpoint?: Breakpoint },
): PictureOf | string {
  const at = args.breakpoint ? { breakpoint: args.breakpoint } : {};
  const section =
    args.ref !== undefined && args.page === undefined
      ? namedSiteSection(site, args.ref)
      : undefined;
  if (section) return { ...at, section: section.id };
  const wanted = args.page ?? args.ref;
  if (wanted === undefined) return at;
  const page = namedSitePage(site, wanted);
  if (page) return { ...at, page: page.id };
  const pages = site.pages.map((p, i) => `${i + 1} ${p.route} "${p.title}"`).join(', ');
  return `No page "${wanted}" on that site. Pages: ${pages}.`;
}

/** One page or section as SVG with what it leaves out, or why it can't be drawn. */
export async function siteSvg(
  env: Env,
  token: string,
  at: { siteId: string; tabId: string },
  of: PictureOf & { for: 'png' | 'view' },
): Promise<{ svg: string; facts: SitePictureFacts | null } | { why: string }> {
  const query = new URLSearchParams({ for: of.for });
  for (const key of ['page', 'section', 'breakpoint'] as const)
    if (of[key] !== undefined) query.set(key, of[key]);
  const res = await apiFetch(
    env,
    token,
    `/sites/${encodeURIComponent(at.siteId)}/tabs/${encodeURIComponent(at.tabId)}/render.svg?${query.toString()}`,
  );
  if (res.ok) return { svg: await res.text(), facts: sitePictureFacts(res.headers) };
  const body: unknown = await res.json().catch(() => null);
  const message: unknown =
    typeof body === 'object' && body ? Reflect.get(body, 'message') : undefined;
  return { why: typeof message === 'string' ? message : 'the site could not be drawn just now.' };
}

const NAMES: Record<string, string> = { [SITE_HEADER]: 'header', [SITE_FOOTER]: 'footer' };
const sectionWords = (s: PictureSection) => `${NAMES[s.kind] ?? s.kind} (${s.id})`;

/** What the picture does not show, in a line; null when it shows it all. */
export function pictureNote(facts: SitePictureFacts): string | null {
  const said: string[] = [];
  if (facts.pageHeight > facts.height)
    said.push(
      `The picture shows the top ${facts.height} px of ${facts.pageHeight} px.` +
        (facts.below.length
          ? ` Below it: ${facts.below.map(sectionWords).join(', ')}. See one with ref <its id> and image: true.`
          : ' See the rest a section at a time, with ref <section id> and image: true.'),
    );
  if (facts.notDrawnCount > 0) {
    const more = facts.notDrawnCount - facts.notDrawn.length;
    said.push(
      `Labelled blocks stand for what is not drawn here (the site holds it as it is): ${facts.notDrawn.join('; ')}${more > 0 ? `; and ${more} more` : ''}.`,
    );
  }
  if (!facts.ownType)
    said.push('The site’s fonts could not be fetched, so its words are in a stand-in face.');
  if (facts.letters.length)
    said.push(`No font here has ${facts.letters.join(' ')}: drawn as empty boxes.`);
  return said.length ? said.join(' ') : null;
}

/** The picture's blocks: a line on what it leaves out, then the PNG; or the one line saying there is none. */
export async function sitePicture(
  env: Env,
  token: string,
  at: { siteId: string; tabId: string },
  of: PictureOf,
): Promise<(TextBlock | ImageBlock)[]> {
  const none = (why: string): TextBlock[] => [{ type: 'text', text: `No picture: ${why}` }];
  try {
    const drawn = await siteSvg(env, token, at, { ...of, for: 'png' });
    if ('why' in drawn) return none(drawn.why);
    // Loaded on first use: the renderer's wasm can't load in the plain node most of this app's tests run in.
    const { svgToPngBase64 } = await import('@liveworkspace/mcp-kit/render');
    const image: ImageBlock = {
      type: 'image',
      data: await svgToPngBase64(drawn.svg),
      mimeType: 'image/png',
    };
    const note = drawn.facts ? pictureNote(drawn.facts) : null;
    return note ? [{ type: 'text', text: note }, image] : [image];
  } catch (err) {
    console.warn('[mcp] site picture failed', { error: String(err) });
    return none('the site could not be drawn just now.');
  }
}
