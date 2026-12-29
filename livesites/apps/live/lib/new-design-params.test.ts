import { describe, expect, it } from 'vitest';
import { templateCreateHref } from '@livesites/templates';
import { SITE_TEMPLATES, siteTemplateCreateHref } from '@livesites/templates/site';
import {
  choosePlacementAgainUrl,
  newDesignKind,
  newDesignQuery,
  newDesignSiteTemplate,
  newDesignStartsBlank,
  placementParamsFromSearch,
  SEARCH_PRESET_MAX,
} from './new-design-params';

describe('newDesignKind (docs/specs/007-editor/new-design-route.md)', () => {
  it('reads ?blank as the blank template, whatever its value', () => {
    expect(newDesignKind('?blank=1')).toBe('blank');
    expect(newDesignKind('?blank')).toBe('blank');
    expect(newDesignKind('?folder=f1&blank=true')).toBe('blank');
  });

  it('reads ?template=<kind> for a catalogue kind', () => {
    expect(newDesignKind('?template=wireframe-website')).toBe('wireframe-website');
    expect(newDesignKind('?team=t1&template=wireframe-portfolio')).toBe('wireframe-portfolio');
  });

  it('opens a retired template’s replacement (a stale link)', () => {
    expect(newDesignKind('?template=browser-wireframe')).toBe('wireframe-website');
  });

  it('is no template for an unknown kind or none', () => {
    expect(newDesignKind('?template=not-a-template')).toBeNull();
    expect(newDesignKind('?template=')).toBeNull();
    expect(newDesignKind('?folder=f1')).toBeNull();
    expect(newDesignKind('')).toBeNull();
  });

  it('lets blank win when both are present', () => {
    expect(newDesignKind('?template=wireframe-website&blank=1')).toBe('blank');
  });

  it('reads back the link the templates package builds for the gallery', () => {
    expect(newDesignKind(templateCreateHref('wireframe-portfolio').slice('/new'.length))).toBe(
      'wireframe-portfolio',
    );
  });
});

describe('newDesignStartsBlank (docs/specs/007-editor/new-design-route.md "Start Blank")', () => {
  it('reads ?blank and ?start=blank, beside any other param', () => {
    expect(newDesignStartsBlank('?blank=1')).toBe(true);
    expect(newDesignStartsBlank('?start=blank')).toBe(true);
    expect(newDesignStartsBlank('?start=blank&via=Home.HeaderBlank')).toBe(true);
  });

  it('is off without either, or for any other start', () => {
    expect(newDesignStartsBlank('')).toBe(false);
    expect(newDesignStartsBlank('?start')).toBe(false);
    expect(newDesignStartsBlank('?start=templates')).toBe(false);
    expect(newDesignStartsBlank('?template=wireframe-portfolio')).toBe(false);
  });
});

describe('newDesignQuery', () => {
  it('reads the words, trimmed and capped, and ignores none', () => {
    expect(newDesignQuery('?q=slide%20deck')).toBe('slide deck');
    expect(newDesignQuery('?q=%20%20wireframe-portfolio%20')).toBe('wireframe-portfolio');
    expect(newDesignQuery(`?q=${'x'.repeat(80)}`)).toHaveLength(SEARCH_PRESET_MAX);
    expect(newDesignQuery('?q=%20')).toBeNull();
    expect(newDesignQuery('?folder=f1')).toBeNull();
  });
});

describe('choosePlacementAgainUrl (docs/specs/007-editor/new-design-route.md)', () => {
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

describe('newDesignSiteTemplate (docs/specs/007-editor/new-design-route.md)', () => {
  it('reads the site template a ?template=<id> names, from the link the marketing site builds', () => {
    for (const t of SITE_TEMPLATES) {
      expect(newDesignSiteTemplate(siteTemplateCreateHref(t.id).slice('/new'.length))?.id).toBe(
        t.id,
      );
      // It is no template kind, so the kind reader leaves it to this one.
      expect(newDesignKind(`?template=${t.id}`)).toBeNull();
    }
    expect(newDesignSiteTemplate('?via=Template.Use&template=bakery')?.name).toBe(
      'Harbour & Hearth',
    );
  });

  it('maps the fork\'s template kinds to their closest site (section-library.md "The fork\'s template kinds")', () => {
    expect(newDesignSiteTemplate('?template=wireframe-website')?.id).toBe('saas');
    expect(newDesignSiteTemplate('?template=wireframe-portfolio')?.id).toBe('architect');
    expect(newDesignSiteTemplate('?template=wireframe-blog')?.id).toBe('journal');
    expect(newDesignSiteTemplate('?template=wireframe-online-store')?.id).toBe('bakery');
    expect(newDesignSiteTemplate('?template=wireframe-event-site')?.id).toBe('event');
    // A retired kind follows its replacement.
    expect(newDesignSiteTemplate('?template=browser-wireframe')?.id).toBe('saas');
  });

  it('starts a blank kind on the Blank Site, its start closed', () => {
    for (const kind of ['blank', 'blank-wireframe-browser', 'blank-wireframe-phone']) {
      expect(newDesignSiteTemplate(`?template=${kind}`), kind).toBeNull();
      expect(newDesignStartsBlank(`?template=${kind}`), kind).toBe(true);
    }
  });

  it('is none for an unknown id or no template', () => {
    expect(newDesignSiteTemplate('?template=nope')).toBeNull();
    expect(newDesignSiteTemplate('')).toBeNull();
  });

  it('gives way to a blank asked for', () => {
    expect(newDesignSiteTemplate('?template=bakery&blank=1')).toBeNull();
    expect(newDesignSiteTemplate('?template=bakery&start=blank')).toBeNull();
  });
});
