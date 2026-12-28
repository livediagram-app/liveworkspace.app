// @vitest-environment jsdom
// A question's passage found on the rendered page (docs/specs/030-knowledgebase/courses.md "Taking a course").
import { describe, expect, it } from 'vitest';
import { cpuInputGrowthRatio, cpuRatioCeiling } from '@liveworkspace/vitest-config/cpu-time';
import { findPassage } from './course-passage';

const page = (html: string): HTMLElement => {
  const el = document.createElement('div');
  el.innerHTML = html;
  return el;
};

describe('findPassage', () => {
  it.each([
    ['across blocks and line breaks', '<p>Say  the\nword</p><p>twice</p>', 'the word twice'],
    ['whatever its quotes and case', '<p>It’s <b>“Fine”</b></p>', 'it\'s "fine"'],
  ])('finds it %s', (_how, html, passage) => {
    const range = findPassage(page(html), passage);
    expect(range).not.toBeNull();
    expect(range!.startContainer.textContent!.slice(range!.startOffset)).toMatch(/^(the|It)/);
  });

  it('finds nothing the page does not say, nor an empty passage', () => {
    expect(findPassage(page('<p>one two</p>'), 'three')).toBeNull();
    expect(findPassage(page('<p>one two</p>'), '  ')).toBeNull();
  });

  it('reads a long page in time that grows with its words', () => {
    const words = (n: number) => page('<p>some words here</p>'.repeat(n));
    const ceiling = cpuRatioCeiling(8);
    const find = (el: HTMLElement) => void findPassage(el, 'not there');
    const options = { scale: 4, ceiling };
    expect(cpuInputGrowthRatio(find, words(4_000), words(16_000), options)).toBeLessThan(ceiling);
  });
});
