import { describe, expect, it } from 'vitest';
import { TEMPLATE_KINDS } from '../templates';
import { siteStartOf } from './kind-sites';
import {
  BLANK_SITE_ID,
  closestSiteTemplates,
  siteTemplateCatalogue,
  unknownSiteTemplateText,
  validSiteTemplateIds,
} from './site-catalogue';
import { SITE_TEMPLATES } from './sites';

// docs/specs/015-api/mcp-server.md §4.5.
describe('siteTemplateCatalogue', () => {
  it('lists the site templates in the gallery order, then the Blank Site', () => {
    const { templates } = siteTemplateCatalogue();
    expect(templates.map((t) => t.kind)).toEqual([...SITE_TEMPLATES.map((t) => t.id), 'blank']);
    expect(templates[0]).toEqual({
      kind: 'bakery',
      title: SITE_TEMPLATES[0]!.name,
      description: `${SITE_TEMPLATES[0]!.label}. ${SITE_TEMPLATES[0]!.blurb}`,
      category: 'food-drink',
    });
    expect(templates.at(-1)).toMatchObject({ kind: BLANK_SITE_ID, category: 'blanks' });
  });

  it('lists no wireframe kind', () => {
    const kinds = new Set(siteTemplateCatalogue().templates.map((t) => t.kind));
    for (const kind of TEMPLATE_KINDS)
      if (kind !== 'blank') expect(kinds.has(kind), kind).toBe(false);
  });

  it('lists only categories something is in, each one used', () => {
    const { categories, templates } = siteTemplateCatalogue();
    expect(categories.map((c) => c.id)).toEqual([
      'food-drink',
      'local-services',
      'health-wellness',
      'shops-makers',
      'creative',
      'business',
      'events',
      'community',
      'property-travel',
      'personal',
      'blanks',
    ]);
    for (const t of templates) expect(categories.some((c) => c.id === t.category)).toBe(true);
  });

  it('lists ids every template input takes, and still takes the fork kinds as aliases', () => {
    for (const t of siteTemplateCatalogue().templates)
      expect(siteStartOf(t.kind), t.kind).not.toBeNull();
    expect(siteStartOf(BLANK_SITE_ID)).toEqual({ blank: true });
    for (const kind of TEMPLATE_KINDS) expect(siteStartOf(kind), kind).not.toBeNull();
  });
});

describe('an unknown template', () => {
  it('offers the closest by id, name, label, group or keywords', () => {
    expect(closestSiteTemplates('sourdough')).toEqual(['bakery']);
    expect(closestSiteTemplates('conference')).toContain('event');
    expect(closestSiteTemplates('plumb')).toContain('plumber');
    expect(closestSiteTemplates('empty')).toEqual(['blank']);
    expect(closestSiteTemplates('xy')).toEqual([]);
  });

  it('names the closest, then every listed id', () => {
    expect(unknownSiteTemplateText('sourdough')).toBe(
      `Unknown template "sourdough". Closest: bakery. Templates: ${validSiteTemplateIds()}.`,
    );
    expect(unknownSiteTemplateText('zzz')).toBe(
      `Unknown template "zzz". Templates: ${validSiteTemplateIds()}.`,
    );
    expect(validSiteTemplateIds()).toMatch(/^food-drink: bakery, .*; personal: .*memorial; blank$/);
  });
});
