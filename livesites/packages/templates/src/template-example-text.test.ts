import { describe, expect, it } from 'vitest';
import { createText } from '@livesites/design';
import { templateExampleText } from './template-example-text';
import { TEMPLATES } from './templates';

// docs/specs/006-design/template-examples.md "What is example content": body copy is sample copy, never a heading.
const text = (label: string) => ({ ...createText(0, 0), label });

describe('templateExampleText', () => {
  it("names a site template's body copy and never its heading", () => {
    const rule = templateExampleText('wireframe-portfolio');
    expect(rule(text('Tell us what you are making'))).toBe(true);
    const heading = { ...text('Start a Project'), textBold: true };
    expect(rule(heading)).toBe(false);
  });

  it('follows the one rule for every template', () => {
    for (const { kind } of TEMPLATES)
      expect(templateExampleText(kind)(text('Sign in to Harbour')), kind).toBe(true);
  });
});
