import { describe, expect, it } from 'vitest';
import { templateCreateHref } from '@livesites/templates';
import { SITE_TEMPLATES, siteTemplateCreateHref } from '@livesites/templates/site';
import {
  choosePlacementAgainUrl,
  newSiteKind,
  newSiteQuery,
  newSiteSiteTemplate,
  newSiteStartsBlank,
  placementParamsFromSearch,
  SEARCH_PRESET_MAX,
} from './new-site-params';

describe('newSiteKind (docs/specs/007-editor/new-site-route.md)', () => {
  it('reads ?blank as the blank template, whatever its value', () => {
    expect(newSiteKind('?blank=1')).toBe('blank');
    expect(newSiteKind('?blank')).toBe('blank');
    expect(newSiteKind('?folder=f1&blank=true')).toBe('blank');
  });

  it('reads ?template=<kind> for a catalogue kind', () => {
    expect(newSiteKind('?template=wireframe-website')).toBe('wireframe-website');
    expect(newSiteKind('?team=t1&template=wireframe-portfolio')).toBe('wireframe-portfolio');
  });

  it('opens a retired template’s replacement (a stale link)', () => {
    expect(newSiteKind('?template=browser-wireframe')).toBe('wireframe-website');
  });

  it('is no template for an unknown kind or none', () => {
    expect(newSiteKind('?template=not-a-template')).toBeNull();
    expect(newSiteKind('?template=')).toBeNull();
    expect(newSiteKind('?folder=f1')).toBeNull();
    expect(newSiteKind('')).toBeNull();
  });

  it('lets blank win when both are present', () => {
    expect(newSiteKind('?template=wireframe-website&blank=1')).toBe('blank');
  });

  it('reads back the link the templates package builds for the gallery', () => {
    expect(newSiteKind(templateCreateHref('wireframe-portfolio').slice('/new'.length))).toBe(
      'wireframe-portfolio',
    );
  });
});

describe('newSiteStartsBlank (docs/specs/007-editor/new-site-route.md "Start Blank")', () => {
  it('reads ?blank and ?start=blank, beside any other param', () => {
    expect(newSiteStartsBlank('?blank=1')).toBe(true);
    expect(newSiteStartsBlank('?start=blank')).toBe(true);
    expect(newSiteStartsBlank('?start=blank&via=Home.HeaderBlank')).toBe(true);
  });

  it('is off without either, or for any other start', () => {
    expect(newSiteStartsBlank('')).toBe(false);
    expect(newSiteStartsBlank('?start')).toBe(false);
    expect(newSiteStartsBlank('?start=templates')).toBe(false);
    expect(newSiteStartsBlank('?template=wireframe-portfolio')).toBe(false);
  });
});

describe('newSiteQuery', () => {
  it('reads the words, trimmed and capped, and ignores none', () => {
    expect(newSiteQuery('?q=slide%20deck')).toBe('slide deck');
    expect(newSiteQuery('?q=%20%20wireframe-portfolio%20')).toBe('wireframe-portfolio');
    expect(newSiteQuery(`?q=${'x'.repeat(80)}`)).toHaveLength(SEARCH_PRESET_MAX);
    expect(newSiteQuery('?q=%20')).toBeNull();
    expect(newSiteQuery('?folder=f1')).toBeNull();
  });
});

describe('choosePlacementAgainUrl (docs/specs/007-editor/new-site-route.md)', () => {
  it('drops the refused placement', () => {
    expect(choosePlacementAgainUrl('?team=t1&folder=f1')).toBe('/new');
  });

  it('keeps every other param', () => {
    expect(choosePlacementAgainUrl('?template=wireframe-portfolio&folder=f1&cta=hero')).toBe(
      '/new?template=wireframe-portfolio&cta=hero',
    );
  });

  it('is plain /new for a plain visit', () => {
    expect(choosePlacementAgainUrl('')).toBe('/new');
  });
});

describe('placementParamsFromSearch', () => {
  it('reads a folder, a team, or a team folder', () => {
    expect(placementParamsFromSearch('?folder=f1')).toEqual({ folderId: 'f1' });
    expect(placementParamsFromSearch('?team=t1')).toEqual({ teamId: 't1' });
    expect(placementParamsFromSearch('?team=t1&folder=f1')).toEqual({
      folderId: 'f1',
      teamId: 't1',
    });
  });

  it('is no placement without either, an empty param included', () => {
    expect(placementParamsFromSearch('')).toEqual({});
    expect(placementParamsFromSearch('?blank=1')).toEqual({});
    expect(placementParamsFromSearch('?folder=&team=')).toEqual({});
  });
});

describe('newSiteSiteTemplate (docs/specs/007-editor/new-site-route.md)', () => {
  it('reads the site template a ?template=<id> names, from the link the marketing site builds', () => {
    for (const t of SITE_TEMPLATES) {
      expect(newSiteSiteTemplate(siteTemplateCreateHref(t.id).slice('/new'.length))?.id).toBe(t.id);
      // It is no template kind, so the kind reader leaves it to this one.
      expect(newSiteKind(`?template=${t.id}`)).toBeNull();
    }
    expect(newSiteSiteTemplate('?via=Template.Use&template=bakery')?.name).toBe('Harbour & Hearth');
  });

  it('maps the fork\'s template kinds to their closest site (section-library.md "The fork\'s template kinds")', () => {
    expect(newSiteSiteTemplate('?template=wireframe-website')?.id).toBe('saas');
    expect(newSiteSiteTemplate('?template=wireframe-portfolio')?.id).toBe('architect');
    expect(newSiteSiteTemplate('?template=wireframe-blog')?.id).toBe('journal');
    expect(newSiteSiteTemplate('?template=wireframe-online-store')?.id).toBe('bakery');
    expect(newSiteSiteTemplate('?template=wireframe-event-site')?.id).toBe('event');
    // A retired kind follows its replacement.
    expect(newSiteSiteTemplate('?template=browser-wireframe')?.id).toBe('saas');
  });

  it('starts a blank kind on the Blank Site, its start closed', () => {
    for (const kind of ['blank', 'blank-wireframe-browser', 'blank-wireframe-phone']) {
      expect(newSiteSiteTemplate(`?template=${kind}`), kind).toBeNull();
      expect(newSiteStartsBlank(`?template=${kind}`), kind).toBe(true);
    }
  });

  it('is none for an unknown id or no template', () => {
    expect(newSiteSiteTemplate('?template=nope')).toBeNull();
    expect(newSiteSiteTemplate('')).toBeNull();
  });

  it('gives way to a blank asked for', () => {
    expect(newSiteSiteTemplate('?template=bakery&blank=1')).toBeNull();
    expect(newSiteSiteTemplate('?template=bakery&start=blank')).toBeNull();
  });
});
