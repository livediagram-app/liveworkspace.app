import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { MATCHES_MAX, countWords, findAll, foldParts, foldQuery, marksOf } from './find';

const places = (parts: string[], query: string, breaks?: (p: number) => boolean) => {
  const folded = foldParts(parts, breaks);
  return marksOf(folded, findAll(folded, foldQuery(query))).map((m) => [
    m.match,
    parts[m.part]!.slice(m.from, m.to),
  ]);
};

describe('find', () => {
  it('ignores case, and gives the words back as they are written', () => {
    expect(places(['The Client may hold a Retention. RETENTION is paid.'], 'retention')).toEqual([
      [0, 'Retention'],
      [1, 'RETENTION'],
    ]);
  });

  it('finds words that run over a line’s end, in each part they cover', () => {
    expect(places(['Half of the', 'retention is paid'], 'the retention', () => true)).toEqual([
      [0, 'the'],
      [0, 'retention'],
    ]);
    // Parts of one line are written as they are: nothing stands between them.
    expect(places(['ret', 'ention'], 'retention')).toEqual([
      [0, 'ret'],
      [0, 'ention'],
    ]);
  });

  it('takes any run of spaces as one, in the text and in what is typed', () => {
    expect(places(['a  \n\t b'], ' a   b ')).toEqual([[0, 'a  \n\t b']]);
  });

  it('keeps every character’s place past one that grows when made small', () => {
    expect(places(['İİ wall'], 'WALL')).toEqual([[0, 'wall']]);
  });

  it('finds nothing for nothing, and stops at the most it keeps', () => {
    expect(findAll(foldParts(['aaa']), foldQuery('  '))).toEqual([]);
    expect(findAll(foldParts(['aaaa']), 'aa')).toHaveLength(2);
    expect(findAll(foldParts(['a'.repeat(50)]), 'a', 10)).toHaveLength(10);
  });

  it('says how many, and which', () => {
    expect(countWords(3, 0, false)).toBe('1 of 3');
    expect(countWords(3, -1, true)).toBe('3 so far');
    expect(countWords(0, -1, true)).toBe('Searching');
    expect(countWords(0, -1, false)).toBe('No matches');
    expect(countWords(MATCHES_MAX, 4, false)).toBe('5 of 10,000+');
  });

  it('folds 1 MB within a moment', () => {
    const text = 'The wall is damp, and the plaster waits.\n'.repeat(25_000);
    expect(cpuMsOf(() => findAll(foldParts([text]), 'plaster'))).toBeLessThan(cpuBudgetMs(800));
  });
});
