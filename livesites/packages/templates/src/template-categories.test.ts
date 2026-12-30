import { describe, expect, it } from 'vitest';
import { EDITOR_MODES } from '@livesites/design';
import {
  TEMPLATE_ALSO_IN,
  TEMPLATE_CATEGORIES,
  isInTemplateCategory,
  templateCategories,
  templateCategory,
} from './template-categories';
import { isBlankTemplate, templateEditorMode } from './template-modes';
import { templateKeywords } from './template-keywords';
import { templateMatchesQuery } from './template-search';
import { TEMPLATES, type TemplateKind } from './templates';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

// docs/specs/008-canvas/canvas-and-palette.md "Template categories".
describe('template categories', () => {
  const ids = TEMPLATE_CATEGORIES.map((c) => c.id);

  it('are the five kinds of site livesites has, alphabetical by label, Title Case, with short descriptions', () => {
    expect(TEMPLATE_CATEGORIES.map((c) => c.label)).toEqual([
      'Blogs',
      'Business',
      'Events',
      'Landing Pages',
      'Portfolios',
    ]);
    const labels = TEMPLATE_CATEGORIES.map((c) => c.label);
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'en')));
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of TEMPLATE_CATEGORIES) {
      // The Community's words for them (community-categories.test.ts), one short sentence each.
      expect(c.description.length, c.id).toBeGreaterThanOrEqual(25);
      expect(c.description.length, c.id).toBeLessThanOrEqual(50);
      expect(c.description, c.id).toMatch(/\.$/);
      expect(c.description, c.id).not.toMatch(/\u2014/);
    }
  });

  it('gives every template but the blanks exactly one primary category, and the blanks none', () => {
    for (const t of TEMPLATES) {
      const primary = templateCategory(t.kind);
      if (isBlankTemplate(t.kind)) {
        expect(primary, t.kind).toBeNull();
        expect(templateCategories(t.kind), t.kind).toEqual([]);
      } else {
        expect(ids, t.kind).toContain(primary);
        expect(templateCategories(t.kind)[0], t.kind).toBe(primary);
      }
    }
  });

  it('pins the primary counts', () => {
    const counts = ids.map((id) => TEMPLATES.filter((t) => templateCategory(t.kind) === id).length);
    expect(Object.fromEntries(ids.map((id, i) => [id, counts[i]]))).toEqual({
      blog: 1,
      business: 2,
      events: 1,
      landing: 2,
      portfolio: 1,
    });
  });

  it('cross-lists only real templates into real categories, never their primary, never twice', () => {
    const kinds = new Set(TEMPLATES.map((t) => t.kind));
    for (const [kind, also] of Object.entries(TEMPLATE_ALSO_IN)) {
      expect(kinds.has(kind as TemplateKind), kind).toBe(true);
      expect(isBlankTemplate(kind as TemplateKind), kind).toBe(false);
      for (const c of also) expect(ids, `${kind} ${c}`).toContain(c);
      expect(also, kind).not.toContain(templateCategory(kind as TemplateKind));
      expect(new Set(also).size, kind).toBe(also.length);
    }
    expect(isInTemplateCategory('wireframe-portfolio', 'portfolio')).toBe(true);
    expect(isInTemplateCategory('wireframe-online-store', 'business')).toBe(true);
    // Cross-listed: an event's home page is a landing page for its tickets.
    expect(isInTemplateCategory('wireframe-event-site', 'events')).toBe(true);
    expect(isInTemplateCategory('wireframe-event-site', 'landing')).toBe(true);
    expect(isInTemplateCategory('blank', 'business')).toBe(false);
  });

  it('leaves no category empty, every template in it opening in Pages', () => {
    for (const id of ids) {
      const inIt = TEMPLATES.filter((t) => isInTemplateCategory(t.kind, id));
      expect(inIt.length, id).toBeGreaterThan(0);
      for (const t of inIt) expect(EDITOR_MODES, t.kind).toContain(templateEditorMode(t.kind));
    }
  });
});

describe('template search words', () => {
  it('gives every template words of its own, lower case, each once', () => {
    for (const t of TEMPLATES) {
      const words = templateKeywords(t.kind);
      expect(words.length, t.kind).toBeGreaterThan(0);
      expect(new Set(words).size, t.kind).toBe(words.length);
      for (const w of words) expect(w, t.kind).toBe(w.toLowerCase());
    }
  });

  it('finds templates by the words people use', () => {
    const find = (q: string) =>
      TEMPLATES.filter((t) => templateMatchesQuery(t, q)).map((t) => t.kind);
    expect(find('iphone')).toEqual(['blank-wireframe-phone']);
    expect(find('conference')).toContain('wireframe-event-site');
    expect(find('ecommerce')).toEqual(['wireframe-online-store']);
    expect(find('photographer')).toContain('wireframe-portfolio');
    // A category label finds what is in it; every word must match.
    expect(find('portfolios')).toEqual(expect.arrayContaining(['wireframe-portfolio']));
    expect(find('landing pages')).toEqual(
      expect.arrayContaining(['wireframe-website', 'wireframe-launch-site']),
    );
    expect(find('blog zebra')).toEqual([]);
    expect(find('')).toHaveLength(TEMPLATES.length);
  });

  it('reads punctuation and hyphens as no part of a word, in the query and the templates alike', () => {
    const find = (q: string) =>
      TEMPLATES.filter((t) => templateMatchesQuery(t, q)).map((t) => t.kind);
    expect(find('e-commerce')).toContain('wireframe-online-store');
    expect(find('sign-up')).toContain('wireframe-launch-site');
    // Run together, a hyphenated name is found too ("event site" from the kind wireframe-event-site).
    expect(find('event site')).toContain('wireframe-event-site');
    // A query of punctuation alone is no query.
    expect(find(' - ')).toHaveLength(TEMPLATES.length);
  });

  it('matches the whole catalogue in well under a frame (it runs on every keystroke)', () => {
    const t0 = cpuNowMs();
    for (let i = 0; i < 100; i++)
      TEMPLATES.filter((t) => templateMatchesQuery(t, 'wireframe app page'));
    expect((cpuNowMs() - t0) / 100).toBeLessThan(cpuBudgetMs(4));
  });
});
