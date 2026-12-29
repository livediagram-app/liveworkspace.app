// Which pages a build writes (docs/specs/040-publishing/publishing.md "What a publish is").
import { describe, expect, it } from 'vitest';
import { publishablePages } from './site-of';
import { bakerySite } from './testing/fixture-site';

describe('publishablePages', () => {
  it("never writes a page whose route has no route's shape (javascript:, //host, /../x)", () => {
    const site = bakerySite();
    const first = site.pages[0]!;
    site.pages = [
      first,
      { ...first, id: 'p1', route: 'javascript:alert(1)' },
      { ...first, id: 'p2', route: '//evil.example' },
      { ...first, id: 'p3', route: '/../other-site/b/x' },
      { ...first, id: 'p4', route: '/fine' },
    ];
    expect(publishablePages(site).pages.map((p) => p.route)).toEqual([first.route, '/fine']);
  });
});
