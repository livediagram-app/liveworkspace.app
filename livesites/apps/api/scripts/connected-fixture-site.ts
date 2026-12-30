// A template's site with one connected section of each kind, filled from the fixed sources
// (@liveworkspace/connected-content fixtureReader), for `publish-local.ts --connected`: a Journal and its posts, Help
// pages, a Classes form and a Work gallery, each on a page of its own and in the navigation.
import {
  siteNodeId,
  type SectionSource,
  type Site,
  type SiteSection,
} from '@livesites/design/site';
import { buildSection } from '@livesites/templates/site';

export const FIXTURE_FORM_CODE = 'AbCdEfGhIjKlMnOpQrStUv';

const SOURCES: Record<
  'articles' | 'docs' | 'form' | 'design',
  (postPageId: string) => SectionSource
> = {
  articles: (postPageId) => ({
    kind: 'articles',
    app: 'livedocuments',
    itemId: 'folder_journal',
    name: 'Journal',
    folder: true,
    show: 'featured',
    count: 0,
    postPageId,
  }),
  docs: () => ({
    kind: 'docs',
    app: 'liveknowledge',
    itemId: 'kb_help',
    name: 'Harbour & Hearth Help',
  }),
  form: () => ({
    kind: 'form',
    app: 'liveplanner',
    itemId: 'plan_classes',
    name: 'Bread Classes',
    tabId: 'tab_form',
    code: FIXTURE_FORM_CODE,
  }),
  design: () => ({
    kind: 'design',
    app: 'livedesign',
    itemId: 'design_brand',
    name: 'Harbour & Hearth Brand',
    tabId: 'tab_brand',
    pages: [],
    show: 'gallery',
  }),
};

export function withConnectedSections(site: Site): Site {
  const post = { id: siteNodeId('p'), route: '/journal/[slug]', title: 'Journal Post', nav: false };
  // A template that already has the page (the bakery's Journal) gains the section on it; the others are added.
  const pages = [
    { route: '/journal', title: 'Journal', kind: 'articles' as const },
    { route: '/help', title: 'Help', kind: 'docs' as const },
    { route: '/classes', title: 'Classes', kind: 'form' as const },
    { route: '/work', title: 'Work', kind: 'design' as const },
  ].map((p) => ({ ...p, id: site.pages.find((x) => x.route === p.route)?.id ?? siteNodeId('p') }));
  const added = pages.filter((p) => !site.pages.some((x) => x.id === p.id));
  const sections: SiteSection[] = pages.map((p) => ({
    ...buildSection(`${p.kind}.connected`),
    pageId: p.id,
    source: SOURCES[p.kind](post.id),
  }));
  return {
    ...site,
    pages: [...site.pages, ...added.map(({ kind: _k, ...p }) => p), post],
    sections: [...site.sections, ...sections],
  };
}
