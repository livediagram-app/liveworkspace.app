import { describe, expect, it } from 'vitest';
import { FAQ_CATEGORIES } from './faq-content';
import { LANDING_FAQ, landingFaq } from './landing-faq';

const ITEMS = FAQ_CATEGORIES.flatMap((c) => c.items);

describe('the FAQ', () => {
  it('asks each question once and answers it in text its structured data can carry', () => {
    expect(new Set(ITEMS.map((i) => i.q)).size).toBe(ITEMS.length);
    for (const item of ITEMS) {
      expect(item.q).toMatch(/\?$/);
      expect(typeof item.a, item.q).toBe('string');
      expect((item.a as string).length, item.q).toBeGreaterThan(60);
    }
  });

  it('gives the landing page six it still asks', () => {
    expect(landingFaq().map((i) => i.q)).toEqual([...LANDING_FAQ]);
  });
});
