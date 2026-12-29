// A project kit's Site connected to the kit's other parts (liveworkspace/docs/specs/004-index/kits.md "Links between
// parts"; the apps' door's `connect`): for each part it shows, the site's first section of that kind with no link, or
// a new one on Home before its closing call to action or contact section, connected to the part as Connect Content
// would connect it. Pure: the template door applies it to the site it builds.
import {
  HOME_ROUTE,
  SITE_LIMITS,
  isConnected,
  type SectionKind,
  type SectionSource,
  type Site,
  type SiteSection,
} from '@livesites/design/site';
import { connectSection, defaultPostsRoute } from './connect-actions';
import { buildSection } from './section-library';

/** One part of a kit a Site shows: the connected kind, its source app, the item and its name. */
export type KitConnect = {
  kind: 'articles' | 'docs' | 'deck' | 'infographic';
  app: string;
  itemId: string;
  name: string;
};

/** The Look a section the link adds takes, by kind. */
const KIT_VARIANTS: Record<KitConnect['kind'], string> = {
  articles: 'articles.connected',
  docs: 'docs.connected',
  deck: 'deck.connected',
  infographic: 'infographic.framed',
};

/** The kinds a page closes on, which a new section goes before. */
const CLOSING: ReadonlySet<SectionKind> = new Set<SectionKind>(['cta', 'contact']);

/** The link a kit's part gets: the kind's own first Show, as Connect Content starts it. */
function sourceOf(c: KitConnect): SectionSource | null {
  switch (c.kind) {
    case 'articles':
      return c.app === 'livedocuments'
        ? {
            kind: 'articles',
            app: 'livedocuments',
            itemId: c.itemId,
            name: c.name,
            show: 'latest',
            count: 3,
          }
        : null;
    case 'docs':
      return c.app === 'liveknowledge'
        ? { kind: 'docs', app: 'liveknowledge', itemId: c.itemId, name: c.name, show: 'sidebar' }
        : null;
    case 'deck':
      return c.app === 'livedocuments'
        ? { kind: 'deck', app: 'livedocuments', itemId: c.itemId, name: c.name, show: 'slideshow' }
        : null;
    case 'infographic':
      return c.app === 'livedocuments'
        ? {
            kind: 'infographic',
            app: 'livedocuments',
            itemId: c.itemId,
            name: c.name,
            show: 'framed',
          }
        : null;
  }
}

/** A new section of `kind` on Home: before its closing call to action or contact section, else at its end. */
function addOnHome(
  site: Site,
  kind: KitConnect['kind'],
): { site: Site; section: SiteSection } | null {
  const home = site.pages.find((p) => p.route === HOME_ROUTE) ?? site.pages[0];
  if (!home || site.sections.length >= SITE_LIMITS.sections) return null;
  const section: SiteSection = { ...buildSection(KIT_VARIANTS[kind]), pageId: home.id };
  const onHome = site.sections.filter((s) => s.pageId === home.id);
  const last = onHome[onHome.length - 1];
  const at = !last
    ? site.sections.length
    : site.sections.indexOf(last) + (CLOSING.has(last.kind) ? 0 : 1);
  return {
    site: {
      ...site,
      sections: [...site.sections.slice(0, at), section, ...site.sections.slice(at)],
    },
    section,
  };
}

/** The Site with each of `connect` shown in a connected section. One the site can't take is left out. */
export function connectKitSources(site: Site, connect: readonly KitConnect[]): Site {
  let next = site;
  for (const c of connect) {
    const source = sourceOf(c);
    if (!source) continue;
    let section = next.sections.find((s) => s.kind === c.kind && !isConnected(s));
    if (!section) {
      const added = addOnHome(next, c.kind);
      if (!added) continue;
      next = added.site;
      section = added.section;
    }
    next = connectSection(
      next,
      section.id,
      source,
      c.kind === 'articles' ? { postsUnder: defaultPostsRoute(next, section.pageId) } : {},
    );
  }
  return next;
}
