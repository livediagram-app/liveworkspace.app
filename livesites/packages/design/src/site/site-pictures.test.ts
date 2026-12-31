// The site's favicon and social pictures (docs/specs/040-publishing/publishing.md "Site Pictures"): what each needs,
// the edits that set them, and the site's own pictures offered for them.
import { describe, expect, it } from 'vitest';
import {
  PICTURE_NEEDS,
  drawnPictures,
  pagesWithOwnPicture,
  pictureFits,
  pictureTooSmall,
  setFavicon,
  setPageSocialPicture,
  setSocialPicture,
} from './site-pictures';
import type { Site, SiteNode } from './types';

const image = (id: string, src: string, alt?: string): SiteNode => ({
  id,
  type: 'image',
  props: { src, ...(alt ? { alt } : {}) },
});
const root = (children: SiteNode[], bgSrc?: string): SiteNode => ({
  id: `r${children[0]?.id ?? ''}`,
  type: 'section',
  props: bgSrc ? { bgSrc } : {},
  children,
});

const site = {
  v: 1,
  settings: { name: 'Harbour & Hearth' },
  pages: [
    { id: 'home', route: '/', title: 'Home' },
    { id: 'menu', route: '/menu', title: 'Menu', seo: { description: 'Today’s bake.' } },
  ],
  sections: [
    {
      id: 's1',
      pageId: 'home',
      kind: 'hero',
      root: root([image('a', '/api/images/hero?d=s', ' Warm loaves '), image('b', '')], '/bg'),
    },
    { id: 's2', pageId: 'home', kind: 'text', root: root([image('c', '/api/images/hero?d=s')]) },
    {
      id: 'h',
      pageId: '@header',
      kind: 'header',
      root: root([
        { id: 'l', type: 'link', props: { src: '/api/images/logo?d=s', text: 'Harbour' } },
        image('d', 'data:image/png;base64,AAAA'),
      ]),
    },
  ],
} as unknown as Site;

describe('what a picture needs', () => {
  it('refuses one under the size on either side, and takes one at it', () => {
    expect(pictureTooSmall('favicon', { width: 48, height: 48 })).toBe(true);
    expect(pictureTooSmall('favicon', { width: 900, height: 179 })).toBe(true);
    expect(pictureTooSmall('favicon', { width: 180, height: 180 })).toBe(false);
    expect(pictureTooSmall('social', { width: 1200, height: 314 })).toBe(true);
    expect(pictureTooSmall('social', { width: 600, height: 315 })).toBe(false);
  });

  it('takes the shape within 2%, and nothing further off', () => {
    expect(pictureFits('favicon', { width: 512, height: 512 })).toBe(true);
    expect(pictureFits('favicon', { width: 512, height: 505 })).toBe(true);
    expect(pictureFits('favicon', { width: 512, height: 480 })).toBe(false);
    expect(pictureFits('social', { width: 1200, height: 627 })).toBe(true);
    expect(pictureFits('social', { width: 1600, height: 900 })).toBe(false);
    expect(pictureFits('social', { width: 0, height: 0 })).toBe(false);
  });

  it('asks for the size in the shape it crops to', () => {
    for (const need of Object.values(PICTURE_NEEDS))
      expect(need.min.width / need.min.height).toBeCloseTo(need.aspect, 2);
  });
});

describe('setting them', () => {
  it('sets, changes and clears the favicon and the social picture, and is no change when it is the same', () => {
    const set = setFavicon(site, '/api/images/x?d=s');
    expect(set.settings).toEqual({ name: 'Harbour & Hearth', favicon: '/api/images/x?d=s' });
    expect(setFavicon(set, '/api/images/x?d=s')).toBe(set);
    expect('favicon' in setFavicon(set, null).settings).toBe(false);
    expect(setFavicon(site, null)).toBe(site);
    const social = setSocialPicture(set, '/api/images/y?d=s');
    expect(social.settings.socialImage).toBe('/api/images/y?d=s');
    expect(setSocialPicture(social, null).settings).toEqual(set.settings);
  });

  it("sets a page's own beside its description, and puts it back to the site's", () => {
    const own = setPageSocialPicture(site, 'menu', '/api/images/y?d=s');
    expect(own.pages[1]!.seo).toEqual({ description: 'Today’s bake.', image: '/api/images/y?d=s' });
    expect(pagesWithOwnPicture(own).map((p) => p.id)).toEqual(['menu']);
    expect(setPageSocialPicture(own, 'menu', null).pages[1]!.seo).toEqual({
      description: 'Today’s bake.',
    });
    const home = setPageSocialPicture(site, 'home', '/api/images/y?d=s');
    expect('seo' in setPageSocialPicture(home, 'home', null).pages[0]!).toBe(false);
    expect(setPageSocialPicture(site, 'gone', '/x')).toBe(site);
  });
});

describe('the pictures the site draws', () => {
  it('lists each once with its words, the logo marked, leaving out an Offline one', () => {
    expect(drawnPictures(site)).toEqual([
      { src: '/bg', name: null, logo: false },
      { src: '/api/images/hero?d=s', name: 'Warm loaves', logo: false },
      { src: '/api/images/logo?d=s', name: null, logo: true },
    ]);
  });
});
