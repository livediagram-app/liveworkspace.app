import { describe, expect, it } from 'vitest';
import { markTemplateLanding, takeTemplateLanding } from './template-landing';

// docs/specs/008-canvas/canvas-and-palette.md "On a phone a template opens fitted": a template's landing is taken once.
describe('template landing', () => {
  it('is taken once, for the tab it was marked on', () => {
    markTemplateLanding('t1');
    expect(takeTemplateLanding('t2')).toBe(false);
    expect(takeTemplateLanding('t1')).toBe(true);
    expect(takeTemplateLanding('t1')).toBe(false);
  });
});
