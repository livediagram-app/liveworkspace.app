// The Section Library's promises (docs/specs/030-site/section-library.md "Quality bar").
import { describe, expect, it } from 'vitest';
import { renderSectionHtml, walkNodes, type SiteNode } from '@livesites/design/site';
import { blankSite } from './site-template';
import {
  LIBRARY_KINDS,
  SECTION_VARIANTS,
  buildSection,
  extractContent,
  sampleContent,
  swapLayout,
  variantsOf,
  keptWords,
  KEPT_GROUP,
} from './index';
import type { SectionContent } from './section-content';
import { listsMedia, mediaItems } from './section-media';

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
  it('has at least six variants for every kind, 90 in all, with unique ids', () => {
    // Thomas, 2026-12-20: at least six impressive layouts a kind, no less.
    for (const k of LIBRARY_KINDS)
      expect(variantsOf(k.kind).length, k.kind).toBeGreaterThanOrEqual(6);
    expect(SECTION_VARIANTS.length).toBeGreaterThanOrEqual(90);
    expect(new Set(SECTION_VARIANTS.map((v) => v.id)).size).toBe(SECTION_VARIANTS.length);
    for (const v of SECTION_VARIANTS) expect(v.id.startsWith(`${v.kind}.`)).toBe(true);
  });

  it('gives every kind a one-word short name and a blurb, and every variant a one-sentence blurb', () => {
    for (const k of LIBRARY_KINDS) {
      expect(k.short, k.kind).toMatch(/^[A-Z][A-Za-z]+$/);
      expect(k.blurb.length, k.kind).toBeLessThanOrEqual(72);
      expect(k.blurb, k.kind).toMatch(/\.$/);
    }
    expect(LIBRARY_KINDS.find((k) => k.kind === 'testimonials')?.short).toBe('Quotes');
    expect(LIBRARY_KINDS.find((k) => k.kind === 'cta')?.short).toBe('Action');
    for (const v of SECTION_VARIANTS) {
      expect(v.blurb.length, v.id).toBeGreaterThan(0);
      expect(v.blurb.length, v.id).toBeLessThanOrEqual(60);
      expect(v.blurb, v.id).toMatch(/^[A-Z].*\.$/);
      expect(v.blurb, v.id).not.toContain('\u2014');
    }
  });

  it('keeps the page gutter on every header and footer (a full-width band runs its content to the frame edge)', () => {
    for (const v of SECTION_VARIANTS.filter((x) => x.kind === 'header' || x.kind === 'footer'))
      expect(buildSection(v.id).root.props.width, v.id).not.toBe('full');
  });

  it("hides the Classic and Bar headers' button at Phone, where the brand needs the row", () => {
    const find = (n: SiteNode, type: string): SiteNode | undefined =>
      n.type === type ? n : n.children?.map((c) => find(c, type)).find(Boolean);
    for (const id of ['header.classic', 'header.bar']) {
      const root = buildSection(id, { brand: 'Brand', buttons: [{ text: 'Go' }] }).root;
      expect(find(root, 'button')?.overrides?.phone?.hidden, id).toBe(true);
      expect(find(root, 'button')?.props.hidden, id).toBeUndefined();
      expect(find(root, 'nav'), id).toBeDefined();
    }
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
    // A Media layout that lists films draws the items that are films (section-media.ts).
    const items = listsMedia(id) ? mediaItems(sample) : sample.items;
    if (items?.length && got.items?.length)
      expect(got.items[0]!.title ?? got.items[0]!.text).toBe(items[0]!.title ?? items[0]!.text);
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

// Content compared without the sample's fill: what a person had, by role.
const roles = (c: SectionContent) => ({
  eyebrow: c.eyebrow,
  heading: c.heading,
  body: c.body,
  note: c.note,
  image: c.image?.src ?? c.image?.alt,
  buttons: c.buttons?.map((b) => b.text),
  items: c.items?.map((i) =>
    [i.title, i.text, i.meta, i.image?.alt, ...(i.points ?? [])].join('|'),
  ),
  fields: c.fields?.map((f) => f.title),
});

describe('Swap Layout keeps everything', () => {
  const quotes: SectionContent = {
    eyebrow: 'Kind Words',
    heading: 'What clients say',
    items: [
      {
        text: 'Calm to be in.',
        title: 'Ada',
        meta: 'Client',
        image: { alt: 'Ada', art: 'portrait' },
      },
      {
        text: 'Built to last.',
        title: 'Bo',
        meta: 'Client',
        image: { alt: 'Bo', art: 'portrait' },
      },
      {
        text: 'Light everywhere.',
        title: 'Cy',
        meta: 'Client',
        image: { alt: 'Cy', art: 'portrait' },
      },
    ],
  };

  it('keeps the quotes a Big Quote has no room for, hidden, and brings them back', () => {
    const cards = { ...buildSection('testimonials.cards', quotes), pageId: 'p' };
    const single = swapLayout(cards, 'testimonials.single')!;
    // One quote shows; the other two are in the section's hidden group, never drawn.
    const html = renderSectionHtml(blankSite(), single, { editor: true });
    expect(html).toContain('Calm to be in.');
    expect(html).not.toContain('Built to last.');
    expect(single.root.children!.at(-1)!.name).toBe(KEPT_GROUP);
    expect(keptWords('testimonials', single.root)).toBe('2 quotes');
    // Swapped back, every quote shows again, in order.
    const back = swapLayout(single, 'testimonials.cards')!;
    expect(roles(extractContent(back.root))).toEqual(roles(extractContent(cards.root)));
    expect(back.root.children!.some((c) => c.name === KEPT_GROUP)).toBe(false);
    expect(keptWords('testimonials', back.root)).toBeNull();
  });

  it('keeps a picture and a second button a Pull Quote cannot show', () => {
    const own: SectionContent = {
      heading: 'Our story',
      body: 'Forty years of stone.',
      image: { src: 'https://example.com/a.jpg', alt: 'The studio' },
      buttons: [{ text: 'About Us' }, { text: 'Contact' }],
    };
    const prose = { ...buildSection('text.prose', own), pageId: 'p' };
    const quote = swapLayout(prose, 'text.quote')!;
    const html = renderSectionHtml(blankSite(), quote, { editor: true });
    expect(html).not.toContain('example.com/a.jpg');
    expect(keptWords('text', quote.root)).toBe('2 details');
    const back = swapLayout(quote, 'text.prose')!;
    expect(roles(extractContent(back.root))).toEqual(roles(extractContent(prose.root)));
  });

  it.each(SECTION_VARIANTS.map((v) => [v.id]))(
    '%s loses nothing through a swap to each other layout of its kind and back',
    (id) => {
      const v = SECTION_VARIANTS.find((x) => x.id === id)!;
      const start = { ...buildSection(id), pageId: 'p' };
      const had = roles(extractContent(start.root));
      for (const other of variantsOf(v.kind)) {
        if (other.id === id) continue;
        const there = swapLayout(start, other.id)!;
        const back = swapLayout(there, id)!;
        // Everything it had comes back as it was (a layout may add its sample where the section had nothing).
        const got = roles(extractContent(back.root));
        for (const [role, value] of Object.entries(had))
          if (value !== undefined)
            expect(got[role as keyof typeof got], `${id} -> ${other.id} -> back: ${role}`).toEqual(
              value,
            );
      }
    },
  );
});

describe('A swap takes no words from the sample', () => {
  it('leaves an eyebrow, body and note the section never had empty in every other layout', () => {
    for (const kind of ['hero', 'features', 'testimonials', 'cta'] as const) {
      const [first, ...others] = variantsOf(kind);
      const section = {
        ...buildSection(first!.id, { heading: 'Tea by the harbour' }, { sample: false }),
        pageId: 'p',
      };
      const sample = sampleContent(kind);
      for (const v of others) {
        const swapped = extractContent(swapLayout(section, v.id)!.root);
        expect(swapped.heading).toBe('Tea by the harbour');
        for (const key of ['eyebrow', 'body', 'note'] as const)
          if (sample[key]) expect(swapped[key], `${v.id} ${key}`).toBeUndefined();
      }
    }
  });
});
