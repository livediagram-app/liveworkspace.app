// A site held outside React for the site-picture tests, changed as the editor's commit changes it. Test only.
import { useSyncExternalStore } from 'react';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import type { Site } from '@livesites/design/site';

export const HERO = '/api/images/img-hero?d=site-1';
export const LOGO = '/api/images/img-logo?d=site-1';

/** A bakery with a hero picture and a header logo, and no site pictures yet. */
export function picturedSite(): Site {
  const site = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);
  const { favicon: _f, socialImage: _s, ...settings } = site.settings;
  const image = (id: string, src: string, alt?: string) => ({
    id,
    type: 'image' as const,
    props: { src, ...(alt ? { alt } : {}) },
  });
  return {
    ...site,
    settings: { ...settings, name: 'Harbour & Hearth' },
    sections: [
      {
        id: 'hdr1',
        pageId: '@header',
        kind: 'header',
        root: { id: 'hr', type: 'section', props: {}, children: [image('logo', LOGO)] },
      },
      {
        id: 'hero1',
        pageId: site.pages[0]!.id,
        kind: 'hero',
        root: { id: 'rr', type: 'section', props: {}, children: [image('hero', HERO, 'Loaves')] },
      },
    ],
  };
}

export function siteStore() {
  let site = picturedSite();
  const heard = new Set<() => void>();
  const set = (next: Site) => {
    site = next;
    for (const h of heard) h();
  };
  return {
    get: () => site,
    set,
    commit: (fn: (s: Site) => Site) => set(fn(site)),
    use: () =>
      useSyncExternalStore(
        (h) => {
          heard.add(h);
          return () => heard.delete(h);
        },
        () => site,
      ),
  };
}
