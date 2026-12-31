// Sample words and pictures told from a person's (docs/specs/024-agents/site-for-agents.md "Sample text"), each against
// the source they come from.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  LIBRARY_KINDS,
  SECTION_VARIANTS,
  buildSection,
  deadButtons,
  placeholderItem,
  sampleParts,
  samplePartsText,
  sampleContent,
  type SectionContent,
} from './index';

const partsOf = (variant: string, content: SectionContent, opts = { sample: false }) => {
  const s = buildSection(variant, content, opts);
  return sampleParts(s, s.root);
};
const text = (variant: string, content: SectionContent) =>
  samplePartsText(partsOf(variant, content));

describe('sampleParts', () => {
  it('finds every kind’s sample in each of its layouts', () => {
    for (const v of SECTION_VARIANTS) {
      if (!LIBRARY_KINDS.some((k) => k.kind === v.kind)) continue;
      const s = buildSection(v.id);
      expect(sampleParts(s, s.root).length, v.id).toBeGreaterThan(0);
    }
  });

  it('finds the words a new item starts with', () => {
    expect(text('features.grid', { items: [placeholderItem('features')] })).toBe(
      'item 1 (title, text) "New Feature"',
    );
  });

  it('names nothing in a section of a person’s own words and pictures', () => {
    const image = { src: '/mine', alt: 'Ours' };
    const items = [{ title: 'Quay', text: 'By the water.', meta: '2026', image }];
    for (const v of SECTION_VARIANTS.filter((x) => x.kind !== 'concept'))
      expect(
        partsOf(v.id, {
          heading: 'Ours',
          body: 'All of it.',
          note: 'Open daily',
          brand: 'Quay',
          image,
          items,
          buttons: [{ text: 'Go', link: { kind: 'url', url: '/' } }],
          fields: [{ title: 'Name' }],
        }).filter((p) => p.words),
        v.id,
      ).toEqual([]);
  });

  it('takes a plain label for a sample only beside other sample words', () => {
    expect(text('contact.split', { items: [{ title: 'Email', text: 'us@ours.example' }] })).toBe(
      '',
    );
    const [, email] = sampleContent('contact').items!;
    expect(text('contact.split', { items: [email!] })).toContain('"hello@fieldwork.studio"');
    expect(text('contact.form', { fields: [{ title: 'Email', text: 'you@example.com' }] })).toBe(
      '',
    );
  });

  it('leaves a sample’s words alone once they link somewhere', () => {
    const link = { kind: 'url' as const, url: '/team' };
    expect(text('text.prose', { buttons: [{ text: 'Meet the Team' }] })).toContain('button');
    expect(text('text.prose', { buttons: [{ text: 'Meet the Team', link }] })).toBe('');
    const points = ['Newsletter'];
    expect(text('footer.columns', { items: [{ title: 'More', points }] })).toContain('points');
    expect(text('footer.columns', { items: [{ title: 'More', points, pointLinks: [link] }] })).toBe(
      '',
    );
  });

  it('names a picture’s sample description over a person’s own picture', () => {
    const { alt } = sampleContent('hero').image!;
    expect(text('hero.split', { image: { src: '/mine', alt: alt! } })).toContain('picture "Arched');
  });

  it('skips what Swap Layout keeps hidden', () => {
    const s = buildSection('hero.split');
    const root = {
      ...s.root,
      children: s.root.children!.map((n) => ({ ...n, props: { ...n.props, hidden: true } })),
    };
    expect(sampleParts(s, root)).toEqual([]);
    expect(deadButtons(s, root)).toEqual([]);
  });

  it('builds no layout again for a section it has met before', () => {
    const sections = SECTION_VARIANTS.map((v) => buildSection(v.id));
    for (const s of sections) sampleParts(s, s.root);
    const ms = cpuMsOf(() => {
      for (let i = 0; i < 10; i++) for (const s of sections) sampleParts(s, s.root);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(400));
  });
});

describe('deadButtons', () => {
  it('leaves out a form’s own button and one that opens the film beside it', () => {
    const dead = (id: string) => {
      const s = buildSection(id);
      return deadButtons(s, s.root).length;
    };
    expect(dead('hero.split')).toBe(2);
    expect(dead('contact.split')).toBe(0);
    expect(dead('contact.details')).toBe(1);
    expect(dead('embed.shelf')).toBe(0);
  });
});
