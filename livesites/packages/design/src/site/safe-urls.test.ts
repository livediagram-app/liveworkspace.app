// Link and picture addresses a published page may carry (docs/specs/040-publishing/publishing.md "Pages"): never a
// script, and never another host dressed as a site path.
import { describe, expect, it } from 'vitest';
import { safeHref, safeSrc } from './render-html';

describe('safeHref and safeSrc', () => {
  it('keep a site path, an anchor and the schemes they allow', () => {
    expect(safeHref('/menu')).toBe('/menu');
    expect(safeHref('#book')).toBe('#book');
    expect(safeHref('mailto:a@b.co')).toBe('mailto:a@b.co');
    expect(safeHref('example.com/x')).toBe('https://example.com/x');
    expect(safeSrc('/_media/a')).toBe('/_media/a');
    expect(safeSrc('https://cdn.example/a.png')).toBe('https://cdn.example/a.png');
  });

  it('refuse another host written as a path, with a backslash or a tab or newline inside', () => {
    for (const bad of ['//evil.example', '/\\evil.example', '/\t/evil.example', '/\n/evil.example'])
      for (const safe of [safeHref, safeSrc]) expect(safe(bad)).toBeNull();
  });

  it('refuse scripts however they are written', () => {
    for (const bad of [
      'javascript:alert(1)',
      ' JavaScript:alert(1)',
      'java\tscript:alert(1)',
      'data:text/html,x',
    ])
      for (const safe of [safeHref, safeSrc]) expect(safe(bad)).toBeNull();
  });
});
