import { describe, expect, it } from 'vitest';
import { drawnCount } from './drawn-count';
import { sectionThreadId } from './site/section-threads';

const host = {
  id: sectionThreadId('s1'),
  type: 'annotation',
  siteAnchor: { pageId: 'home', sectionId: 's1' },
};

describe('drawnCount', () => {
  it('counts a site’s sections, never its comment hosts', () => {
    expect(drawnCount({ elements: [host], site: { sections: [{}, {}, {}] } })).toBe(3);
    expect(drawnCount({ elements: [host] })).toBe(0);
    expect(drawnCount({ elements: [{ id: 'a', type: 'shape' }], form: {} })).toBe(2);
  });
});
