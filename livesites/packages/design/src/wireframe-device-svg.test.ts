import { describe, expect, it } from 'vitest';

// A frame's markup goes into the SVG export, which a strict XML reader (and the PDF writer,
// liveworkspace/docs/specs/013-export/vector-pdf.md) parses: an attribute named twice on one element is invalid XML.
const repeated = (svg: string): string[] =>
  [...svg.matchAll(/<[a-zA-Z][^\s/>]*([^>]*)>/g)].flatMap(([tag, attrs]) => {
    const names = [...attrs!.matchAll(/\s([a-zA-Z:-]+)=/g)].map((m) => m[1]!);
    return names.length === new Set(names).size ? [] : [tag];
  });

describe('wireframe frames as SVG', () => {
  it('finds a repeated attribute', () => {
    expect(
      repeated('<path stroke-width="1" d="M0 0" stroke-width="2"/><rect x="1"/>'),
    ).toHaveLength(1);
  });
});
