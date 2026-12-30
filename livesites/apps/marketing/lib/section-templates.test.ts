import { describe, expect, it } from 'vitest';
import { SITE_TEMPLATES } from '@livesites/templates/site';
import { LANDING_SECTION_IDS } from '@/lib/landing-content';
import {
  SECTION_TEMPLATE_IDS,
  SECTION_TEMPLATES_MAX,
  sectionTemplates,
} from '@/lib/section-templates';

const SITE_IDS = new Set(SITE_TEMPLATES.map((t) => t.id));

describe('each category page’s templates', () => {
  it('has a list for every category and none for a category that does not exist', () => {
    expect(Object.keys(SECTION_TEMPLATE_IDS).sort()).toEqual([...LANDING_SECTION_IDS].sort());
  });

  it.each(LANDING_SECTION_IDS)('%s lists up to six site templates, each once', (id) => {
    const ids = SECTION_TEMPLATE_IDS[id] ?? [];
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThanOrEqual(SECTION_TEMPLATES_MAX);
    expect(new Set(ids).size).toBe(ids.length);
    // A renamed or removed site template fails here rather than quietly dropping off the page.
    expect(ids.filter((k) => !SITE_IDS.has(k))).toEqual([]);
    expect(sectionTemplates(id).map((t) => t.id)).toEqual(ids);
  });

  it('has nothing for an unknown category', () => {
    expect(sectionTemplates('nope')).toEqual([]);
  });
});
