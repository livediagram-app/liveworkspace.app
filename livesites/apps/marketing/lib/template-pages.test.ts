import { SITE_TEMPLATES } from '@livesites/templates/site';
import { SITE_URL } from '@livesites/ui';
import { describeTemplatePages } from '@liveworkspace/marketing-site/lib/template-pages-testing';
import { describe, expect, it } from 'vitest';
import sitemap from '../app/sitemap';
import { TEMPLATE_COPY } from './template-copy';
import { templateInside } from './template-inside';
import { TEMPLATE_PAGES, comparisonFor, templatePicture, templateUseHref } from './template-pages';

// docs/specs/019-marketing/marketing-site.md "Template pages": one page per site template, pictured rather than drawn,
// so the shared checks run without a drawing to write out.
describeTemplatePages({
  product: 'livesites',
  site: SITE_URL,
  pages: TEMPLATE_PAGES,
  listed: SITE_TEMPLATES.map((t) => t.id),
  unlisted: ['wireframe-website', 'wireframe-blog', 'blank-wireframe-browser'],
  copy: TEMPLATE_COPY,
  sitemap,
});

describe('livesites template pages', () => {
  it('names each page for the kind of site it makes, under Start a Site’s groups', () => {
    const bakery = TEMPLATE_PAGES.find((p) => p.kind === 'bakery')!;
    expect(bakery.title).toBe('Bakery Website');
    expect(bakery.categories).toEqual([{ id: 'business', label: 'Business' }]);
    expect(TEMPLATE_PAGES.map((p) => p.categories[0]!.label)).toEqual([
      'Business',
      'Products',
      'Portfolios',
      'Events',
      'Blogs',
      'Personal',
    ]);
  });

  it('makes the site straight away from Use this template', () => {
    expect(templateUseHref('event', 'Template.Use')).toBe('/new?template=event&via=Template.Use');
  });

  it('pictures every template with its own home page', () => {
    for (const p of TEMPLATE_PAGES) {
      expect(templatePicture(p.kind).src).toBe(`/template-shots/${p.kind}-desktop-720.jpg`);
      expect(templatePicture(p.kind).srcSet).toContain(
        `/template-shots/${p.kind}-desktop.jpg 1440w`,
      );
    }
  });

  it('links the Webflow comparison for every template', () => {
    for (const page of TEMPLATE_PAGES) {
      expect(comparisonFor(page)?.href, page.kind).toBe('/alternatives/webflow');
    }
  });

  it('lists every page each template makes, with its sections in words', () => {
    const inside = templateInside('bakery')!;
    expect(inside.theme).toBe('Warm Craft');
    expect(inside.pages.map((p) => p.route)).toEqual([
      '/',
      '/menu',
      '/visit',
      '/journal',
      '/order',
    ]);
    expect(inside.pages[0]!.sections[0]).toBe('Hero');
    for (const t of SITE_TEMPLATES) {
      for (const page of templateInside(t.id)!.pages) {
        expect(page.sections, `${t.id} ${page.route}`).not.toContain('Section');
      }
    }
    expect(templateInside('nope')).toBeNull();
  });
});
