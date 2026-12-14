import { describe, expect, it } from 'vitest';
import { laidOutPagesOf, type ArticleDrawOp, type Tab } from '@liveknowledge/document';
import { estimatedPageOps } from './article-estimate-cache';
import { pageWriting } from './article-export';

// An article whose writing is not mounted is drawn from its estimated lines.
type Text = Extract<ArticleDrawOp, { k: 'text' }>;
const card = (n: number) => ({
  blocks: [{ id: `h${n}`, type: 'paragraph', style: 'h1', runs: [{ text: `Card ${n}` }] }],
});
const stack = (count: number): Tab =>
  ({
    id: 't',
    name: 'Tab',
    elements: [],
    pages: Array.from({ length: count }, (_, i) => ({
      id: `p${i}`,
      orientation: 'portrait' as const,
      kind: 'article' as const,
      flow: `f${i}`,
    })),
    articles: Object.fromEntries(Array.from({ length: count }, (_, i) => [`f${i}`, card(i + 1)])),
  }) as unknown as Tab;

describe('an unmounted card', () => {
  it('is set from the estimate, its text on its own page', () => {
    const tab = stack(3);
    const page = laidOutPagesOf(tab)[2]!;
    const texts = (estimatedPageOps(tab, page) ?? []).filter((o): o is Text => o.k === 'text');
    expect(texts.map((o) => o.text)).toEqual(['Card 3']);
    expect(texts[0]!.x).toBeGreaterThan(page.rect.x);
  });

  it('is estimated again only when its writing, place or theme changes', () => {
    const tab = stack(2);
    const page = laidOutPagesOf(tab)[0]!;
    const first = estimatedPageOps(tab, page);
    expect(estimatedPageOps(tab, page)).toBe(first);
    expect(estimatedPageOps({ ...tab, theme: 'ocean' }, page)).not.toBe(first);
    const moved = { ...page, rect: { ...page.rect, x: page.rect.x + 10 } };
    expect(estimatedPageOps(tab, moved, [moved])![0]).not.toEqual(first![0]);
  });

  it('reads its writing off what holds the articles, the page alone without a tab', () => {
    const tab = stack(2);
    const page = laidOutPagesOf(tab)[1]!;
    expect(estimatedPageOps({ articles: tab.articles }, page)?.length).toBeGreaterThan(0);
    expect(estimatedPageOps({ articles: tab.articles }, page, [page])?.length).toBeGreaterThan(0);
  });

  it('has nothing to draw without a flow or its writing', () => {
    const tab = stack(1);
    const page = laidOutPagesOf(tab)[0]!;
    expect(estimatedPageOps(tab, { ...page, flow: undefined })).toBeUndefined();
    expect(estimatedPageOps(tab, { ...page, flow: 'gone' })).toBeUndefined();
    expect(estimatedPageOps({}, page)).toBeUndefined();
    expect(estimatedPageOps({ articles: 'x' }, page)).toBeUndefined();
  });

  it('gives an export its words', () => {
    const tab = stack(2);
    const page = laidOutPagesOf(tab)[1]!;
    const ops = pageWriting(tab, page)?.ops ?? [];
    expect(ops.some((o) => o.k === 'text' && o.text === 'Card 2')).toBe(true);
  });
});
