import { describe, expect, it } from 'vitest';
import { KITS } from '@liveworkspace/index-client';
import { markedStretches } from '@/lib/marked-stretches';
import { categoryCounts, filterKits, searchWords } from './kit-search';
import { showsLine } from './kit-words';

// Choose a Kit's search (liveworkspace/docs/specs/010-site/site.md "Choose a Kit") and a Site's Shows line.
describe('the kit search', () => {
  it('matches every word, in any order, against titles, lines, categories, parts and apps', () => {
    expect(searchWords('  Site  CV ')).toEqual(['site', 'cv']);
    expect(filterKits(KITS, 'cv site', 'all').map((k) => k.id)).toEqual(['job-search']);
    expect(filterKits(KITS, 'liveknowledge', 'all').map((k) => k.id)).toEqual(['course', 'hiring']);
    expect(filterKits(KITS, 'teams', 'all').every((k) => k.category === 'Teams')).toBe(true);
    expect(filterKits(KITS, '', 'Business').map((k) => k.id)).toEqual([
      'website-build',
      'business-launch',
      'freelance-portfolio',
    ]);
    expect(filterKits(KITS, 'zebra', 'all')).toEqual([]);
  });

  it('counts each category’s kits the search leaves', () => {
    const counts = categoryCounts(KITS, '');
    expect(counts.all).toBe(KITS.length);
    expect(
      counts.Teams + counts.Business + counts['Events & Groups'] + counts['Learning & Careers'],
    ).toBe(KITS.length);
  });

  it('cuts a line where the words match, whole again when joined', () => {
    const cut = markedStretches('Plan the launch, then launch it', ['launch']);
    expect(cut.filter((s) => s.hit).map((s) => s.text)).toEqual(['launch', 'launch']);
    expect(cut.map((s) => s.text).join('')).toBe('Plan the launch, then launch it');
    expect(markedStretches('Hello', [])).toEqual([{ text: 'Hello', hit: false }]);
  });
});

describe('showsLine', () => {
  it('names the pieces a Site shows that are on, and nothing once they are off', () => {
    const course = KITS.find((k) => k.id === 'course')!;
    const site = course.parts.find((p) => p.app === 'livesites')!;
    expect(showsLine(site, course, course.parts)).toBe(
      'Shows Lesson Plans as pages and Class Slides as a slideshow',
    );
    expect(showsLine(site, course, [site])).toBeNull();
  });
});
