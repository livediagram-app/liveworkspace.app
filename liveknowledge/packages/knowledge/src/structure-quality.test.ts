import { describe, expect, it } from 'vitest';
import { SETUP_STRUCTURES, structureSuggestion, type StructurePage } from './setup-structures';
import { PAGE_ICON, SECTION_ICON, styleStructure } from './structures/looks';
import { p } from './structures/shape';

// docs/specs/030-knowledgebase/template-quality.md "Keeping it there": what the screenshots of every structure caught
// (Work Tracker 1726), held so a later change to a structure cannot bring it back.
const walk = (pages: readonly StructurePage[]): StructurePage[] =>
  pages.flatMap((page) => [page, ...walk(page.pages)]);

/** The rows the Pages tree shows without scrolling on a 1440x900 screen, with room to spare (measured: 18). */
const MAX_OPEN_ROWS = 17;

const PLACEHOLDER = /^(feature|item|section|page|topic|thing|example)\s+(one|two|three|four|\d+)$/i;

describe.each(SETUP_STRUCTURES.map((s) => [s.id, s] as const))('%s', (_, structure) => {
  const all = walk(structure.pages);

  it('has no placeholder titles', () => {
    for (const page of all) expect(page.title, page.title).not.toMatch(PLACEHOLDER);
  });

  it('has no section of one subpage: a page with one child is a page with a heading', () => {
    for (const page of all) expect(page.pages.length, page.title).not.toBe(1);
  });

  it('has no heading that only repeats its page’s title', () => {
    for (const page of all)
      for (const heading of page.headings)
        expect(heading.toLowerCase(), `${page.title}: ${heading}`).not.toBe(
          page.title.toLowerCase(),
        );
  });

  it('names each page once in the whole tree', () => {
    const titles = all.map((page) => page.title.toLowerCase());
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
  });

  it('opens to a tree the sidebar shows whole on a 900 px screen', () => {
    // Every section opens as the structure is made, so each page is a row (template-quality.md "First screen").
    expect(all.length).toBeLessThanOrEqual(MAX_OPEN_ROWS);
  });

  it('gives every top page its own icon, so the first column reads as one aligned list', () => {
    const tops = structure.pages.map((page) => page.icon);
    expect(tops.every(Boolean), tops.join()).toBe(true);
    expect(new Set(tops).size, tops.join()).toBe(tops.length);
  });

  it('never mixes dressed and bare subpages, nor repeats an icon down a section', () => {
    for (const section of all.filter((page) => page.pages.length > 0)) {
      const icons = section.pages.filter((page) => page.pages.length === 0).map((p) => p.icon);
      const dressed = icons.filter(Boolean);
      if (dressed.length === 0) continue;
      expect(dressed.length, section.title).toBe(icons.length);
      expect(new Set(dressed).size, section.title).toBe(dressed.length);
      expect(dressed, section.title).not.toContain(section.icon);
    }
  });
});

describe('the structures’ first pages', () => {
  it('are a way in: an overview of the knowledgebase, never one of its working pages', () => {
    const WAY_IN =
      /^(welcome|overview|introduction|start here|about us|about this library|help center|how we work|how we meet|vision)$/i;
    for (const structure of SETUP_STRUCTURES)
      expect(structure.pages[0]!.title, structure.id).toMatch(WAY_IN);
  });

  it('leave no heading empty: each has a short starter line under it', () => {
    for (const structure of SETUP_STRUCTURES) {
      const first = structure.pages[0]!;
      expect(first.headings.length, structure.id).toBeGreaterThan(0);
      expect(first.lines?.length, structure.id).toBe(first.headings.length);
      for (const line of first.lines ?? []) {
        expect(line.trim().length, `${structure.id}: ${line}`).toBeGreaterThan(20);
        expect(line.length, `${structure.id}: ${line}`).toBeLessThanOrEqual(130);
        expect(line, structure.id).not.toMatch(/lorem|write here|todo|tbd|placeholder/i);
        expect(line, structure.id).toMatch(/[.?!]$/);
      }
    }
  });

  it('carry their starter lines into the suggestion a pick creates', () => {
    for (const structure of SETUP_STRUCTURES)
      expect(structureSuggestion(structure).pages[0]!.lines, structure.id).toEqual(
        structure.pages[0]!.lines,
      );
  });
});

describe('styling an outline with titles no rule knows', () => {
  it('falls back to a page or folder icon, takes alternates while they last, and leaves bare subpages bare', () => {
    const styled = styleStructure({
      id: 'unknown',
      name: 'Unknown',
      line: 'Titles no icon rule matches.',
      group: 'personal',
      pages: [
        p('Zqx One', 'A page.'),
        p('Zqx Two', 'A page.'),
        p('Zqx Three', 'A page.'),
        p('Zqx Four', 'A page.'),
        p(
          'Zqx Five',
          'A section.',
          [],
          [p('Zqx Inner', 'A section.', [], [p('Zqx Leaf', 'A page.')]), p('Zqx Side', 'A page.')],
        ),
        p('Zqx Six', 'A section.', [], [p('Zqx Lone', 'A page.'), p('Zqx Pair', 'A page.')]),
      ],
    });
    // Four bare pages: the page icon, its two alternates, then the page icon again once none is free.
    expect(styled.pages.map((page) => page.icon)).toEqual([
      PAGE_ICON,
      'file',
      'file-plus',
      PAGE_ICON,
      SECTION_ICON,
      SECTION_ICON,
    ]);
    // Subpages no rule dresses stay bare, except a section, which keeps the folder.
    expect(styled.pages[4]!.pages.map((page) => page.icon)).toEqual([SECTION_ICON, undefined]);
  });
});
