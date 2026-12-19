// Diagram Check's look at a whole tab (docs/specs/008-canvas/diagram-check.md "How it checks", "Alt text", "The count
// on its icon"): the lint run for real, problems and suggestions apart, pictures and the tab's description.
import { describe, expect, it } from 'vitest';
import type { Element } from '@livediagram/document';
import { checkTab, isFileNameAlt, problemCount } from './check';
import { arrow, box } from './fixtures/build';

const picture = (id: string, alt?: string, imageId: string | null = 'img-1'): Element => ({
  id,
  type: 'image',
  x: 600,
  y: 0,
  width: 100,
  height: 80,
  imageId,
  ...(alt !== undefined ? { alt } : {}),
});

const clean: Element[] = [
  box('a', 0, 0, { label: 'Orders' }),
  box('b', 300, 0, { label: 'Billing' }),
  arrow('ab', 'a', 'b'),
];

describe('checkTab', () => {
  it('an empty tab has nothing to check', () => {
    expect(checkTab({ elements: [] })).toEqual({ empty: true, problems: [], suggestions: [] });
    expect(problemCount(checkTab({ elements: [] }))).toBe(0);
    expect(problemCount(null)).toBe(0);
  });

  it('a clean tab has no problems, and suggests a description until it has one', () => {
    const check = checkTab({ elements: clean });
    expect(check.empty).toBe(false);
    expect(check.problems).toEqual([]);
    expect(check.suggestions.map((s) => s.key)).toEqual(['tab-description']);
    expect(check.suggestions[0]!.alt).toEqual({ target: 'tab' });
    expect(check.suggestions[0]).toMatchObject({ kind: 'tab-description', subject: 'This tab' });
    expect(
      checkTab({ elements: clean, description: '"Orders" go to billing' }).suggestions,
    ).toEqual([]);
  });

  it('a messy tab lists problems in people words, errors first, with their fixes', () => {
    const messy: Element[] = [
      box('a', 0, 0, { label: 'Orders' }),
      box('b', 60, 20, { label: 'Billing' }),
      arrow('ab', 'a', 'b'),
    ];
    const check = checkTab({ elements: messy, description: 'x' });
    expect(check.problems.length).toBeGreaterThan(0);
    expect(check.problems[0]!.severity).toBe('error');
    expect(check.problems[0]!.text).toBe('"Orders" overlaps "Billing".');
    expect(check.problems[0]!.fix).toMatchObject({ kind: 'edit', action: 'MoveApart' });
    expect(problemCount(check)).toBe(check.problems.length);
  });

  it('flags a picture with no alt text, or only a file name, as a problem', () => {
    const check = checkTab({
      elements: [...clean, picture('p1'), picture('p2', 'IMG_2041.JPG'), picture('p3', 'A cat')],
      description: 'x',
    });
    const alts = check.problems.filter((p) => p.alt);
    expect(alts.map((p) => p.elementIds[0])).toEqual(['p1', 'p2']);
    expect(alts[0]!.text).toBe('A picture has no alt text.');
    expect(alts[1]!.text).toBe('A picture is described only by its file name, "IMG_2041.JPG".');
    expect(alts[1]!.alt).toEqual({ target: 'image', elementId: 'p2', current: 'IMG_2041.JPG' });
    expect(alts.map((p) => [p.kind, p.subject])).toEqual([
      ['image-alt', 'A picture with no alt text'],
      ['image-alt', 'A picture described as "IMG_2041.JPG"'],
    ]);
  });

  it('leaves an empty picture placeholder and hidden layers alone', () => {
    const placeholder = checkTab({ elements: [...clean, picture('p', undefined, null)] });
    expect(placeholder.problems).toEqual([]);
    const hidden = checkTab({
      elements: [{ ...picture('p'), layerId: 'l2' }],
      layers: [{ id: 'l2', name: 'Hidden', visible: false, locked: false }] as never,
    });
    expect(hidden.empty).toBe(true);
  });

  it('keeps info findings as suggestions, never counted', () => {
    const dupes: Element[] = [
      box('a', 0, 0, { label: 'Same' }),
      box('b', 300, 0, { label: 'Same' }),
      arrow('ab', 'a', 'b'),
    ];
    const check = checkTab({ elements: dupes, description: 'x' });
    expect(check.suggestions.some((s) => s.text === '2 boxes share the label "Same".')).toBe(true);
    expect(problemCount(check)).toBe(0);
  });
});

describe('isFileNameAlt', () => {
  it.each([
    ['photo.png', true],
    ['IMG_1.JPEG', true],
    ['diagram.svg', true],
    ['A cat on a mat.png', false],
    ['A cat', false],
    ['', false],
  ])('%s', (alt, is) => expect(isFileNameAlt(alt)).toBe(is));
});
