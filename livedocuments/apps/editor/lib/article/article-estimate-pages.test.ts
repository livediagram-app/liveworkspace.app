import { describe, expect, it } from 'vitest';
import { laidOutPagesOf, type ArticleDrawOp, type Page, type Tab } from '@livedocuments/document';
import { estimatedPageOps } from './article-estimate-cache';
import { pageWriting } from './article-export';

// docs/specs/007-editor/article-pages.md "Headers and footers", "Everywhere a page goes": an article whose editor is
// not mounted is exported from its estimate, on the paper its pages have now, its header and footer drawn once.
const tabOf = (background?: Page['background']): Tab =>
  ({
    id: 't',
    name: 'Tab',
    elements: [],
    pages: ['p1', 'p2'].map((id) => ({
      id,
      kind: 'article',
      size: 'a4',
      orientation: 'portrait',
      flow: 'f',
      ...(background ? { background } : {}),
    })),
    articles: {
      f: {
        style: { pageNumbers: true, header: { left: 'Brief' } },
        blocks: [
          { id: 'a', type: 'paragraph', runs: [{ text: 'One' }] },
          { id: 'b', type: 'pageBreak' },
          { id: 'c', type: 'paragraph', runs: [{ text: 'Two' }] },
        ],
      },
    },
  }) as unknown as Tab;
const dark = { fill: { kind: 'solid', color: '#0f172a' } } as Page['background'];
const words = (ops: readonly ArticleDrawOp[] | undefined) =>
  (ops ?? []).flatMap((o) => (o.k === 'text' ? [o] : []));

describe('an article exported from its estimate', () => {
  it('draws its header and page number once', () => {
    const tab = tabOf();
    const page = laidOutPagesOf(tab)[1]!;
    expect(words(pageWriting(tab, page)?.ops).map((o) => o.text)).toEqual(['Two', 'Brief', '2']);
  });

  it('takes the ink of its page’s paper as it is now, the header and page number with it', () => {
    const light = tabOf();
    const at = (tab: Tab) =>
      words(pageWriting(tab, laidOutPagesOf(tab)[0]!)?.ops).map((o) => o.color);
    expect(at(light)).toEqual(['#1e293b', 'rgb(71 85 105)', 'rgb(71 85 105)']);
    // The same writing, its pages given a dark fill.
    const night = { ...tabOf(dark), articles: light.articles } as Tab;
    const white = 'rgba(255, 255, 255, 0.55)';
    expect(at(night)).toEqual(['#e2e8f0', white, white]);
  });

  it('is estimated once for all its pages', () => {
    const tab = tabOf();
    const [one, two] = laidOutPagesOf(tab);
    const first = estimatedPageOps(tab, one!);
    expect(words(estimatedPageOps(tab, two!)).map((o) => o.text)).toEqual(['Two']);
    expect(estimatedPageOps(tab, one!)).toBe(first);
  });
});
