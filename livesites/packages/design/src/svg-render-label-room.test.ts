import { describe, expect, it } from 'vitest';
import { createShape, PADDING_PX, type BoxedElement } from './index';
import {
  estimatedLabelMeasure,
  LABEL_ESTIMATE_CHAR_EM,
  labelMeasure,
} from '@liveworkspace/element-model/svg-render-primitives';
import { describeBoxedExport } from './svg-render-describe';
import { defaultPadding } from './colors';
import { labelBodyInset } from '@liveworkspace/element-model/label-body';

// The headless label measure and the label's room (docs/specs/024-agents/blueprints/page-lint.md LN4, LN5):
// what the lint and every headless render wrap with.

describe('estimatedLabelMeasure', () => {
  it('measures a share of the font size a character', () => {
    expect(estimatedLabelMeasure(20)('abcd')).toBe(4 * 20 * LABEL_ESTIMATE_CHAR_EM);
  });

  it('is what labelMeasure falls back to without a canvas', () => {
    expect(labelMeasure(16, false, false)('Orders service')).toBe(
      estimatedLabelMeasure(16)('Orders service'),
    );
  });
});

describe('describeBoxedExport label on a cylinder', () => {
  const cyl = {
    ...createShape('cylinder', 10, 20),
    width: 100,
    height: 200,
    label: 'Orders',
  } as BoxedElement;
  const body = labelBodyInset(cyl);
  const pad = PADDING_PX[cyl.padding ?? defaultPadding(cyl)];

  it('centres the label on the body, not the box', () => {
    const { label } = describeBoxedExport({ ...cyl, textAlignY: 'middle' });
    expect(label!.y).toBeCloseTo(20 + (body.top + 200 - body.bottom) / 2, 9);
  });

  it('tops the label under the lid and bottoms it over the base', () => {
    const top = describeBoxedExport({ ...cyl, textAlignY: 'top' }).label!;
    const bottom = describeBoxedExport({ ...cyl, textAlignY: 'bottom' }).label!;
    expect(top.y).toBeCloseTo(20 + body.top + pad + top.size / 2, 9);
    expect(bottom.y).toBeCloseTo(20 + 200 - body.bottom - pad - bottom.size / 2, 9);
  });
});
