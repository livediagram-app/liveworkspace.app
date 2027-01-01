// What connected content adds to a build (docs/specs/040-publishing/publishing.md "The static build", blueprint
// site-build.md "Connected content"): a page per post and per docs page, the feeds and search indexes, the design
// pages' pictures as files, the forms the host may pass on, and the problems that stop or warn. Pure: the api read
// the content; this only places it.
import {
  articlesForPostPage,
  docsBase,
  docsFrontOf,
  docsSearchJson,
  isConnected,
  isContactForm,
  postsBase,
  type ConnectedSection,
  type Site,
  type SitePage,
} from '@livesites/design/site';
import type { ConnectedContent } from '@liveworkspace/connected-content';
import { pageWords } from '../checks/pages';
import { esc } from '../html';
import type { BuildProblem } from '../types';

/** One page the build draws: a site page, or a post or docs page drawn on its page with an item. */
export type DrawTarget = {
  /** The page as the build writes it: its route, title and SEO. A post's or docs page's id is `<page>~<item>`. */
  page: SitePage;
  /** The site page the renderer draws. */
  pageId: string;
  item?: { sectionId: string; itemId: string };
};

export type ExtraFile = { path: string; contentType: string; body: string };

/** What the host needs of a form to pass its answers on (`_host/forms.json`, hosting.md "Form answers"): which
 *  questions take several answers, a number, or a tick, and each question's words and type, for giving a visitor back
 *  what they wrote when it can't be sent. Never served. */
export type HostForm = {
  multi: string[];
  numbers: string[];
  ticks: string[];
  fields: { id: string; label: string; type: string }[];
};

const join = (base: string, slug: string) => `${base === '/' ? '' : base}/${slug}`;

/** The script kinds a page may hold beside its connected kinds: a Zoomable diagram, a Slideshow. */
export const ZOOM_KIND = 'diagram-zoom';
export const DECK_KIND = 'deck-show';

/** Which connected sections a site page holds, by kind. */
export function connectedKindsOn(site: Site, target: DrawTarget): Set<string> {
  if (target.item && articlesForPostPage(site, target.pageId)?.id === target.item.sectionId)
    return new Set(['articles']);
  const kinds = new Set<string>(
    site.sections
      .filter((s) => s.pageId === target.pageId && isConnected(s))
      .filter((s) => !target.item || s.id === target.item.sectionId || s.kind !== 'docs')
      .map((s) => s.kind),
  );
  // A Zoomable diagram and a Slideshow (or a Split deck, which holds one) take their own scripts.
  for (const s of site.sections)
    if (s.pageId === target.pageId && isConnected(s) && !target.item) {
      if (s.source.kind === 'diagram' && s.source.show === 'zoom') kinds.add(ZOOM_KIND);
      if (s.source.kind === 'deck' && (s.source.show === 'slideshow' || s.source.show === 'split'))
        kinds.add(DECK_KIND);
    }
  // A Contact form takes the Form section's script too (contact.ts in @livesites/design).
  if (site.sections.some((s) => s.pageId === target.pageId && isContactForm(site, s)))
    kinds.add('contact');
  return kinds;
}

/** Pictures' SVGs out of their `data:` addresses and into files on the site's address (never inline): a design's
 *  pages, a diagram's tabs, a deck's slides, an infographic's pages, each `_assets/<prefix>.<hash>.svg`. */
async function svgFiles<P extends { src: string }>(
  list: readonly P[],
  prefix: string,
  hash: (body: string) => Promise<string>,
): Promise<{ list: P[]; files: ExtraFile[] }> {
  const files: ExtraFile[] = [];
  const out: P[] = [];
  for (const p of list) {
    const m = /^data:image\/svg\+xml;base64,([a-z0-9+/=]+)$/i.exec(p.src);
    if (!m) {
      out.push(p);
      continue;
    }
    const bytes = Uint8Array.from(atob(m[1]!), (c) => c.charCodeAt(0));
    const svg = new TextDecoder().decode(bytes);
    const path = `_assets/${prefix}.${await hash(svg)}.svg`;
    files.push({ path, contentType: 'image/svg+xml', body: svg });
    out.push({ ...p, src: `/${path}` });
  }
  return { list: out, files };
}

/** A read's pictures moved to files, for the kinds drawn from pictures; any other content as it is. */
async function pictureFiles(
  content: ConnectedContent,
  hash: (body: string) => Promise<string>,
): Promise<{ content: ConnectedContent; files: ExtraFile[] }> {
  switch (content.kind) {
    case 'design': {
      const moved = await svgFiles(content.pages, 'design', hash);
      return { content: { ...content, pages: moved.list }, files: moved.files };
    }
    case 'diagram': {
      const moved = await svgFiles(content.tabs, 'diagram', hash);
      return { content: { ...content, tabs: moved.list }, files: moved.files };
    }
    case 'deck': {
      const moved = await svgFiles(content.slides, 'slide', hash);
      return { content: { ...content, slides: moved.list }, files: moved.files };
    }
    case 'infographic': {
      const moved = await svgFiles(content.pages, 'infographic', hash);
      return { content: { ...content, pages: moved.list }, files: moved.files };
    }
    default:
      return { content, files: [] };
  }
}

/** Each connected kind's name in a problem's words. */
export const CONNECTED_KIND_WORDS: Readonly<Record<string, string>> = {
  articles: 'Articles',
  docs: 'Docs',
  form: 'Form',
  design: 'Designs',
  diagram: 'Diagrams',
  cards: 'Cards',
  deck: 'Slides',
  infographic: 'Infographics',
};

/** RSS 2.0: the 20 newest posts, each with its title, address, date and first words. */
export function feedXml(
  origin: string,
  title: string,
  base: string,
  listRoute: string,
  content: Extract<ConnectedContent, { kind: 'articles' }>,
  builtAt: string,
): string {
  const newest = [...content.articles].sort((a, b) => b.publishedAt - a.publishedAt).slice(0, 20);
  const items = newest
    .map((a) => {
      const url = `${origin}${join(base, a.slug)}`;
      return `<item><title>${esc(a.title)}</title><link>${esc(url)}</link><guid isPermaLink="true">${esc(url)}</guid><pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>${a.author ? `<dc:creator>${esc(a.author)}</dc:creator>` : ''}<description>${esc(a.excerpt)}</description></item>`;
    })
    .join('');
  const home = `${origin}${listRoute}`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(title)}</title><link>${esc(home)}</link><atom:link href="${esc(`${origin}${join(base, 'feed.xml')}`)}" rel="self" type="application/rss+xml"/><description>${esc(title)}</description><lastBuildDate>${new Date(builtAt).toUTCString()}</lastBuildDate>${items}</channel></rss>\n`;
}

export type ConnectedPlan = {
  /** The content the renderer draws with, design pictures moved to files. */
  connected: Record<string, ConnectedContent>;
  targets: DrawTarget[];
  files: ExtraFile[];
  /** Per site page id: the feed it names in its head. */
  feeds: Map<string, { href: string; title: string }>;
  problems: BuildProblem[];
  /** Per connected section: the version of what it drew. */
  versions: Record<string, string>;
};

export async function connectedPlan(
  site: Site,
  input: Readonly<Record<string, ConnectedContent>>,
  pages: readonly SitePage[],
  meta: { origin: string; builtAt: string; siteName: string },
  hash: (body: string) => Promise<string>,
): Promise<ConnectedPlan> {
  const connected: Record<string, ConnectedContent> = {};
  const files: ExtraFile[] = [];
  const targets: DrawTarget[] = [];
  const feeds = new Map<string, { href: string; title: string }>();
  const problems: BuildProblem[] = [];
  const versions: Record<string, string> = {};
  const routes = new Set(pages.map((p) => p.route));
  const byId = new Map(site.pages.map((p) => [p.id, p] as const));
  const forms: Record<string, HostForm> = {};
  const onPages = new Set(pages.map((p) => p.id));
  const sections = site.sections.filter(
    (s): s is ConnectedSection => isConnected(s) && onPages.has(s.pageId),
  );
  const place = (route: string, target: DrawTarget, where: string) => {
    if (routes.has(route)) {
      problems.push({
        code: 'route_clash',
        route,
        message: `${where} would go to ${route}, which is already a page, so it was left out. Rename the page or the item.`,
        blocking: false,
      });
      return;
    }
    routes.add(route);
    targets.push(target);
  };

  for (const section of sections) {
    const page = byId.get(section.pageId)!;
    let content = input[section.id];
    const label = section.source.name || 'its source';
    if (!content || content.kind !== section.kind) {
      problems.push({
        code: 'connected_unreadable',
        route: page.route,
        message: `The ${CONNECTED_KIND_WORDS[section.kind] ?? 'Connected'} section on ${pageWords(page.route)} couldn't read ${label}. Open it, or disconnect the section.`,
        blocking: true,
      });
      continue;
    }
    versions[section.id] = content.version;
    const moved = await pictureFiles(content, hash);
    content = moved.content;
    files.push(...moved.files);
    connected[section.id] = content;

    if (content.kind === 'articles') {
      const base = postsBase(site, section);
      const postPage =
        section.source.kind === 'articles' && section.source.postPageId
          ? byId.get(section.source.postPageId)
          : undefined;
      if (!base || !postPage) continue;
      const feed = { href: join(base, 'feed.xml'), title: content.name || meta.siteName };
      feeds.set(page.id, feed);
      for (const a of content.articles)
        place(
          join(base, a.slug),
          {
            page: {
              ...postPage,
              id: `${postPage.id}~${a.id}`,
              route: join(base, a.slug),
              title: a.title,
              seo: { ...postPage.seo, description: a.excerpt },
            },
            pageId: postPage.id,
            item: { sectionId: section.id, itemId: a.id },
          },
          `The post "${a.title}"`,
        );
      files.push({
        path: join(base, 'feed.xml').slice(1),
        contentType: 'application/rss+xml; charset=utf-8',
        body: feedXml(meta.origin, feed.title, base, page.route, content, meta.builtAt),
      });
    } else if (content.kind === 'docs') {
      const base = docsBase(site, section);
      const startTab = section.source.kind === 'docs' ? section.source.startTab : undefined;
      const front = docsFrontOf(content, startTab);
      for (const p of content.pages) {
        if (p.id === front?.id) continue;
        place(
          join(base, p.slug),
          {
            page: {
              ...page,
              id: `${page.id}~${p.id}`,
              route: join(base, p.slug),
              title: p.title,
              nav: false,
              seo: { ...page.seo, description: p.description },
            },
            pageId: page.id,
            item: { sectionId: section.id, itemId: p.id },
          },
          `The docs page "${p.title}"`,
        );
      }
      files.push({
        path: join(base, 'search.json').slice(1),
        contentType: 'application/json; charset=utf-8',
        body: docsSearchJson(content, {
          docsBase: base,
          docsFront: page.route,
          ...(startTab ? { docsFrontTab: startTab } : {}),
        }),
      });
    } else if (content.kind === 'form' && content.open) {
      const ids = (types: readonly string[]) =>
        content.fields.filter((f) => types.includes(f.type)).map((f) => f.id);
      forms[content.code] = {
        multi: ids(['multi']),
        numbers: ids(['number', 'rating']),
        ticks: ids(['checkbox']),
        fields: content.fields
          .filter((f) => f.type !== 'content')
          .map(({ id, label, type }) => ({ id, label, type })),
      };
    }
  }
  if (Object.keys(forms).length)
    files.push({
      path: '_host/forms.json',
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify({ forms: Object.fromEntries(Object.entries(forms).sort()) }),
    });
  return { connected, targets, files, feeds, problems, versions };
}
