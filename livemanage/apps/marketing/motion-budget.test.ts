import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkMotionBudget, formatViolations } from '@liveworkspace/style-guards/motion-budget';

// Controls keep the motion budget. The hero's one entrance is
// paced as a picture, and lives only in art.css.
describe('marketing motion budget', () => {
  it('keeps every control within it', () => {
    const root = fileURLToPath(new URL('.', import.meta.url));
    const violations = checkMotionBudget({ root, canvasStylesheets: ['app/art.css'] });
    expect(formatViolations(violations)).toBe('');
  });
});
