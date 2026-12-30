// Concept Graphic sections (docs/specs/030-site/section-library.md "Concept graphics"): a variant per graphic, a new
// section starting from its graphic's rows, and Swap Layout changing the graphic while keeping the rows and words.
import { describe, expect, it } from 'vitest';
import {
  CONCEPT_GRAPHICS,
  defaultSiteTheme,
  placeComponent,
  saveAsComponent,
} from '@livesites/design/site';
import { swapSectionLayout } from './library-edits';
import { buildSection, kindLabel, swapLayout, variantsOf } from './section-library';
import { extractContent } from './section-content';

describe('Concept Graphic sections', () => {
  it('has one variant per graphic, in the Concepts gallery order', () => {
    expect(variantsOf('concept').map((v) => v.id)).toEqual(CONCEPT_GRAPHICS.map((g) => g.id));
    expect(kindLabel('concept')).toBe('Concept Graphic');
  });

  it('starts from its graphic’s own rows, a copy each time', () => {
    const a = buildSection('concept.funnel');
    const b = buildSection('concept.funnel');
    expect(a.concept!.rows[0]).toEqual({ label: 'Visitors', note: '12,400' });
    a.concept!.rows[0]!.label = 'Changed';
    expect(b.concept!.rows[0]!.label).toBe('Visitors');
    expect(extractContent(a.root).heading).toBe('From first sketch to the last door');
  });

  it('keeps its rows and words through Swap Layout', () => {
    const start = {
      ...buildSection('concept.pyramid', { heading: 'Our values' }),
      pageId: 'p',
      concept: { rows: [{ label: 'One' }, { label: 'Two' }] },
    };
    const swapped = swapLayout(start, 'concept.funnel')!;
    expect(swapped.variant).toBe('concept.funnel');
    expect(swapped.concept).toEqual(start.concept);
    expect(extractContent(swapped.root).heading).toBe('Our values');
  });

  it('gives a Cycle or Hub it swaps to a centre: its own, a short heading, else the graphic’s', () => {
    const rows = [{ label: 'One' }, { label: 'Two' }, { label: 'Three' }];
    const at = (heading: string, label?: string) => ({
      ...buildSection('concept.pyramid', { heading }),
      pageId: 'p',
      concept: { rows, ...(label ? { label } : {}) },
    });
    expect(swapLayout(at('Our values'), 'concept.cycle')!.concept).toEqual({
      rows,
      label: 'Our values',
    });
    expect(swapLayout(at('Our values', 'Us'), 'concept.hub')!.concept!.label).toBe('Us');
    expect(
      swapLayout(at('Everything we do, for everyone we work with'), 'concept.hub')!.concept!.label,
    ).toBe('You');
  });

  it('is built with the rows it is given', () => {
    const concept = { rows: [{ label: 'Plan' }, { label: 'Do' }], label: 'Loop' };
    const built = buildSection('concept.cycle', { heading: 'How', concept });
    expect(built.concept).toEqual(concept);
    expect(built.concept).not.toBe(concept);
  });

  it('swaps a component’s graphic and rows on every page that shows it', () => {
    const section = { ...buildSection('concept.pyramid', { heading: 'Our values' }), pageId: 'p' };
    const saved = saveAsComponent(
      {
        v: 1,
        settings: { name: 'S' },
        theme: defaultSiteTheme(),
        pages: [{ id: 'p', route: '/', title: 'Home' }],
        sections: [section],
      },
      section.id,
      'Values',
    ).site;
    const placed = placeComponent(saved, saved.components![0]!.id, 'p', undefined, 'other');
    const next = swapSectionLayout(placed, section.id, 'concept.hub');
    expect(next.sections.map((s) => s.variant)).toEqual(['concept.hub', 'concept.hub']);
    const c = next.components![0]!;
    expect(c.variant).toBe('concept.hub');
    expect(c.concept!.label).toBe('Our values');
    expect(c.concept!.rows).toEqual(section.concept!.rows);
  });
});
