import { describe, expect, it } from 'vitest';
import { changeList, countChanges, fingerprints, stableJson } from './fingerprint';
import { bakerySite } from './testing/fixture-site';

describe('changes to publish', () => {
  it('reads object keys in a stable order', () => {
    expect(stableJson({ b: 1, a: [2, { d: 3, c: undefined }] })).toBe('{"a":[2,{"d":3}],"b":1}');
  });

  it('counts each changed page, the header, footer, theme and settings once', () => {
    const live = fingerprints(bakerySite());
    expect(countChanges(live, fingerprints(bakerySite()))).toBe(0);
    const site = bakerySite();
    site.sections.find((s) => s.id === 'menu1')!.root.children![1]!.props.text = 'Rye only today.';
    site.sections.find((s) => s.id === 'menu1')!.root.children![0]!.props.text = 'Our menu';
    site.theme.palette.accent = '#0e7490';
    site.pages.push({ id: 'new', route: '/about', title: 'About' });
    expect(countChanges(live, fingerprints(site))).toBe(4);
  });
});

describe('the changes, named', () => {
  it('are as many as are counted, each with what changed', () => {
    const live = fingerprints(bakerySite());
    expect(changeList(live, live, bakerySite().pages)).toEqual([]);
    const site = bakerySite();
    site.sections.find((s) => s.id === 'menu1')!.root.children![0]!.props.text = 'Our menu';
    site.theme.palette.accent = '#0e7490';
    site.pages.push({ id: 'new', route: '/about', title: ' ' });
    site.settings.name = 'New name';
    const gone = site.pages.splice(1, 1)[0]!;
    site.sections = site.sections.filter((s) => s.pageId !== gone.id || s.id === 'menu1');
    const now = fingerprints(site);
    const list = changeList(live, now, site.pages);
    expect(list).toHaveLength(countChanges(live, now));
    expect(list).toContainEqual({ kind: 'page', pageId: 'new', title: '/about', change: 'added' });
    expect(list).toContainEqual({
      kind: 'page',
      pageId: gone.id,
      title: gone.title,
      change: 'removed',
    });
    // A build from before names were kept says only that a page went.
    const { pageNames: _, ...older } = live;
    expect(changeList(older, now, site.pages)).toContainEqual({
      kind: 'page',
      pageId: gone.id,
      title: null,
      change: 'removed',
    });
    expect(list).toContainEqual({ kind: 'theme', parts: ['colours'] });
    expect(list).toContainEqual({ kind: 'settings' });
  });

  it('says only that the Theme changed for a build made before its parts were kept', () => {
    const { themeParts: _, ...live } = fingerprints(bakerySite());
    const site = bakerySite();
    site.theme.palette.accent = '#0e7490';
    expect(changeList(live, fingerprints(site), site.pages)).toEqual([
      { kind: 'theme', parts: [] },
    ]);
  });
});
