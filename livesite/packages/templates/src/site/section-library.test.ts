// The Section Library's promises (docs/specs/030-site/section-library.md "Quality bar").
import { describe, expect, it } from 'vitest';
import { renderSectionHtml, walkNodes, type SiteNode } from '@livesite/design/site';
import { blankSite } from './site-template';
import {
  LIBRARY_KINDS,
  SECTION_VARIANTS,
  buildSection,
  extractContent,
  sampleContent,
  swapLayout,
  variantsOf,
} from './index';

const colours = (root: SiteNode) => {
  const out: unknown[] = [];
  for (const n of walkNodes(root)) {
    for (const key of ['color', 'background', 'border'] as const)
      if (n.props[key]) out.push(n.props[key]);
    for (const o of Object.values(n.overrides ?? {}))
      for (const key of ['color', 'background', 'border'] as const) if (o?.[key]) out.push(o[key]);
  }
  return out;
};

describe('the section library', () => {
  it('has at least three variants for every kind, 45 in all, with unique ids', () => {
    for (const k of LIBRARY_KINDS)
      expect(variantsOf(k.kind).length, k.kind).toBeGreaterThanOrEqual(3);
    expect(SECTION_VARIANTS.length).toBeGreaterThanOrEqual(45);
    expect(new Set(SECTION_VARIANTS.map((v) => v.id)).size).toBe(SECTION_VARIANTS.length);
    for (const v of SECTION_VARIANTS) expect(v.id.startsWith(`${v.kind}.`)).toBe(true);
  });

  it.each(SECTION_VARIANTS.map((v) => [v.id]))(
    '%s builds from its sample with theme colours only',
    (id) => {
      const s = buildSection(id);
      expect(s.root.type).toBe('section');
      for (const c of colours(s.root)) expect(c).toHaveProperty('token');
      const html = renderSectionHtml(blankSite(), { ...s, pageId: 'p' }, { editor: true });
      expect(html.length).toBeGreaterThan(50);
      expect(html).not.toMatch(/lorem|\u2014/i);
    },
  );

  it.each(SECTION_VARIANTS.map((v) => [v.id]))('%s reads its words back', (id) => {
    const v = SECTION_VARIANTS.find((x) => x.id === id)!;
    const sample = sampleContent(v.kind);
    const got = extractContent(buildSection(id).root);
    if (sample.heading && got.heading) expect(got.heading).toBe(sample.heading);
    if (sample.items?.length && got.items?.length)
      expect(got.items[0]!.title ?? got.items[0]!.text).toBe(
        sample.items[0]!.title ?? sample.items[0]!.text,
      );
  });

  it('swaps a section to every other layout of its kind, keeping its words and id', () => {
    for (const k of LIBRARY_KINDS) {
      const first = variantsOf(k.kind)[0]!;
      const section = { ...buildSection(first.id, { heading: 'Our own heading' }), pageId: 'p' };
      for (const other of variantsOf(k.kind).slice(1)) {
        const swapped = swapLayout(section, other.id)!;
        expect(swapped.id).toBe(section.id);
        expect(swapped.variant).toBe(other.id);
        const before = extractContent(section.root).heading;
        if (before) {
          const after = extractContent(swapped.root).heading;
          if (after) expect(after).toBe('Our own heading');
        }
      }
    }
  });

  it('cycles to the next layout when none is named', () => {
    const section = { ...buildSection('hero.split'), pageId: 'p' };
    expect(swapLayout(section)!.variant).toBe(variantsOf('hero')[1]!.id);
  });
});
