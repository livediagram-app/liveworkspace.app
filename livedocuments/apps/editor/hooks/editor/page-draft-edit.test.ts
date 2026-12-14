import { describe, expect, it, vi } from 'vitest';
import { elementsOnPage, layOutPages, pagesOf, type Tab } from '@livedocuments/document';
import * as engine from '@livedocuments/edit-operations/pages';
import type { PageDraft } from '@livedocuments/api-schema';
import { withDraftedDocumentFitted, withDraftedPage } from './page-draft-edit';
import { pageEdits } from './page-edits';
import { isArticleSettleClaimed } from '@liveworkspace/workbench/lib/article/article-grow-store';
import { brandKitThemeId, hasBrandLogo } from '@/lib/brand-kit/apply-brand-kit';
import type { BrandKit } from '@liveworkspace/settings/brand-kit';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/007-editor/describe-a-page.md "The dialog": the drafted page made as Add Page makes the next page, laid
// out and written through the agents' engine, one edit.
const deck = (n = 2): Tab =>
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

const slide: PageDraft = {
  kind: 'layout',
  layout: 'agenda',
  label: 'Agenda',
  text: { title: 'Team Offsite' },
};
// docs/specs/011-theme/brand-kit.md "AI page building": a kit handed in lands with the draft and with its rebuild.
const KIT: BrandKit = {
  name: 'Northwind',
  logos: { light: 'data:image/png;base64,AAAA', dark: null },
  colours: [{ name: 'Navy', hex: '#1e3a5f', role: 'primary' }],
  fonts: { heading: 'space-grotesk', body: 'inter' },
  startBranded: false,
};
const kitDeck = (n: number): Tab => ({ ...deck(n), theme: brandKitThemeId(KIT), font: 'inter' });
const faces = (tab: Tab, pageId: string) =>
  new Set(
    elementsOnPage(tab.elements, layOutPages(pagesOf(tab)), pageId).map((el) =>
      'font' in el ? el.font : undefined,
    ),
  );
const labels = (tab: Tab, pageId: string) =>
  elementsOnPage(tab.elements, layOutPages(pagesOf(tab)), pageId).map((el) =>
    'label' in el ? el.label : undefined,
  );

describe('withDraftedPage', () => {
  it('makes the page through the engine handed in (drafted-page.ts), after the page asked', () => {
    const made = withDraftedPage(deck(), slide, engine, { after: 'page-1' })!;
    expect(pagesOf(made.tab).map((p) => p.id)[1]).toBe(made.pageId);
    expect(labels(made.tab, made.pageId)).toContain('Team Offsite');
    expect(withDraftedPage(articleTab(), slide, engine, {})).toBeNull();
  });
});

describe('withDraftedDocumentFitted', () => {
  const outline = {
    title: 'Offsite',
    summary: '',
    style: 'workshop',
    rows: [{ title: 'Offsite', points: [] }],
  };

  it('builds every page, then fits only the texts it added', () => {
    const fit = vi.fn((tab: Tab, _ids: readonly string[]) => ({ tab, findings: [] }));
    const tab = deck(1);
    const made = withDraftedDocumentFitted(
      tab,
      { kind: 'slide', outline, pages: [{ draft: slide, notes: 'Hello.' }] },
      { ...engine, fitDraftedTexts: fit },
      {},
    )!;
    expect(made.pageIds).toHaveLength(1);
    expect(made.notes).toEqual([{ pageId: made.pageIds[0], notes: 'Hello.' }]);
    const added = fit.mock.calls[0]![1];
    expect(added.length).toBe(made.tab.elements.length);
  });

  it('makes nothing when the engine cannot build it', () => {
    const fit = vi.fn();
    expect(
      withDraftedDocumentFitted(
        articleTab(),
        { kind: 'slide', outline, pages: [{ draft: slide }] },
        { ...engine, fitDraftedTexts: fit as never },
        {},
      ),
    ).toBeNull();
    expect(fit).not.toHaveBeenCalled();
  });
});

describe('pageEdits().addDraftedPage', () => {
  function harness(tab: Tab, current: () => string | null = () => null) {
    let tabs = [tab];
    const onGoTo = vi.fn();
    const onLayoutPlaced = vi.fn();
    const onArticleCreated = vi.fn();
    const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
      tabs = map(tabs);
    });
    const edits = (mayEdit = () => true) =>
      pageEdits({
        tabId: tab.id,
        tab: tabs[0]!,
        current: pagesOf(tabs[0]),
        elements: tabs[0]!.elements,
        commitTabs,
        onGoTo,
        onLayoutPlaced,
        onArticleCreated,
        mayEdit,
        currentPage: current,
      });
    return { edits, tab: () => tabs[0]!, commitTabs, onGoTo, onLayoutPlaced, onArticleCreated };
  }

  it('commits the page as one edit after the page here, goes to it and clears the selection', () => {
    const h = harness(deck(3), () => 'page-1');
    expect(h.edits().addDraftedPage!(slide, engine)).toBe(true);
    expect(h.commitTabs).toHaveBeenCalledTimes(1);
    const made = pagesOf(h.tab())[1]!.id;
    expect(h.onGoTo).toHaveBeenCalledWith(made);
    expect(h.onLayoutPlaced).toHaveBeenCalled();
    expect(labels(h.tab(), made)).toContain('Team Offsite');
  });

  it('builds on a tab a peer changed meanwhile', () => {
    const h = harness(deck(2));
    const stale = h.edits();
    h.edits().rename('page-2', 'Peer');
    expect(stale.addDraftedPage!(slide, engine, 'page-2')).toBe(true);
    expect(pagesOf(h.tab()).map((p) => p.name ?? null)).toEqual([null, 'Peer', null]);
    // Made again on the peer's tab with the first build's id: the page gone to is the one that landed.
    expect(h.onGoTo).toHaveBeenCalledWith(pagesOf(h.tab())[2]!.id);
  });

  it('makes the page in the kit handed in, and in the kit again on a peer’s tab', () => {
    const h = harness(kitDeck(2), () => 'page-1');
    expect(h.edits().addDraftedPage!(slide, engine, undefined, { kit: KIT })).toBe(true);
    expect(faces(h.tab(), pagesOf(h.tab())[1]!.id)).toContain('space-grotesk');
    const p = harness(kitDeck(2));
    const stale = p.edits();
    p.edits().rename('page-2', 'Peer');
    expect(stale.addDraftedPage!(slide, engine, 'page-2', { kit: KIT })).toBe(true);
    expect(faces(p.tab(), pagesOf(p.tab())[2]!.id)).toContain('space-grotesk');
    // The pages already there keep their faces, and no kit drafts as before.
    expect(faces(p.tab(), 'page-1')).not.toContain('space-grotesk');
    const plain = harness(kitDeck(2), () => 'page-1');
    expect(plain.edits().addDraftedPage!(slide, engine, undefined, null)).toBe(true);
    expect(faces(plain.tab(), pagesOf(plain.tab())[1]!.id)).not.toContain('space-grotesk');
  });

  it('puts the caret in a new article, and refuses where it cannot land', () => {
    const h = harness(articleTab());
    expect(h.edits().addDraftedPage!({ kind: 'writing', markdown: 'Hello' }, engine)).toBe(true);
    expect(h.onArticleCreated).toHaveBeenCalledTimes(1);
    expect(h.edits().addDraftedPage!(slide, engine)).toBe(false);
    expect(h.edits(() => false).addDraftedPage!(slide, engine)).toBe(false);
    expect(harness(deck(100)).edits().addDraftedPage).toBeUndefined();
  });
});

// docs/specs/007-editor/describe-a-document.md "One edit, live, and the AI's": every page of the build, fitted, one
// edit; on a blank tab in its blank page's place; the view to the first new page; refused where it cannot land.
describe('pageEdits().addDraftedDocument', () => {
  const outline = {
    title: 'Offsite',
    summary: 'Two days',
    style: 'strategy',
    rows: [
      { title: 'Offsite', points: [] },
      { title: 'Agenda', points: ['Talks'] },
    ],
  };
  const build = {
    kind: 'slide' as const,
    outline,
    pages: [
      { draft: slide, notes: 'Welcome everyone.' },
      { draft: { ...slide, layout: 'key-idea', label: 'Key Idea' }, notes: 'Next.' },
    ],
  };
  const fit = { fitDraftedTexts: (tab: Tab) => ({ tab, findings: [] }) };

  function harness(tab: Tab, current: () => string | null = () => null) {
    let tabs = [tab];
    const onGoTo = vi.fn();
    const onArticleCreated = vi.fn();
    const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
      tabs = map(tabs);
    });
    const edits = (mayEdit = () => true) =>
      pageEdits({
        tabId: tab.id,
        tab: tabs[0]!,
        current: pagesOf(tabs[0]),
        elements: tabs[0]!.elements,
        commitTabs,
        onGoTo,
        onLayoutPlaced: vi.fn(),
        onArticleCreated,
        mayEdit,
        currentPage: current,
      });
    return { edits, tab: () => tabs[0]!, commitTabs, onGoTo, onArticleCreated };
  }

  it('lands every page in a blank tab’s place as one edit, and goes to the first', () => {
    const h = harness(deck(1));
    const made = h.edits().addDraftedDocument!(build, { ...engine, ...fit })!;
    expect(h.commitTabs).toHaveBeenCalledTimes(1);
    expect(made.replaced).toBe('page-1');
    expect(pagesOf(h.tab()).map((p) => p.id)).toEqual(made.pageIds);
    expect(made.notes.map((n) => n.notes)).toEqual(['Welcome everyone.', 'Next.']);
    expect(h.onGoTo).toHaveBeenCalledWith(made.pageIds[0]);
  });

  it('puts them after the page here on a tab with pages, built on a peer’s change meanwhile', () => {
    const h = harness(deck(2), () => 'page-1');
    const stale = h.edits();
    h.edits().rename('page-2', 'Peer');
    const made = stale.addDraftedDocument!(build, { ...engine, ...fit })!;
    const pages = pagesOf(h.tab());
    // The stale build, made again on the peer's tab, keeps its ids: the view and the notes point at real pages.
    expect(pages.map((p) => p.id)).toEqual(['page-1', ...made.pageIds, 'page-2']);
    expect(made.notes.map((n) => n.pageId)).toEqual(made.pageIds);
    expect(h.onGoTo).toHaveBeenCalledWith(made.pageIds[0]);
    expect(pages.at(-1)!.name).toBe('Peer');
  });

  it('applies the kit over a blank deck’s pages, the logo on its title slide, and the faces on a peer’s rebuild', () => {
    const logos = { light: { imageId: 'logo', width: 200, height: 100 }, dark: null };
    const h = harness(kitDeck(1));
    const made = h.edits().addDraftedDocument!(build, { ...engine, ...fit }, undefined, {
      kit: KIT,
      logos,
    })!;
    expect(made.replaced).toBe('page-1');
    expect(h.tab().theme).toBe(brandKitThemeId(KIT));
    expect(h.tab().elements.find((el) => el.id === `brand-logo-${made.pageIds[0]}`)).toMatchObject({
      imageId: 'logo',
    });
    expect(faces(h.tab(), made.pageIds[0]!)).toContain('space-grotesk');
    // Built again on a peer's newer tab: the same kit's faces, after the page here, and no title slide made.
    const p = harness(kitDeck(2), () => 'page-1');
    const stale = p.edits();
    p.edits().rename('page-2', 'Peer');
    const again = stale.addDraftedDocument!(build, { ...engine, ...fit }, undefined, {
      kit: KIT,
      logos,
    })!;
    expect(again.replaced).toBeNull();
    expect(faces(p.tab(), again.pageIds[0]!)).toContain('space-grotesk');
    expect(hasBrandLogo(p.tab())).toBe(false);
  });

  it('makes an article’s writing, claimed for this editor to lay out, and refuses where it cannot land', () => {
    const h = harness(articleTab());
    const article = {
      kind: 'article' as const,
      outline,
      pages: [
        { draft: { kind: 'writing' as const, markdown: '## Offsite\n\nHello.' } },
        { draft: { kind: 'writing' as const, markdown: '## Agenda\n\nTalks.' } },
      ],
    };
    const made = h.edits().addDraftedDocument!(article, { ...engine, ...fit })!;
    expect(h.onArticleCreated).toHaveBeenCalledTimes(1);
    // The writer settles it: its first layouts add the pages the writing needs, as an import's do.
    expect(isArticleSettleClaimed(h.tab().id, made.flow!)).toBe(true);
    expect(h.edits().addDraftedDocument!(build, { ...engine, ...fit })).toBeNull();
    expect(h.edits(() => false).addDraftedDocument!(build, { ...engine, ...fit })).toBeNull();
  });
});
