import { describe, expect, it } from 'vitest';
import {
  articlesOf,
  blankPageOf,
  articleTitleOf,
  elementsOnPage,
  layOutPages,
  pagesOf,
  STYLE_RECIPES,
  type Tab,
} from '@livedocuments/document';
import type { DocumentPageDraft, DraftOutline } from '@livedocuments/api-schema';
import { documentMarkdown, withDraftedDocument, type DocumentBuild } from './drafted-document';

// docs/specs/007-editor/describe-a-document.md "The pages": every page of the outline made in order, as one change; a
// blank tab takes the outline's look and the pages take the blank's place, else they go after the page here.
const deck = (n: number): Tab =>
  ({
    id: 't',
    name: 'Deck',
    elements: [],
    pages: Array.from({ length: n }, (_, i) => ({
      id: `page-${i + 1}`,
      kind: 'slide',
      size: 'slide-16x9',
      orientation: 'landscape',
    })),
  }) as unknown as Tab;

const articleTab = (): Tab =>
  ({
    id: 't',
    name: 'Writing',
    elements: [],
    pages: [{ id: 'page-1', kind: 'article', flow: 'flow-a', orientation: 'portrait' }],
    articles: { 'flow-a': { blocks: [{ id: 'b1', type: 'paragraph', runs: [] }] } },
  }) as unknown as Tab;

const outline: DraftOutline = {
  title: 'Offsite',
  summary: 'Two days away',
  style: 'workshop',
  rows: [
    { title: 'Offsite', points: [] },
    { title: 'Thanks', points: [] },
  ],
};

const slides: DocumentPageDraft[] = [
  {
    draft: {
      kind: 'layout',
      layout: 'slide-cover',
      label: 'Title Slide',
      text: { title: 'Offsite' },
    },
    notes: 'Welcome everyone.',
  },
  {
    draft: {
      kind: 'layout',
      layout: 'slide-open-questions',
      label: 'Questions',
      text: { title: 'Thanks' },
    },
  },
];

const build = (over: Partial<DocumentBuild> = {}): DocumentBuild => ({
  kind: 'slide',
  outline,
  pages: slides,
  ...over,
});

const unchosen = (): Tab =>
  ({
    id: 't',
    name: 'New',
    elements: [],
    pages: [{ id: 'page-1', orientation: 'portrait' }],
  }) as unknown as Tab;

const labels = (tab: Tab, pageId: string) =>
  elementsOnPage(tab.elements, layOutPages(pagesOf(tab)), pageId).map((el) =>
    'label' in el ? el.label : undefined,
  );

describe('blankPageOf', () => {
  it('is the one page of a tab with nothing on it, of the kind or not chosen yet', () => {
    expect(blankPageOf(unchosen(), 'slide')).toBe('page-1');
    expect(blankPageOf(deck(1), 'slide')).toBe('page-1');
    expect(blankPageOf(deck(1), 'infographic')).toBeNull();
    expect(blankPageOf(deck(2), 'slide')).toBeNull();
    expect(blankPageOf(articleTab(), 'article')).toBe('page-1');
    const written = {
      ...articleTab(),
      articles: { 'flow-a': { blocks: [{ id: 'b1', type: 'paragraph', runs: [{ text: 'Hi' }] }] } },
    } as unknown as Tab;
    expect(blankPageOf(written, 'article')).toBeNull();
    const drawn = { ...deck(1), elements: [{ id: 'x' }] } as unknown as Tab;
    expect(blankPageOf(drawn, 'slide')).toBeNull();
  });
});

describe('withDraftedDocument', () => {
  it("takes the place of a blank slide holding only a brand kit's logo, the logo going with it", () => {
    const logo = { id: 'brand-logo-page-1', type: 'image', x: 32, y: 32, width: 56, height: 56 };
    const branded = { ...deck(1), elements: [logo] } as unknown as Tab;
    const made = withDraftedDocument(branded, build())!;
    expect(made.replaced).toBe('page-1');
    expect(pagesOf(made.tab).map((p) => p.id)).toEqual(made.pageIds);
    expect(made.tab.elements.some((el) => el.id === logo.id)).toBe(false);
  });

  it('lands a build made again with the ids of the build before it, and never takes an id already there', () => {
    const first = withDraftedDocument(deck(3), build(), { after: 'page-1' })!;
    const renamed = {
      ...deck(3),
      pages: pagesOf(deck(3)).map((p) => (p.id === 'page-3' ? { ...p, name: 'Peer' } : p)),
    } as unknown as Tab;
    const again = withDraftedDocument(renamed, build(), {
      after: 'page-1',
      pageIds: first.pageIds,
    })!;
    expect(again.pageIds).toEqual(first.pageIds);
    expect(again.notes).toEqual(first.notes);
    const taken = withDraftedDocument(deck(3), build(), { after: 'page-1', pageIds: ['page-2'] })!;
    expect(taken.pageIds[0]).not.toBe('page-2');
  });

  it('keeps an article’s page and flow when made again', () => {
    const article = {
      ...build(),
      kind: 'article' as const,
      pages: [{ draft: { kind: 'writing' as const, markdown: '## A\n\nB.' } }],
    };
    const onArticles = {
      ...articleTab(),
      articles: { 'flow-a': { blocks: [{ id: 'b1', type: 'paragraph', runs: [{ text: 'Hi' }] }] } },
    } as unknown as Tab;
    const first = withDraftedDocument(onArticles, article, { after: 'page-1' })!;
    const again = withDraftedDocument(onArticles, article, {
      after: 'page-1',
      pageIds: first.pageIds,
      flow: first.flow,
    })!;
    expect(again.pageIds).toEqual(first.pageIds);
    expect(again.flow).toBe(first.flow);
  });

  it('turns a new tab into the deck: the outline’s look, every slide in order, its notes, no blank left', () => {
    const made = withDraftedDocument(unchosen(), build())!;
    const pages = pagesOf(made.tab);
    expect(pages.map((p) => p.id)).toEqual(made.pageIds);
    expect(pages.every((p) => p.kind === 'slide')).toBe(true);
    expect(made.replaced).toBe('page-1');
    expect(labels(made.tab, made.pageIds[0]!)).toContain('Offsite');
    expect(made.notes).toEqual([{ pageId: made.pageIds[0], notes: 'Welcome everyone.' }]);
    expect(made.tab.font).toBe(STYLE_RECIPES.find((r) => r.id === 'workshop')!.font);
  });

  it('adds after the page here on a deck with slides, keeping its look', () => {
    const made = withDraftedDocument(deck(3), build(), { after: 'page-1' })!;
    const ids = pagesOf(made.tab).map((p) => p.id);
    expect(ids).toHaveLength(5);
    expect(ids.slice(1, 3)).toEqual(made.pageIds);
    expect(made.replaced).toBeNull();
    expect(made.tab.font).toBeUndefined();
  });

  it('makes nothing for a tab of another kind, past the page limit, or a page the engine refuses', () => {
    expect(withDraftedDocument(articleTab(), build())).toBeNull();
    expect(withDraftedDocument(deck(99), build())).toBeNull();
    const bad = [{ draft: { ...slides[0]!.draft, layout: 'no-such-layout' } } as DocumentPageDraft];
    expect(withDraftedDocument(deck(2), build({ pages: bad }))).toBeNull();
    const writing = [{ draft: { kind: 'writing', markdown: 'x' } } as DocumentPageDraft];
    expect(withDraftedDocument(deck(2), build({ pages: writing }))).toBeNull();
    expect(withDraftedDocument({ ...unchosen(), locked: true }, build())).toBeNull();
  });

  const sections: DocumentPageDraft[] = [
    { draft: { kind: 'writing', markdown: '## Why\n\nBecause.' } },
    { draft: { kind: 'writing', markdown: '## How\n\nLike this.' } },
    { draft: { kind: 'layout', layout: 'x', label: 'x', text: {} } },
  ];

  it('writes an article into a blank article: its title, then a section a row', () => {
    const made = withDraftedDocument(articleTab(), build({ kind: 'article', pages: sections }))!;
    expect(made.flow).toBe('flow-a');
    expect(made.pageIds).toEqual(['page-1']);
    const article = articlesOf(made.tab)['flow-a']!;
    expect(articleTitleOf(article)).toBe('Offsite');
    expect(JSON.stringify(article)).toContain('Like this.');
  });

  it('writes an article on a new tab, and as a new article after the page here on a written one', () => {
    const fresh = withDraftedDocument(unchosen(), build({ kind: 'article', pages: sections }))!;
    expect(pagesOf(fresh.tab)[0]!.kind).toBe('article');
    const written = {
      ...articleTab(),
      articles: { 'flow-a': { blocks: [{ id: 'b1', type: 'paragraph', runs: [{ text: 'Hi' }] }] } },
    } as unknown as Tab;
    const added = withDraftedDocument(written, build({ kind: 'article', pages: sections }), {
      after: 'page-1',
    })!;
    expect(Object.keys(articlesOf(added.tab))).toHaveLength(2);
    expect(added.flow).not.toBe('flow-a');
    const locked = { ...written, locked: true } as Tab;
    expect(withDraftedDocument(locked, build({ kind: 'article', pages: sections }))).toBeNull();
  });
});

describe('documentMarkdown', () => {
  it('is front matter of the title and summary, then every section', () => {
    expect(
      documentMarkdown(
        build({
          kind: 'article',
          outline: { ...outline, summary: '' },
          pages: [{ draft: { kind: 'writing', markdown: 'A' } }],
        }),
      ),
    ).toBe('---\ntitle: Offsite\n---\n\nA');
    expect(documentMarkdown(build({ kind: 'article', pages: [] }))).toContain(
      'subtitle: Two days away',
    );
  });
});
