// Disconnect (docs/specs/050-connected-content/connected-content.md "Disconnect"): the section an ordinary one of the
// site's own kinds, holding what it last showed, its look kept, and nothing connected left in it.
import { describe, expect, it } from 'vitest';
import {
  renderSitePage,
  type ConnectedSection,
  type SectionSource,
  type SiteNode,
} from '@livesite/design/site';
import { buildSection, extractContent } from '@livesite/templates/site';
import { fixtureReader } from '@liveworkspace/connected-content';
import { disconnectedSection } from './disconnect';
import { disconnectToast } from './connected-words';

const links = { formHref: (code: string) => `https://liveplanner.app/form/${code}` };
const reader = fixtureReader();

function connected(kind: SectionSource['kind'], source: SectionSource): ConnectedSection {
  const s = buildSection(`${kind}.connected`, { heading: 'From the Bakery' });
  return {
    ...s,
    pageId: 'p1',
    root: { ...s.root, props: { ...s.root.props, background: { token: 'surface' } } },
    source,
  } as ConnectedSection;
}

const texts = (n: SiteNode): string[] => [
  ...(n.props.text ? [n.props.text] : []),
  ...(n.children ?? []).flatMap(texts),
];
const nodesOf = (n: SiteNode, type: SiteNode['type']): SiteNode[] => [
  ...(n.type === type ? [n] : []),
  ...(n.children ?? []).flatMap((c) => nodesOf(c, type)),
];

describe('Disconnect', () => {
  it('turns a list of posts into cards holding each post, its look and heading kept', async () => {
    const source: SectionSource = {
      kind: 'articles',
      app: 'livedocuments',
      itemId: 'folder_journal',
      name: 'Journal',
      folder: true,
      show: 'grid',
      count: 0,
      postPageId: 'post',
    };
    const section = connected('articles', source);
    const after = disconnectedSection(section, await reader.read(source), links);
    expect(after).toMatchObject({
      id: section.id,
      pageId: 'p1',
      kind: 'work',
      variant: 'work.grid',
    });
    expect('source' in after).toBe(false);
    expect(after.root.props.background).toEqual({ token: 'surface' });
    const content = extractContent(after.root);
    expect(content.heading).toBe('From the Bakery');
    expect(content.items?.map((i) => i.title)).toEqual([
      'What We Are Baking This Winter',
      'Meet the New Oven',
      'Bread Classes Return in January',
    ]);
    expect(content.items?.[0]?.meta).toBe('15 December 2026 · Mara Okafor');
    expect(content.items?.[0]?.text).toMatch(/^The ovens run hotter/);
    // The article's pictures stay the article's: no address of another app is kept.
    expect(JSON.stringify(after)).not.toContain('/api/images/');
    // List shows as ruled rows; Latest keeps three.
    const list = disconnectedSection(
      connected('articles', { ...source, show: 'list' }),
      await reader.read(source),
      links,
    );
    expect(list.variant).toBe('work.index');
  });

  it('turns docs into their page tree as links, each top page with the pages under it', async () => {
    const source: SectionSource = {
      kind: 'docs',
      app: 'liveknowledge',
      itemId: 'kb_help',
      name: 'Harbour & Hearth Help',
    };
    const after = disconnectedSection(connected('docs', source), await reader.read(source), links);
    expect(after.kind).toBe('text');
    const linksIn = nodesOf(after.root, 'link').map((n) => n.props.text);
    expect(linksIn).toEqual([
      'Welcome',
      'Ordering Ahead',
      'Collecting Your Order',
      'Allergens',
      'Wholesale',
      'Invoices and Payment',
    ]);
    expect(texts(after.root)).toContain('From the Bakery');
  });

  it('turns a form into a note pointing at its public form link', async () => {
    const source: SectionSource = {
      kind: 'form',
      app: 'liveplanner',
      itemId: 'plan_classes',
      name: 'Bread Classes',
      tabId: 'tab_form',
      code: 'AbCdEfGhIjKlMnOpQrStUv',
    };
    const after = disconnectedSection(connected('form', source), await reader.read(source), links);
    expect(after).toMatchObject({ kind: 'text', variant: 'text.prose' });
    const [button] = nodesOf(after.root, 'button');
    expect(button?.props.link).toEqual({
      kind: 'url',
      url: 'https://liveplanner.app/form/AbCdEfGhIjKlMnOpQrStUv',
    });
    expect(texts(after.root).join(' ')).toContain('Fill it in on its own page.');
    // With no read to keep, it still points at the form.
    const bare = disconnectedSection(connected('form', source), null, links);
    expect(nodesOf(bare.root, 'button')[0]?.props.text).toBe('Open the Form');
  });

  it('turns a design into a gallery of its pages to fill, and a section never read into its words', async () => {
    const source: SectionSource = {
      kind: 'design',
      app: 'livedesign',
      itemId: 'design_brand',
      name: 'Brand',
      tabId: 'tab_brand',
      pages: [],
      show: 'gallery',
    };
    const after = disconnectedSection(
      connected('design', source),
      await reader.read(source),
      links,
    );
    expect(after.kind).toBe('gallery');
    expect(nodesOf(after.root, 'image').map((n) => n.props.alt)).toEqual([
      'Winter Menu Card',
      'Class Poster',
      'Paper Bag',
    ]);
    const unread = disconnectedSection(connected('design', source), null, links);
    expect(unread).toMatchObject({ kind: 'text', variant: 'text.prose' });
    expect(texts(unread.root)).toEqual(['From the Bakery']);
  });

  it('draws as an ordinary section, with no connected markup', async () => {
    const source: SectionSource = {
      kind: 'articles',
      app: 'livedocuments',
      itemId: 'folder_journal',
      name: 'Journal',
      folder: true,
      show: 'latest',
      count: 3,
    };
    const after = disconnectedSection(
      connected('articles', source),
      await reader.read(source),
      links,
    );
    const site = {
      v: 1 as const,
      settings: { name: 'Harbour & Hearth' },
      theme: (await import('@livesite/design/site')).defaultSiteTheme(),
      pages: [{ id: 'p1', route: '/', title: 'Home' }],
      sections: [after],
    };
    const page = renderSitePage(site, 'p1');
    expect(page.html).not.toContain('ls-cx');
    expect(page.html).toContain('Meet the New Oven');
  });

  it('says what it did by the source name, in curly quotes', () => {
    expect(disconnectToast({ kind: 'articles', name: 'Journal' })).toBe(
      '“Journal” disconnected. Its posts are cards you can edit.',
    );
    expect(disconnectToast({ kind: 'form', name: '' })).toBe(
      'The section disconnected. It points to the form’s own page.',
    );
  });
});
