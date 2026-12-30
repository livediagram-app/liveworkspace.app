// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createShape, SHAPE_KINDS, type ShapeKind } from '@livesites/design';
import { buildBlankTab } from '@livesites/templates';
import { sanitizeMarkup } from '@liveworkspace/trusted-types/sanitize';
import { renderTabToSvg } from './export-tab';

// A document's drawing goes through the sanitiser before any sink shows it (docs/specs/016-platform/trusted-types.md
// "The sanitiser"), so the sanitiser must leave every real drawing exactly as it was: each shape a stored tab may hold,
// rendered as the export preview renders it, parses to the same DOM before and after, whole (set into a <div>)
// and as an <svg>'s children (the thumbnails).

const SVG_NS = 'http://www.w3.org/2000/svg';
const parsed = (markup: string, into: 'div' | 'svg' = 'div') => {
  const host =
    into === 'svg' ? document.createElementNS(SVG_NS, 'svg') : document.createElement('div');
  host.innerHTML = markup;
  return host.innerHTML;
};
// Where two renders part, with a little context, so a failure names the element the sanitiser changed.
const firstDifference = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return i === a.length && i === b.length
    ? null
    : { before: a.slice(i - 80, i + 80), after: b.slice(i - 80, i + 80) };
};

describe('every shape draws the same through the sanitiser', () => {
  it.each([...SHAPE_KINDS] as ShapeKind[])('%s', (kind) => {
    const svg = renderTabToSvg({
      ...buildBlankTab('t0', kind),
      elements: [{ ...createShape(kind, 0, 0), label: 'Label' }],
    });
    expect(svg.length).toBeGreaterThan(0);
    expect(firstDifference(parsed(svg), parsed(sanitizeMarkup(svg)))).toBeNull();
    const inner = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
    expect(
      firstDifference(parsed(inner, 'svg'), parsed(sanitizeMarkup(inner, 'svg-content'), 'svg')),
    ).toBeNull();
  });
});
