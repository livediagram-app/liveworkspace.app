// Concept Graphic sections (docs/specs/030-site/section-library.md "Concept graphics"): a variant per graphic, a new
// section starting from its graphic's rows, and Swap Layout changing the graphic while keeping the rows and words.
import { describe, expect, it } from 'vitest';
import { CONCEPT_GRAPHICS } from '@livesites/design/site';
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
    const swapped = swapLayout(start, 'concept.cycle')!;
    expect(swapped.variant).toBe('concept.cycle');
    expect(swapped.concept).toEqual(start.concept);
    expect(extractContent(swapped.root).heading).toBe('Our values');
  });
});
