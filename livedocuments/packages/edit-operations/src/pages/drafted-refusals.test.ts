import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livedocuments/document';
import type { DraftOutline } from '@livedocuments/api-schema';
import { withDraftedDocument, type DocumentBuild } from './drafted-document';
import { withDraftedPage } from './drafted-page';

// docs/specs/007-editor/describe-a-document.md "The pages": a step the engine refuses makes nothing at all. The
// engine's refusals are forced here, one at a time, since a well-formed tab never meets them.
const refuse = vi.hoisted(() => ({ kind: false, added: false, deleted: false, written: false }));

vi.mock('@livedocuments/document', async (real) => {
  const mod = await real<typeof import('@livedocuments/document')>();
  return {
    ...mod,
    withPageKindChosen: (...args: Parameters<typeof mod.withPageKindChosen>) =>
      refuse.kind ? null : mod.withPageKindChosen(...args),
    pageAddedLike: (...args: Parameters<typeof mod.pageAddedLike>) =>
      refuse.added ? { refusal: 'full' } : mod.pageAddedLike(...args),
  };
});

vi.mock('./page-changes', async (real) => {
  const mod = await real<typeof import('./page-changes')>();
  return {
    ...mod,
    applyPageChanges: (...args: Parameters<typeof mod.applyPageChanges>) =>
      refuse.deleted && args[1].some((c) => c.op === 'delete')
        ? { refusal: 'refused' }
        : mod.applyPageChanges(...args),
  };
});

vi.mock('./article-write', async (real) => {
  const mod = await real<typeof import('./article-write')>();
  return {
    ...mod,
    applyArticleWrite: (...args: Parameters<typeof mod.applyArticleWrite>) =>
      refuse.written ? { refusal: 'refused' } : mod.applyArticleWrite(...args),
  };
});

afterEach(() =>
  Object.assign(refuse, { kind: false, added: false, deleted: false, written: false }),
);

const outline: DraftOutline = {
  title: 'Offsite',
  summary: 'Two days away',
  style: 'workshop',
  rows: [{ title: 'Offsite', points: [] }],
};

const slideBuild: DocumentBuild = {
  kind: 'slide',
  outline,
  pages: [
    {
      draft: { kind: 'layout', layout: 'slide-title', label: 'Title', text: { title: 'Offsite' } },
    },
  ],
};

const tabOf = (pages: unknown[], extra: Record<string, unknown> = {}): Tab =>
  ({ id: 't', name: 'T', elements: [], pages, ...extra }) as unknown as Tab;

const unchosen = () => tabOf([{ id: 'page-1', orientation: 'portrait' }]);
const blankDeck = () =>
  tabOf([{ id: 'page-1', kind: 'slide', size: 'slide-16x9', orientation: 'landscape' }]);
const blankArticle = () =>
  tabOf([{ id: 'page-1', kind: 'article', flow: 'flow-a', orientation: 'portrait' }], {
    articles: { 'flow-a': { blocks: [{ id: 'b1', type: 'paragraph', runs: [] }] } },
  });

describe('withDraftedDocument when the engine refuses', () => {
  it('makes nothing when a new tab cannot take the kind', () => {
    expect(withDraftedDocument(unchosen(), slideBuild)).not.toBeNull();
    refuse.kind = true;
    expect(withDraftedDocument(unchosen(), slideBuild)).toBeNull();
  });

  it('makes nothing when the blank page cannot be taken off', () => {
    expect(withDraftedDocument(blankDeck(), slideBuild)).not.toBeNull();
    refuse.deleted = true;
    expect(withDraftedDocument(blankDeck(), slideBuild)).toBeNull();
  });

  it('makes nothing when the blank article cannot be written', () => {
    const article: DocumentBuild = { kind: 'article', outline, pages: [] };
    expect(withDraftedDocument(blankArticle(), article)).not.toBeNull();
    refuse.written = true;
    expect(withDraftedDocument(blankArticle(), article)).toBeNull();
  });
});

describe('withDraftedPage when the engine refuses', () => {
  it('makes nothing when the page cannot be added', () => {
    const draft = slideBuild.pages[0]!.draft;
    expect(withDraftedPage(blankDeck(), draft)).not.toBeNull();
    refuse.added = true;
    expect(withDraftedPage(blankDeck(), draft)).toBeNull();
  });
});
