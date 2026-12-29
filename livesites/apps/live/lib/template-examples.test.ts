import { describe, expect, it } from 'vitest';
import {
  clearTabExamples,
  hasUntouchedExamples,
  isSampleCopy,
  untouchedExampleCount,
  type Element,
} from '@livesites/design';
import { buildTemplatedTabs } from './template-builders';

// docs/specs/006-design/template-examples.md: a template a person picks lands with its example values marked, and
// Clear Example Content empties them and keeps every element where and how it was.

// An element as it was before its mark: what clearing keeps besides its emptied words.
const stripMark = (el: Element) => {
  const {
    templateExample: _mark,
    richText: _runs,
    ...rest
  } = el as Element & {
    templateExample?: string;
    richText?: unknown;
  };
  return rest;
};

describe('template example content', () => {
  it("a wireframe's body copy clears, and its headings, nav words and figures stay", () => {
    const [tab] = buildTemplatedTabs('wireframe-website', 'slate', 't1', 'Tab 1');
    const before = tab!.elements;
    const body = before.filter((el) => el.type === 'text' && isSampleCopy(el));
    expect(body.length).toBeGreaterThan(0);
    expect(untouchedExampleCount(before)).toBeGreaterThanOrEqual(body.length);
    const [cleared] = clearTabExamples([tab!], 't1');
    cleared!.elements.forEach((el, i) => {
      const was = before[i]!;
      if (el.type !== 'text') return;
      // Every text keeps its box and look; only its words go, and only body copy's.
      expect({ ...stripMark(el), label: '' }).toEqual({ ...stripMark(was), label: '' });
      expect(el.label).toBe(isSampleCopy(was) ? '' : was.label);
    });
    expect(hasUntouchedExamples(cleared!.elements)).toBe(false);
  });
});
