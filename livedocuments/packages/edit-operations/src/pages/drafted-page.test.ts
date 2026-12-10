import { describe, expect, it, vi } from 'vitest';
import {
  articlesOf,
  articleTitleOf,
  elementsOnPage,
  layOutPages,
  pagesOf,
  type Tab,
} from '@livedocuments/document';
import type { PageDraft } from '@livedocuments/api-schema';
import { withDraftedPage } from './drafted-page';

// docs/specs/007-editor/describe-a-page.md "The dialog": the drafted page made as Add Page makes the next page, laid
// out and written through this engine, one change.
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
const labels = (tab: Tab, pageId: string) =>
  elementsOnPage(tab.elements, layOutPages(pagesOf(tab)), pageId).map((el) =>
    'label' in el ? el.label : undefined,
  );

describe('withDraftedPage', () => {
  it('adds a slide right after the page asked, laid out on the layout with its words', () => {
    const made = withDraftedPage(deck(), slide, { after: 'page-1' })!;
    const ids = pagesOf(made.tab).map((p) => p.id);
    expect(ids).toHaveLength(3);
    expect(ids[0]).toBe('page-1');
    expect(ids[1]).toBe(made.pageId);
    expect(made.flow).toBeNull();
    expect(labels(made.tab, made.pageId)).toContain('Team Offsite');
  });

  it('names the page by its heading, and takes off the slots the words leave empty', () => {
    const made = withDraftedPage(deck(), {
      kind: 'layout',
      layout: 'key-stats',
      label: 'Key Stats',
      name: 'Our Year in Numbers',
      text: { title: 'Our Year', figures: ['1.2M', '', '', '', '', ''] },
    })!;
    expect(pagesOf(made.tab).find((p) => p.id === made.pageId)!.name).toBe('Our Year in Numbers');
    expect(labels(made.tab, made.pageId).join(' ')).not.toContain('⁣');
    const unnamed = withDraftedPage(deck(), slide)!;
    expect(pagesOf(unnamed.tab).find((p) => p.id === unnamed.pageId)!.name).toBeUndefined();
  });

  it('after the last page by default, dressed by the editor’s new-page look', () => {
    const themed = vi.fn((t: Tab) => t);
    const made = withDraftedPage(deck(), slide, { themed })!;
    expect(pagesOf(made.tab).at(-1)!.id).toBe(made.pageId);
    expect(themed).toHaveBeenCalledWith(expect.anything(), made.pageId);
  });

  it('writes an article as write_article does, as a new article after the page here', () => {
    const made = withDraftedPage(articleTab(), {
      kind: 'writing',
      markdown: '---\ntitle: Remote Work\n---\n\nWhy it works.',
    })!;
    expect(made.flow).not.toBeNull();
    expect(articleTitleOf(articlesOf(made.tab)[made.flow!]!)).toBe('Remote Work');
    expect(Object.keys(articlesOf(made.tab))).toHaveLength(2);
  });

  it('makes nothing for a kind the tab no longer holds, a full tab, no page, or a refusal', () => {
    expect(withDraftedPage(articleTab(), slide)).toBeNull();
    expect(withDraftedPage(deck(), { kind: 'writing', markdown: 'x' })).toBeNull();
    expect(withDraftedPage(deck(100), slide)).toBeNull();
    expect(withDraftedPage({ ...deck(), pages: [] }, slide)).not.toBeNull();
    expect(withDraftedPage(deck(), { ...slide, layout: 'no-such-layout-at-all' })).toBeNull();
    expect(withDraftedPage(deck(), slide, { sourceId: 'gone', after: 'page-9' })).not.toBeNull();
    const locked = { ...articleTab(), locked: true } as Tab;
    expect(withDraftedPage(locked, { kind: 'writing', markdown: 'x' })).toBeNull();
  });
});
