import { describe, expect, it } from 'vitest';
import { createShape } from '@liveworkspace/design-model/shape-factory';
import { normaliseElement } from './element-normalise';
import { shapeValidationIssue } from '@liveworkspace/design-model/validate-shape';

describe('chart types (docs/specs/009-elements/pie-chart.md "Chart types")', () => {
  it('validates and normalises the stored variant', () => {
    const pie = { ...createShape('pie-chart', 0, 0), chartVariant: 'doughnut' as const };
    expect(shapeValidationIssue(pie)).toBeNull();
    expect(shapeValidationIssue({ ...pie, chartVariant: 'radar' })).not.toBeNull();
    expect((normaliseElement(pie) as typeof pie).chartVariant).toBe('doughnut');
    const dropped = normaliseElement({ ...pie, chartVariant: 'area' }) as Record<string, unknown>;
    expect(dropped.chartVariant).toBeUndefined();
  });
});
