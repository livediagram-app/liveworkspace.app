import { describe, expect, it } from 'vitest';
import { countChanges, fingerprints, stableJson } from './fingerprint';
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
