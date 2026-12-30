import { describe, expect, it } from 'vitest';
import {
  AGREE_OPTIONS,
  NPS_SCORES,
  npsGroupOf,
  npsOf,
  npsScoreOf,
  npsShareText,
  type NpsResult,
} from './nps';

// The NPS score (docs/specs/030-forms/forms.md "The Summary", "How an NPS score is rounded").

// How many gave each score, from "score: people".
const counts = (given: Record<number, number>) => NPS_SCORES.map((n) => given[n] ?? 0);
const shares = (r: NpsResult) => [
  npsShareText(r.groups.promoters, r.answered),
  npsShareText(r.groups.passives, r.answered),
  npsShareText(r.groups.detractors, r.answered),
];

describe('npsScoreOf', () => {
  it('reads 0 to 10, as a number or digits, 0 told from nothing', () => {
    expect(npsScoreOf(0)).toBe(0);
    expect(npsScoreOf('0')).toBe(0);
    expect(npsScoreOf(' 10 ')).toBe(10);
    for (const no of [
      '',
      ' ',
      null,
      undefined,
      false,
      true,
      [],
      ['0'],
      -1,
      11,
      7.5,
      '7.5',
      NaN,
      '0x1',
    ])
      expect(npsScoreOf(no), String(no)).toBeNull();
  });
});

describe('npsGroupOf', () => {
  it('splits the scale at 6 and 8', () => {
    expect(NPS_SCORES.map(npsGroupOf)).toEqual([
      ...Array.from({ length: 7 }, () => 'detractors'),
      'passives',
      'passives',
      'promoters',
      'promoters',
    ]);
  });
});

describe('npsOf', () => {
  it('has no score with no answers, rather than 0', () => {
    const r = npsOf(counts({}));
    expect(r).toMatchObject({ answered: 0, score: null });
    expect(npsOf([]).score).toBeNull();
    expect(shares(r)).toEqual(['0%', '0%', '0%']);
  });

  it('is 100, 0 or -100 from one answer', () => {
    expect(npsOf(counts({ 10: 1 })).score).toBe(100);
    expect(npsOf(counts({ 9: 1 })).score).toBe(100);
    expect(npsOf(counts({ 8: 1 })).score).toBe(0);
    expect(npsOf(counts({ 7: 1 })).score).toBe(0);
    expect(npsOf(counts({ 6: 1 })).score).toBe(-100);
    expect(npsOf(counts({ 0: 1 })).score).toBe(-100);
  });

  it('is the same however many give the same answer', () => {
    for (const n of NPS_SCORES)
      expect(npsOf(counts({ [n]: 37 })).score, String(n)).toBe(npsOf(counts({ [n]: 1 })).score);
    const zeros = npsOf(counts({ 0: 37 }));
    expect(zeros.groups.detractors).toEqual({ count: 37, tenths: 1000 });
    expect(shares(zeros)).toEqual(['0%', '0%', '100%']);
  });

  it('shows whole shares whole, and others to a tenth', () => {
    const r = npsOf(counts({ 10: 2, 7: 1, 3: 1 }));
    expect(r.score).toBe(25);
    expect(shares(r)).toEqual(['50%', '25%', '25%']);
    const thirds = npsOf(counts({ 9: 2, 0: 1 }));
    expect(shares(thirds)).toEqual(['66.7%', '0%', '33.3%']);
    expect(thirds.score).toBe(33);
  });

  it('gives a lone tenth between equal promoters and detractors to Passives', () => {
    const r = npsOf(counts({ 10: 1, 8: 1, 0: 1 }));
    expect(shares(r)).toEqual(['33.3%', '33.4%', '33.3%']);
    expect(r.score).toBe(0);
    // Promoters and detractors lost more than Passives did, and still show alike.
    const uneven = npsOf(counts({ 10: 5, 8: 4, 0: 5 }));
    expect(uneven.groups.promoters.tenths).toBe(uneven.groups.detractors.tenths);
    expect(Object.is(uneven.score, 0)).toBe(true);
  });

  it('rounds a half away from zero, the same both ways', () => {
    expect(npsOf(counts({ 10: 87, 8: 113 })).score).toBe(44);
    expect(npsOf(counts({ 0: 87, 8: 113 })).score).toBe(-44);
    expect(npsOf(counts({ 10: 10, 8: 13 })).score).toBe(44);
  });

  // Every mix of up to 24 people, and some large ones: what the spec promises of the figures on screen.
  it('always shows shares that make 100% and the score they give', () => {
    const mixes: [number, number, number][] = [];
    for (let p = 0; p <= 24; p += 1)
      for (let s = 0; p + s <= 24; s += 1)
        for (let d = 0; p + s + d <= 24; d += 1) if (p + s + d) mixes.push([p, s, d]);
    mixes.push([4999, 0, 1], [1, 4998, 1], [1667, 1667, 1666], [1, 0, 4999]);
    for (const [p, s, d] of mixes) {
      const r = npsOf(counts({ 10: p, 8: s, 2: d }));
      const { promoters, passives, detractors } = r.groups;
      const at = `${p}/${s}/${d}`;
      expect(promoters.tenths + passives.tenths + detractors.tenths, at).toBe(1000);
      const diff = (promoters.tenths - detractors.tenths) / 10;
      expect(Math.abs(r.score! - diff), at).toBeLessThanOrEqual(0.5);
      expect(Math.abs(r.score! - (100 * (p - d)) / (p + s + d)), at).toBeLessThan(0.7);
      if (p === d) expect(promoters.tenths, at).toBe(detractors.tenths);
      for (const g of [promoters, passives, detractors]) if (!g.count) expect(g.tenths, at).toBe(0);
      // Swapped, the score is its own opposite.
      const opposite = npsOf(counts({ 10: d, 8: s, 2: p })).score!;
      expect(r.score! + opposite, at).toBe(0);
    }
  });
});

describe('npsShareText', () => {
  it('never says none of someone, nor all short of everyone', () => {
    const r = npsOf(counts({ 10: 4999, 0: 1 }));
    expect(npsShareText(r.groups.detractors, r.answered)).toBe('<0.1%');
    expect(npsShareText(r.groups.promoters, r.answered)).toBe('>99.9%');
  });
});

it('keeps Agree or Disagree in scale order', () => {
  expect(AGREE_OPTIONS).toEqual([
    'Strongly Disagree',
    'Disagree',
    'Neither Agree nor Disagree',
    'Agree',
    'Strongly Agree',
  ]);
});
