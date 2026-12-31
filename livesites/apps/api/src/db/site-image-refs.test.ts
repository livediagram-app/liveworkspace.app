import { describe, expect, it } from 'vitest';
import { siteImageIdsFromText, tabImageRefIds, tabImageRefIdsFromData } from './site-image-refs';

const site = {
  sections: [
    {
      root: {
        type: 'section',
        children: [
          { type: 'image', props: { src: '/api/images/img_a?d=site1' } },
          { type: 'image', props: { src: 'https://example.com/b.jpg', art: 'peaks' } },
          { type: 'image', props: { src: 'data:image/png;base64,AAAA' } },
          {
            type: 'image',
            props: { src: '/api/images/img_c?d=site1' },
            overrides: { phone: { src: '/api/images/img_d?d=site1' } },
          },
        ],
      },
    },
  ],
  settings: { socialImage: 'https://www.livesites.app/api/images/img_e?d=site1' },
};

describe("a site's pictures in the reference index", () => {
  it("counts the editor's own picture addresses, never a web address or a data picture", () => {
    expect(siteImageIdsFromText(JSON.stringify(site))).toEqual([
      'img_a',
      'img_c',
      'img_d',
      'img_e',
    ]);
  });

  it('counts a favicon and a page’s social picture nothing on the site draws', () => {
    const only = {
      sections: [],
      pages: [{ id: 'p', seo: { image: '/api/images/img_p?d=site1' } }],
      settings: { favicon: '/api/images/img_f?d=site1' },
    };
    expect(tabImageRefIds({ site: only }).sort()).toEqual(['img_f', 'img_p']);
  });

  it("adds them to the elements' own", () => {
    const elements = [{ type: 'image', imageId: 'img_z' }];
    expect(tabImageRefIds({ elements, site })).toEqual([
      'img_z',
      'img_a',
      'img_c',
      'img_d',
      'img_e',
    ]);
    expect(tabImageRefIds({ elements })).toEqual(['img_z']);
  });

  it('reads a stored body, and one that will not parse', () => {
    const data = JSON.stringify({ elements: [], site });
    expect(tabImageRefIdsFromData(data)).toEqual(['img_a', 'img_c', 'img_d', 'img_e']);
    expect(tabImageRefIdsFromData(`${data.slice(0, -1)}`)).toEqual([
      'img_a',
      'img_c',
      'img_d',
      'img_e',
    ]);
    expect(tabImageRefIdsFromData('{"elements":[]}')).toEqual([]);
  });
});
