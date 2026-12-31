import { describe, expect, it } from 'vitest';
import { heldFileCodes, standingSiteLink } from './file-links';

const embed = (code: string, more: object = {}) => ({
  props: { embed: { kind: 'file', itemId: 'plan-1', code, ...more } },
});

describe('the codes a site holds for a file', () => {
  it('finds them at any depth, by the file and the tab choice', () => {
    const site = {
      sections: [
        { root: { children: [embed('ALL'), embed('ALL'), embed('TAB', { tab: { id: 't1' } })] } },
        { root: embed('OTHER', { itemId: 'plan-2' }) },
        { root: embed('') },
        { root: { props: { embed: { kind: 'web', url: 'https://example.com' } } } },
      ],
    };
    expect(heldFileCodes(site, 'plan-1', null)).toEqual(['ALL']);
    expect(heldFileCodes(site, 'plan-1', 't1')).toEqual(['TAB']);
    expect(heldFileCodes(undefined, 'plan-1', null)).toEqual([]);
  });
});

describe('the link that still stands', () => {
  const link = { code: 'C', level: 'view', tabId: null, siteId: 's1' };
  it('is this site’s view link with the same tab choice', () => {
    expect(standingSiteLink([link], ['C'], 's1', null)).toBe('C');
  });

  it.each([
    ['stopped', []],
    ['another site’s', [{ ...link, siteId: 's2' }]],
    ['no site link', [{ ...link, siteId: undefined }]],
    ['an editing link', [{ ...link, level: 'edit' }]],
    ['a public link', [{ ...link, public: true }]],
    ['opened to another tab choice', [{ ...link, tabId: 't1' }]],
    ['not held by the site', [{ ...link, code: 'D' }]],
  ])('is none when it is %s', (_, links) => {
    expect(standingSiteLink(links, ['C'], 's1', null)).toBeNull();
  });
});
