import { describe, expect, it } from 'vitest';
import { TEMPLATE_KINDS } from '../templates';
import { SITE_TEMPLATES } from './sites';
import { siteOfStart, siteStartName, siteStartOf } from './kind-sites';

// docs/specs/030-site/section-library.md "The fork's template kinds".
describe('siteStartOf', () => {
  it('answers a site template id with itself', () => {
    for (const t of SITE_TEMPLATES) expect(siteStartOf(t.id)).toEqual({ template: t });
  });

  it('maps every template kind to a site, none to a wireframe tab', () => {
    for (const kind of TEMPLATE_KINDS) expect(siteStartOf(kind), kind).not.toBeNull();
  });

  it('maps each kind to its closest site', () => {
    const idOf = (v: string) => {
      const s = siteStartOf(v);
      return s && 'template' in s ? s.template.id : s ? 'blank' : null;
    };
    expect(idOf('wireframe-website')).toBe('saas');
    expect(idOf('wireframe-launch-site')).toBe('saas');
    expect(idOf('wireframe-company-site')).toBe('saas');
    expect(idOf('wireframe-online-store')).toBe('bakery');
    expect(idOf('wireframe-portfolio')).toBe('architect');
    expect(idOf('wireframe-event-site')).toBe('event');
    expect(idOf('wireframe-blog')).toBe('journal');
    // A retired kind follows its replacement.
    expect(idOf('browser-wireframe')).toBe('saas');
    for (const blank of [
      'blank',
      'blank-illustration',
      'blank-wireframe-browser',
      'blank-wireframe-laptop',
      'blank-wireframe-tablet',
      'blank-wireframe-phone',
    ])
      expect(idOf(blank), blank).toBe('blank');
  });

  it('refuses what is neither', () => {
    expect(siteStartOf('no-such-template')).toBeNull();
    expect(siteStartOf('')).toBeNull();
    expect(siteStartOf(undefined)).toBeNull();
    expect(siteStartOf(3)).toBeNull();
  });
});

describe('siteOfStart', () => {
  it("builds a template's whole site", () => {
    const start = siteStartOf('wireframe-blog')!;
    const site = siteOfStart(start, 'Ignored');
    expect(site.settings.template).toBe('journal');
    expect(site.pages.length).toBeGreaterThan(1);
    expect(siteStartName(start, 'Ignored')).toBe('Weather Permitting');
  });

  it('builds the Blank Site under the name given', () => {
    const start = siteStartOf('blank-wireframe-phone')!;
    const site = siteOfStart(start, 'Launch');
    expect(site.settings.name).toBe('Launch');
    expect(site.pages).toHaveLength(1);
    expect(siteStartName(start, 'Launch')).toBe('Launch');
  });
});
