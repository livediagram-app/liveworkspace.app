import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { BreadcrumbBar, BreadcrumbTrail } from './Breadcrumb';

// docs/specs/004-interface-design/touch-targets.md (in each product): a link that `truncate` clips keeps its
// 44px tap area by padding, never by a ::before pad.
describe('BreadcrumbTrail touch targets', () => {
  it('pads breadcrumb links by padding, which `truncate` cannot clip', () => {
    const html = renderToStaticMarkup(
      <BreadcrumbTrail
        rootLabel="Home"
        items={[{ label: 'Features', href: '/features' }, { label: 'Plan' }]}
      />,
    );
    const links = [...html.matchAll(/<a [^>]*class="([^"]*)"[^>]*>/g)].map((m) => m[1]!);
    expect(links).toHaveLength(2);
    for (const c of links) {
      expect(c).toMatch(/\bpointer-coarse:py-3\b/);
      expect(c).toMatch(/\bpointer-coarse:-my-3\b/);
    }
  });
});

// The bar the help centre and the liveworkspace Blog share (Work Tracker 2044).
describe('BreadcrumbBar', () => {
  const items = [{ label: 'Tabs', href: '/tabs/' }, { label: 'Using Tabs' }];
  const jsonLd = (html: string) =>
    [...html.matchAll(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)].map(
      (m) => JSON.parse(m[1]!) as { itemListElement: { name: string; item?: string }[] },
    );

  it("sits under the help header's 72px on its md:px-8 column by default", () => {
    const html = renderToStaticMarkup(<BreadcrumbBar items={items} rootLabel="Help" />);
    expect(html).toMatch(/^<div class="sticky top-18 z-40 /);
    expect(html).toContain('md:px-8');
    expect(html).not.toContain('data-agent-skip');
  });

  it("sits under the site header's 64px on its sm:px-6 column, left out for agents", () => {
    const html = renderToStaticMarkup(
      <BreadcrumbBar items={items} rootLabel="Home" layout="site" skipForAgents />,
    );
    expect(html).toMatch(/^<div data-agent-skip="" class="sticky top-16 z-40 /);
    expect(html).toContain('sm:px-6');
  });

  it('links each level and leaves the page open as text', () => {
    const html = renderToStaticMarkup(<BreadcrumbBar items={items} rootLabel="Help" />);
    expect([...html.matchAll(/<a href="([^"]*)"/g)].map((m) => m[1])).toEqual(['/', '/tabs/']);
    expect(html).toContain(
      '<span class="truncate text-slate-700 dark:text-slate-200">Using Tabs</span>',
    );
  });

  it('emits the BreadcrumbList from the trail, rooted at the root, only given an origin', () => {
    expect(jsonLd(renderToStaticMarkup(<BreadcrumbBar items={items} rootLabel="Help" />))).toEqual(
      [],
    );
    const [list] = jsonLd(
      renderToStaticMarkup(
        <BreadcrumbBar items={items} rootLabel="Help" jsonLdOrigin="https://h.example" />,
      ),
    );
    expect(list?.itemListElement.map((i) => [i.name, i.item])).toEqual([
      ['Help', 'https://h.example/'],
      ['Tabs', 'https://h.example/tabs/'],
      ['Using Tabs', undefined],
    ]);
  });

  it('draws what it is given at its far end, outside the trail', () => {
    const html = renderToStaticMarkup(
      <BreadcrumbBar items={items} rootLabel="Help" end={<input aria-label="Search" />} />,
    );
    expect(html.indexOf('<input')).toBeGreaterThan(html.indexOf('</nav>'));
  });

  it('emits no BreadcrumbList for the root alone', () => {
    const html = renderToStaticMarkup(
      <BreadcrumbBar items={[]} rootLabel="Help" jsonLdOrigin="https://h.example" />,
    );
    expect(jsonLd(html)).toEqual([]);
  });
});
