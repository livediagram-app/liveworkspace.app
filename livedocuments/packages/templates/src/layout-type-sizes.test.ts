import { describe, expect, it } from 'vitest';
import { layOutPages, type TextElement } from '@livedocuments/document';
import { buildPageLayout } from './page-layout-build';

// docs/specs/007-editor/pages-mode.md "Layouts" (Work Tracker 1481): a layout's words are set at page type. Lists that
// fit their rows keep their sizes (a pass that stepped whole lists down a size turned them to fine print). SWOT, rebuilt
// in Work Tracker 1748, sizes each point to its box: page-layouts-set-detail.test.ts checks every text fits.
const [a4] = layOutPages([{ id: 'p', orientation: 'portrait', size: 'a4', kind: 'infographic' }]);
const sizes = (id: string) => {
  const counts: Record<string, number> = {};
  for (const el of buildPageLayout(id as never, a4!)) {
    const t = el as Partial<TextElement>;
    if (t.label) counts[String(t.textSize)] = (counts[String(t.textSize)] ?? 0) + 1;
  }
  return counts;
};

describe('layout type sizes on an A4 page', () => {
  it.each([
    ['values', { lg: 26 }],
    ['how-to', { 31: 6, lg: 8, md: 9 }],
  ])('%s keeps its sizes, none small', (id, expected) => {
    expect(sizes(id)).toEqual(expected);
  });
});
