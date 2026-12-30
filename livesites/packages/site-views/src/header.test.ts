import { describe, expect, it } from 'vitest';
import { createSticky, type Element } from '@livesites/design';
import { headerLine, threadCounts, viewHeader, type HeaderFacts } from './header';

const facts = (over: Partial<HeaderFacts> = {}): HeaderFacts => ({
  tab: { id: 't', ref: '0b34', name: 'Bakery', kind: 'diagram' },
  site: { pages: 4, sections: 21 },
  elements: 0,
  threads: { open: 1, total: 2 },
  rev: 41,
  ...over,
});

describe('headerLine (VW8)', () => {
  it('names the tab, its pages and sections, threads and revision', () => {
    expect(headerLine(facts())).toBe(
      'tab 0b34 "Bakery" · 4 pages, 21 sections · threads 1 open/2 · rev 41',
    );
  });

  it('prints the singulars, quotes a name and leaves absent segments out', () => {
    const line = headerLine(
      facts({
        tab: { id: 't', ref: 'es', name: 'Deck "1"', kind: 'diagram' },
        site: { pages: 1, sections: 1 },
        threads: { open: 0, total: 0 },
        rev: null,
      }),
    );
    expect(line).toBe('tab es "Deck \\"1\\"" · 1 page, 1 section');
  });

  it('says a tab has no site yet, and counts the drawn elements it still holds', () => {
    const { site: _site, ...none } = facts({ threads: { open: 0, total: 0 } });
    expect(headerLine(none)).toBe('tab 0b34 "Bakery" · no site yet · rev 41');
    expect(headerLine({ ...none, elements: 30 })).toBe(
      'tab 0b34 "Bakery" · no site yet · 30 older drawn elements · rev 41',
    );
    expect(headerLine(facts({ elements: 1 }))).toContain('21 sections · 1 older drawn element ·');
  });

  it('carries the view name in JSON', () => {
    expect(viewHeader('comments', facts()).view).toBe('comments');
  });
});

describe('threadCounts (VW11)', () => {
  it('counts threads with comments, open when unresolved (E21)', () => {
    const comment = { id: 'c', text: 't', createdAt: 0, authorName: 'A', authorColor: '#000' };
    const els = [
      { ...createSticky(0, 0), commentThread: { comments: [comment], resolved: false } },
      { ...createSticky(0, 0), commentThread: { comments: [comment], resolved: true } },
      { ...createSticky(0, 0), commentThread: { comments: [], resolved: false } },
    ] as Element[];
    expect(threadCounts(els)).toEqual({ open: 1, total: 2 });
  });
});
