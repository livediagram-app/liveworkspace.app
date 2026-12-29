// Every template starts with a page transition to suit it (docs/specs/030-site/site-templates.md "Themes").
import { describe, expect, it } from 'vitest';
import { PAGE_TRANSITIONS, THEME_PRESETS } from '@livesites/design/site';
import { buildSiteFromTemplate, siteTemplateTheme } from '../site-template';
import { SITE_TEMPLATES } from './index';
import { TEMPLATE_TRANSITIONS } from './template-transitions';

describe('template page transitions', () => {
  it('gives every template a transition: its preset’s, or its own from the table', () => {
    for (const t of SITE_TEMPLATES) {
      const theme = siteTemplateTheme(t);
      expect(theme.transition, t.id).toBeDefined();
      expect(PAGE_TRANSITIONS).toContain(theme.transition);
      if (typeof t.theme === 'string') {
        const preset = THEME_PRESETS.find((p) => p.id === t.theme)!;
        expect(theme.transition, t.id).toBe(preset.theme.transition);
        expect(TEMPLATE_TRANSITIONS[t.id], `${t.id} wears a preset`).toBeUndefined();
      } else {
        expect(theme.transition, t.id).toBe(TEMPLATE_TRANSITIONS[t.id]!.transition);
      }
    }
  });

  it('names no template the table does not have', () => {
    const ids = new Set(SITE_TEMPLATES.map((t) => t.id));
    for (const id of Object.keys(TEMPLATE_TRANSITIONS)) expect(ids.has(id), id).toBe(true);
  });

  it('builds the site in its transition and speed', () => {
    const law = SITE_TEMPLATES.find((t) => t.id === 'law-firm')!;
    const site = buildSiteFromTemplate(law);
    expect(site.theme.transition).toBe('fade');
    expect(site.theme.transitionSpeed).toBe('slow');
  });

  it('uses most of the transitions across the templates, not one for all', () => {
    const used = new Set(SITE_TEMPLATES.map((t) => siteTemplateTheme(t).transition));
    expect(used.size).toBeGreaterThanOrEqual(7);
  });
});
