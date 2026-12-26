import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { articlesFor } from '@liveworkspace/help-registry/catalogue';
import { forScope, scopedArticleFiles, scopedLandingFiles, scopeWords } from './scoped-articles';

// The edition suites' view of the article tree (scoped-articles.ts).
describe('scoped articles', () => {
  it("drops other apps' notes and keeps the scope's, several apps at once included", () => {
    const source = [
      'Shared.',
      '<AppNote app="livediagram">Diagram only.</AppNote>',
      '<AppNote app="liveplanner,livedesign">Planner and design.</AppNote>',
      "<AppNote apps={['livehuddle']}>Huddle.</AppNote>",
    ].join('\n');
    expect(forScope(source, 'liveplanner')).toBe(
      'Shared.\n\n<AppNote app="liveplanner,livedesign">Planner and design.</AppNote>\n',
    );
    expect(forScope(source, 'livehuddle')).toContain('Huddle.');
    expect(forScope(source, 'livehuddle')).not.toContain('Diagram only.');
    expect(forScope(source, 'all')).toBe(source);
  });

  it('drops the figure variants a scope does not show', () => {
    const source = [
      'Shared.',
      '<Figure app="livediagram,livedesign" caption="Two apps.">\n  <Scene />\n</Figure>',
      '<Figure app="all" caption="All Apps.">\n  <Scene />\n</Figure>',
      '<Figure caption="Everyone.">\n  <Scene />\n</Figure>',
    ].join('\n');
    expect(forScope(source, 'livedesign')).toContain('Two apps.');
    expect(forScope(source, 'livehuddle')).not.toContain('Two apps.');
    expect(forScope(source, 'livehuddle')).not.toContain('All Apps.');
    expect(forScope(source, 'all')).toContain('All Apps.');
    expect(forScope(source, 'all')).not.toContain('Two apps.');
    for (const scope of ['livehuddle', 'all'] as const)
      expect(forScope(source, scope)).toContain('Everyone.');
  });

  it("lists exactly the scope's articles and only its own category landings", () => {
    expect(scopedArticleFiles('liveplanner')).toHaveLength(articlesFor('liveplanner').length);
    expect(scopedLandingFiles('livediagram')).not.toContain('plan/page.tsx');
    expect(scopedLandingFiles('liveplanner')).toContain('plan/page.tsx');
    for (const scope of ['livediagram', 'all'] as const) {
      expect(scopedLandingFiles(scope)).toContain('page.tsx');
      expect(scopedLandingFiles(scope)).toContain('contact/page.tsx');
    }
  });
});

describe('scopeWords', () => {
  it('reads a Per with JSX values whole, as the scope reads it', () => {
    const src =
      'See <Per livediagram={<a href="/help/x/">Exporting Diagrams</a>} liveplanner={<code>plan</code>} all="the export guide" />.';
    expect(scopeWords(src, 'livediagram')).toBe('See [Exporting Diagrams](/help/x/).');
    expect(scopeWords(src, 'liveplanner')).toBe('See `plan`.');
    expect(scopeWords(src, 'livedesign')).toBe('See the export guide.');
    expect(scopeWords(`<Per livediagram='a "b"' all="c" />`, 'livediagram')).toBe('a "b"');
    expect(scopeWords('<Per livediagram="canvases" liveplanner="plans" join="and" />', 'all')).toBe(
      'canvases and plans',
    );
  });

  it('drops every tag in a JSX value, an unclosed one to its end, and keeps an empty <>', () => {
    const per = (value: string) => scopeWords(`<Per livediagram={${value}} />`, 'livediagram');
    expect(per('<><em>Hi</em> <b>there</b></>')).toBe('Hi there');
    expect(per('a <> b')).toBe('a <> b');
    expect(per('safe <script')).toBe('safe ');
    expect(per('<<b>script>x')).toBe('script>x');
  });

  it('reads a long JSX value of tag openings in linear time', () => {
    const src = `<Per livediagram={${'<b'.repeat(25_000)}} />`;
    const ends = `<Per livediagram={${'<b>'.repeat(20_000)}} />`;
    let words = '';
    expect(cpuMsOf(() => (words = scopeWords(src, 'livediagram')))).toBeLessThan(cpuBudgetMs(50));
    expect(words).toBe('');
    expect(cpuMsOf(() => (words = scopeWords(ends, 'livediagram')))).toBeLessThan(cpuBudgetMs(50));
    expect(words).toBe('');
  });

  it("drops other apps' inline text", () => {
    const src = 'A<ForApps app="livediagram"> B</ForApps><NotFor app="livediagram"> C</NotFor>.';
    expect(scopeWords(src, 'livediagram')).toBe('A B.');
    expect(scopeWords(src, 'liveplanner')).toBe('A C.');
    expect(scopeWords(src, 'all')).toBe('A B C.');
    const nested =
      '<NotFor app="livehuddle">X<ForApps app="livediagram"> Y</ForApps><NotFor app="livediagram"> Z</NotFor></NotFor>';
    expect(scopeWords(nested, 'livediagram')).toBe('X Y');
    expect(scopeWords(nested, 'liveplanner')).toBe('X Z');
    expect(scopeWords(nested, 'livehuddle')).toBe('');
  });
});
