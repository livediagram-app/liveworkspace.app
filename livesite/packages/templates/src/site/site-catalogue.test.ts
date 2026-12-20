import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../templates';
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
      category: 'business',
    });
    expect(templates.at(-1)).toMatchObject({ kind: BLANK_SITE_ID, category: 'blanks' });
  });

  it('lists no wireframe kind', () => {
    const kinds = new Set(siteTemplateCatalogue().templates.map((t) => t.kind));
    for (const t of TEMPLATES)
      if (t.kind !== 'blank') expect(kinds.has(t.kind), t.kind).toBe(false);
  });

  it('lists only categories something is in, each one used', () => {
    const { categories, templates } = siteTemplateCatalogue();
    expect(categories.map((c) => c.id)).toEqual([
      'business',
      'products',
      'portfolios',
      'events',
      'blogs',
      'personal',
      'blanks',
    ]);
    for (const t of templates) expect(categories.some((c) => c.id === t.category)).toBe(true);
  });

  it('lists ids every template input takes, and still takes the fork kinds as aliases', () => {
    for (const t of siteTemplateCatalogue().templates)
      expect(siteStartOf(t.kind), t.kind).not.toBeNull();
    expect(siteStartOf(BLANK_SITE_ID)).toEqual({ blank: true });
    for (const t of TEMPLATES) expect(siteStartOf(t.kind), t.kind).not.toBeNull();
  });
});

describe('an unknown template', () => {
  it('offers the closest by id, name, label or group', () => {
    expect(closestSiteTemplates('cafe')).toEqual(['bakery']);
    expect(closestSiteTemplates('conference')).toEqual(['event']);
    expect(closestSiteTemplates('empty')).toEqual(['blank']);
    expect(closestSiteTemplates('xy')).toEqual([]);
  });

  it('names the closest, then every listed id', () => {
    expect(unknownSiteTemplateText('cafe')).toBe(
      `Unknown template "cafe". Closest: bakery. Templates: ${validSiteTemplateIds()}.`,
    );
    expect(unknownSiteTemplateText('zzz')).toBe(
      'Unknown template "zzz". Templates: bakery, saas, architect, event, journal, personal, blank.',
    );
  });
});
