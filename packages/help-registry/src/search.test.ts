import { afterEach, describe, expect, it, vi } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { blogArticleUrl, blogSearchUrl, loadBlogIndex } from './blog';
import { locationWithQuery, QUERY_MAX, queryFromLocation } from './query';
import { loadOnce, queryWords, rankArticles, wordsFound, type Searchable } from './search';

const entry = (title: string, rest: Partial<Searchable> = {}): Searchable => ({
  title,
  description: '',
  keywords: '',
  ...rest,
});
const titles = (list: Searchable[]) => list.map((a) => a.title);

describe('rankArticles with an article’s own words', () => {
  const list = [
    entry('Body', { words: 'burndown chart retro velocity' }),
    entry('Keyword', { keywords: 'retro' }),
    entry('Summary', { description: 'Run a retro well' }),
    entry('Better Retro'),
    entry('Retro Board'),
  ];

  it('puts title, then summary, then keywords, then the words', () => {
    expect(titles(rankArticles(list, 'retro'))).toEqual([
      'Retro Board',
      'Better Retro',
      'Summary',
      'Keyword',
      'Body',
    ]);
  });

  it('matches the words from the start of a word only', () => {
    expect(titles(rankArticles(list, 'burn'))).toEqual(['Body']);
    expect(rankArticles(list, 'down')).toEqual([]);
  });

  it('needs every word, and puts the article needing its own words least first', () => {
    const two = [
      entry('A', { words: 'sprint velocity' }),
      entry('Sprint', { words: 'velocity' }),
      entry('Sprint alone', { words: 'x' }),
    ];
    expect(titles(rankArticles(two, 'sprint velocity'))).toEqual(['Sprint', 'A']);
    const tied = [
      entry('B', { description: 'sprint', words: 'velocity' }),
      entry('Sprint', { words: 'velocity' }),
    ];
    expect(titles(rankArticles(tied, 'sprint velocity'))).toEqual(['Sprint', 'B']);
  });

  it('reads past the punctuation round a word and spare spaces, and keeps punctuation typed alone', () => {
    expect(titles(rankArticles(list, '  better   retro? '))).toEqual(['Better Retro']);
    expect(queryWords('“What, (now)?” .vssx 3.5')).toEqual(['what', 'now', 'vssx', '3.5']);
    expect(rankArticles(list, '?')).toEqual([]);
  });

  it('reads a very long query to its cap, in little time', () => {
    const words = Array.from({ length: 700 }, (_, i) => `word${i}`).join(' ');
    const many = Array.from({ length: 200 }, (_, i) => entry(`Guide ${i}`, { words }));
    expect(queryWords('ab '.repeat(500_000)).join(' ').length).toBeLessThanOrEqual(QUERY_MAX);
    for (const query of ['word1 '.repeat(200_000), 'a'.repeat(1_000_000), '? '.repeat(500_000)])
      expect(cpuLeastMsOf(() => rankArticles(many, query))).toBeLessThan(cpuBudgetMs(60));
  });
});

describe('wordsFound', () => {
  it('names the whole words a query found that the title and summary do not show', () => {
    const a = entry('Sprint Planning', { description: 'Plan it', words: 'burndown velocity' });
    expect(wordsFound(a, 'sprint burn velo')).toEqual(['burndown', 'velocity']);
    expect(wordsFound(a, 'plan')).toEqual([]);
    expect(wordsFound(entry('X'), 'plan')).toEqual([]);
  });
});

describe('loading an index', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads once for each key, and again after a failure', async () => {
    const load = vi.fn((key: string) =>
      load.mock.calls.length === 1 ? Promise.reject(new Error('offline')) : Promise.resolve(key),
    );
    const once = loadOnce(load);
    await expect(once('a')).rejects.toThrow('offline');
    expect(await Promise.all([once('a'), once('a'), once('b')])).toEqual(['a', 'a', 'b']);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('reads the blog’s index from the origin it is given, and fails on an error page', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValue({ ok: true, json: async () => [{ slug: 'okrs' }] });
    vi.stubGlobal('fetch', fetch);
    await expect(loadBlogIndex('https://x.test')).rejects.toThrow('503');
    expect(await loadBlogIndex('https://x.test')).toEqual([{ slug: 'okrs' }]);
    expect(fetch).toHaveBeenLastCalledWith('https://x.test/blog/search-index.json');
  });

  it('keeps a search in an address', () => {
    expect(queryFromLocation('?q=a%20b')).toBe('a b');
    expect(queryFromLocation('')).toBe('');
    expect(locationWithQuery('https://x.test/blog', ' retro ')).toBe('https://x.test/blog?q=retro');
    expect(locationWithQuery('https://x.test/blog?q=retro', ' ')).toBe('https://x.test/blog');
  });

  it('addresses an article and a search', () => {
    expect(blogArticleUrl('https://x.test', 'okrs')).toBe('https://x.test/blog/okrs');
    expect(blogSearchUrl('', ' a & b ')).toBe('/blog?q=a%20%26%20b');
  });
});
