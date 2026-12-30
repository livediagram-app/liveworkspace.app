import { describe, expect, it } from 'vitest';
import { createShape, isConceptShape, type ShapeElement } from './index';
import { svgConcept } from '@liveworkspace/element-model/svg-render-concept';

// docs/specs/009-elements/concept-graphics.md "Timeline"
describe('the Timeline element', () => {
  it('is a concept graphic, made with four milestones and their whens', () => {
    const t = createShape('timeline-rail', 0, 0);
    expect(isConceptShape(t.shape)).toBe(true);
    expect(t.conceptRows).toEqual([
      { label: 'Kick-off', note: 'Jan' },
      { label: 'First prototype', note: 'Mar' },
      { label: 'Beta with customers', note: 'Jun' },
      { label: 'Launch', note: 'Sep' },
    ]);
    expect('railCount' in t).toBe(false);
  });

  it('exports its spine, a dot per milestone and every name and when', () => {
    const t = createShape('timeline-rail', 0, 0) as ShapeElement & { type: 'shape' };
    const svg = svgConcept(t, {
      stroke: '#2563eb',
      fill: '#ffffff',
      labelColor: '#0f172a',
      label: '',
    });
    expect(svg.match(/<circle /g)?.length).toBeGreaterThanOrEqual(4);
    for (const word of ['Kick-off', 'Launch', 'Jan', 'Sep']) expect(svg).toContain(word);
    expect(svg).toContain('<polygon');
  });
});
