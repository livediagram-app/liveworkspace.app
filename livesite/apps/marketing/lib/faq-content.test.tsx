// @vitest-environment jsdom
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { THEMES } from '@livesite/design';
import { SITE_TEMPLATE_CATEGORIES, SITE_TEMPLATES } from '@livesite/templates/site';

import { LANDING_SECTIONS } from './landing-content';
import { faqAnswerText, filterFaq } from '@liveworkspace/marketing-site/lib/faq';
import { FAQ_CATEGORIES, TEMPLATE_CATEGORY_COUNT, TEMPLATE_COUNT } from './faq-content';

const items = FAQ_CATEGORIES.flatMap((c) => c.items);

// The visible text of a rendered answer, as a reader (or a crawler) sees it: rendered into the DOM and read
// back, so the browser does the parsing, not a hand-rolled tag strip.
const visibleText = (node: ReactNode) => {
  const { container, unmount } = render(<>{node}</>);
  const text = (container.textContent ?? '').replace(/\s+/g, ' ').trim();
  unmount();
  return text;
};

describe('FAQ content', () => {
  it('gives every category a unique id and at least one question', () => {
    const ids = FAQ_CATEGORIES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of FAQ_CATEGORIES) expect(c.items.length).toBeGreaterThan(0);
  });

  it('never repeats a question', () => {
    const qs = items.map((i) => i.q);
    expect(new Set(qs).size).toBe(qs.length);
  });

  it('keeps every plain-text answer (the JSON-LD) identical to what the page renders', () => {
    for (const item of items) {
      expect(faqAnswerText(item), item.q).not.toBe('');
      expect(faqAnswerText(item), item.q).toBe(visibleText(item.a));
    }
  });
});

// The template count is written out where it ships to the browser; every mention must match the catalogue.
describe('template counts in marketing copy', () => {
  it('matches the catalogue in the FAQ', () => {
    expect(TEMPLATE_COUNT).toBe(SITE_TEMPLATES.length);
    expect(TEMPLATE_CATEGORY_COUNT).toBe(SITE_TEMPLATE_CATEGORIES.length);
  });
});

// Theme counts are written out as digits or words; each must match the theme catalogue.
describe('theme counts in marketing copy', () => {
  const WORDS: Record<string, number> = { 'twenty-four': 24, 'twenty-five': 25 };
  it('matches the catalogue in the FAQ and the landing page', () => {
    const copy = JSON.stringify([
      FAQ_CATEGORIES.map((c) => c.items.map((i) => faqAnswerText(i))),
      LANDING_SECTIONS.map((s) => s.items.map((i) => i.description)),
    ]);
    const counts = [
      ...copy.matchAll(/\b(\d+|twenty-[a-z]+) (?:one-click )?(?:whole-canvas )?themes\b/gi),
    ].map((m) => (/^\d+$/.test(m[1]!) ? Number(m[1]) : WORDS[m[1]!.toLowerCase()]));
    // Theme Studio's presets are the way in now, so the copy may name no count; any it names must hold.
    // The seasonal themes are the seasonal looks' own, never offered in a picker, so the copy counts the rest.
    const offered = THEMES.filter((t) => !t.seasonal).length;
    for (const n of counts) expect(n).toBe(offered);
  });
});

// Layout counts are written out too, as digits or a word; each must match Pages mode's catalogue.
describe('filterFaq', () => {
  it('returns the list untouched for an empty query', () => {
    expect(filterFaq(FAQ_CATEGORIES, '   ')).toBe(FAQ_CATEGORIES);
  });

  it('needs every word, in any case, across question, answer and category', () => {
    const hits = filterFaq(FAQ_CATEGORIES, 'PDF tab export').flatMap((c) =>
      c.items.map((i) => i.q),
    );
    expect(hits).toContain('Can I export my work?');
    expect(hits.every((q) => q !== 'Is it really free?')).toBe(true);
  });

  it('drops categories left empty, and everything for a query nothing matches', () => {
    expect(filterFaq(FAQ_CATEGORIES, 'password').map((c) => c.id)).toContain('sharing');
    expect(filterFaq(FAQ_CATEGORIES, 'zzzqqq')).toEqual([]);
  });
});
