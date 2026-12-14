import { describe, expect, it } from 'vitest';
import { contrastRatio, mixHex } from '@liveknowledge/document';
import { articleStyleVars, findHighlightVars } from './article-style-vars';

// docs/specs/007-editor/find-and-replace.md "Highlights": a match's words read at 4.5:1 (WCAG AA) on its tint
// wherever it falls (body text, an accent heading, a table's header), on a light page and a dark one, and the current
// match stays plainly different from the rest (Work Tracker 1820).
const AA = 4.5;
const LIGHT_GROUNDS = ['#ffffff', '#f8fafc', '#fef3c7', '#e0f2fe'];
const DARK_GROUNDS = ['#0f172a', '#000000', '#1e293b', '#334155', '#14532d'];
// The held tint (app/article-pages.css `.find-match-held`), drawn under the page's own ink.
const HELD = 'rgb(148 163 184 / 0.35)';

/** A CSS colour (`#rrggbb` or `rgb(r g b / a)`) as drawn over `ground`. */
function drawn(colour: string, ground: string): string {
  if (colour.startsWith('#')) return colour;
  const m = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(colour);
  if (!m) throw new Error(`unread colour ${colour}`);
  const hex = `#${[m[1], m[2], m[3]].map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`;
  return mixHex(hex, ground, Number(m[4]));
}

describe.each([
  ...LIGHT_GROUNDS.map((g) => [g, false] as const),
  ...DARK_GROUNDS.map((g) => [g, true] as const),
])('Find highlights on a %s page (dark %s)', (ground, dark) => {
  const { vars } = articleStyleVars(undefined, '#65a30d', { tone: ground, dark });
  const v = vars as Record<string, string>;
  const ink = v['--article-find-ink']!;

  it('sets every find variable', () => {
    expect(v).toMatchObject(findHighlightVars(dark, v['--article-ink']!));
  });

  it('reads at AA on every match and on the current one', () => {
    expect(contrastRatio(ink, drawn(v['--article-find']!, ground))).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(ink, drawn(v['--article-find-current']!, ground))).toBeGreaterThanOrEqual(
      AA,
    );
  });

  it("reads at AA on a held match, in the page's ink", () => {
    expect(contrastRatio(v['--article-ink']!, drawn(HELD, ground))).toBeGreaterThanOrEqual(AA);
  });

  it('keeps the current match apart from the others', () => {
    expect(v['--article-find-current']).not.toBe(v['--article-find']);
    expect(drawn(v['--article-find-current']!, ground)).not.toBe(
      drawn(v['--article-find']!, ground),
    );
  });
});

describe('the find ink', () => {
  it("is the page's ink on a light page and dark on a dark one", () => {
    expect(findHighlightVars(false, '#1e293b')['--article-find-ink']).toBe('#1e293b');
    expect(findHighlightVars(true, '#e2e8f0')['--article-find-ink']).toBe('#0f172a');
  });
});
