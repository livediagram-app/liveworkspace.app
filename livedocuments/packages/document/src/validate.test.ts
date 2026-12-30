import { describe, expect, it } from 'vitest';
import { savableElements } from './savable';
import { elementValidationIssue, isValidElement, isValidTab } from './validate';

// This product's rule over the shared validators (@liveworkspace/document-model/validate, whose tests hold the rest).
describe("a text box's Backdrop", () => {
  const text = (backdrop?: unknown) => ({
    id: 't',
    type: 'text',
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    ...(backdrop === undefined ? {} : { backdrop }),
  });

  it('takes on, off or none, and names anything else', () => {
    for (const ok of [undefined, 'on', 'off']) expect(isValidElement(text(ok))).toBe(true);
    expect(elementValidationIssue(text('auto'))?.field).toBe('backdrop');
  });

  it('is checked on a tab and on what an import puts there', () => {
    const tab = { id: 'a', name: 'A', elements: [text('auto')] };
    expect(isValidTab(tab)).toBe(false);
    expect(isValidTab({ ...tab, elements: [text('on')] })).toBe(true);
    expect(savableElements([text('on'), text('auto')])).toMatchObject({ dropped: 1 });
  });
});
