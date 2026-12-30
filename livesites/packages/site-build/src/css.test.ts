import { describe, expect, it } from 'vitest';
import { importantDeclarations, mergeCss, splitRules } from './css';

describe('one stylesheet', () => {
  it('splits top-level rules, keeping at-rule blocks whole and dropping comments', () => {
    expect(
      splitRules('/* x */ a{b:c} @container (max-width:600px){.x{y:z}.q{r:s}} @import "x";'),
    ).toEqual(['a{b:c}', '@container (max-width:600px){.x{y:z}.q{r:s}}', '@import "x";']);
    expect(splitRules('a{content:"}"}b{c:d}')).toEqual(['a{content:"}"}', 'b{c:d}']);
  });

  it('merges sheets in order, each rule once, without imports', () => {
    expect(mergeCss(['a{b:c}', 'a{b:c} d{e:f}', '@import url(x.css);'])).toBe('a{b:c}\nd{e:f}');
  });

  it('makes hoisted declarations important, keeping data URLs whole', () => {
    expect(importantDeclarations('color:red; background:url(data:image/png;base64,AA);')).toBe(
      'color:red !important;background:url(data:image/png;base64,AA) !important',
    );
  });
});
