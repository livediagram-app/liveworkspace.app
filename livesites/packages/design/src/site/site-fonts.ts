// The weights a site's pages set its two faces in, so a published page loads those and no more (theme-studio.md "Only
// what a page uses"). The editor's frames load every weight of the site's faces, so a weight tried is there at once.
import { bodyFontId, googleFontsHref, snapWeight } from './fonts';
import { isConnectedKind } from './connected';
import { themeFonts } from './theme';
import type { Site, SiteNode } from './types';

/** Paragraphs; the navigation; buttons, links, labels and an eyebrow (render-css.ts). */
const BODY_WEIGHTS = [400, 500, 600];
/** What connected content, a video or an embed may add: an article's bold words, a card's title. */
const BOLD = 700;
/** The weights a built-in logo mark sets its name in, in the heading face (render-logo.ts). */
const MARK_WEIGHTS = [700, 800];

const some = (n: SiteNode, test: (n: SiteNode) => boolean): boolean =>
  test(n) || (n.children ?? []).some((c) => some(c, test));

/** Each face's weights on this site, by face id. */
export function siteFontWeights(site: Pick<Site, 'theme' | 'sections' | 'components'>) {
  const { type } = site.theme;
  const roots = [...site.sections, ...(site.components ?? [])].map((s) => s.root);
  const has = (test: (n: SiteNode) => boolean) => roots.some((r) => some(r, test));
  const heading = [snapWeight(type.heading, type.headingWeight)];
  if (has((n) => !!n.props.logo && !!n.props.mark)) heading.push(...MARK_WEIGHTS);
  const body = [...BODY_WEIGHTS];
  if (site.sections.some((s) => isConnectedKind(s.kind)) || has((n) => !!n.props.media))
    body.push(BOLD);
  const bodyId = bodyFontId(type.body);
  return bodyId === type.heading
    ? { [bodyId]: [...body, ...heading] }
    : { [type.heading]: heading, [bodyId]: body };
}

/** The stylesheet that loads a site's faces in the weights its pages use. */
export const siteFontsHref = (site: Pick<Site, 'theme' | 'sections' | 'components'>): string =>
  googleFontsHref(themeFonts(site.theme), siteFontWeights(site));
