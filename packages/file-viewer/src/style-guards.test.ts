// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  checkMotionBudget,
  formatViolations as formatMotion,
} from '@liveworkspace/style-guards/motion-budget';
import {
  checkOpticalAlignment,
  formatViolations as formatOptical,
} from '@liveworkspace/style-guards/optical-guard';
import { checkLabelContrast } from '@liveworkspace/style-guards/label-contrast';
import {
  checkTouchTargets,
  formatTouchTargetViolations,
} from '@liveworkspace/style-guards/touch-target-guard';

// The house rules every shared surface is held to at its source: motion within the budget, a pill's words centred by
// their caps, small text legible, touch pads positioned.
const root = import.meta.dirname;

describe('the file viewer’s look', () => {
  it('keeps every duration within the motion budget', () => {
    expect(formatMotion(checkMotionBudget({ root }))).toBe('');
  });
  it('centres the words of its pills', () => {
    expect(formatOptical(checkOpticalAlignment({ root }))).toBe('');
  });
  it('positions every control with a touch pad', () => {
    expect(formatTouchTargetViolations(checkTouchTargets({ root }))).toBe('');
  });
  it('writes no small text too pale to read', () => {
    expect(checkLabelContrast({ root, dirs: ['.'] })).toEqual([]);
  });
});
