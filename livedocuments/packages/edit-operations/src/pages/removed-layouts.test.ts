import { describe, expect, it } from 'vitest';
import { createText, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges } from './page-changes';

// docs/specs/007-editor/pages-mode.md "Layouts", Intro and Agenda (Work Tracker 1739, 1740): the Book Cover, Case Study
// and Newsletter infographics, then the Workshop and Webinar ones, left the catalogue. A layout only places elements, so
// a page placed from one keeps them as they are, and an agent asking for one by id is refused, told the layouts that
// remain.
const counter = (prefix: string) => {
  let n = 0;
  return () => `${prefix}-${++n}`;
};
const ids = () => ({ page: counter('pg'), flow: counter('art') });

// What a Book Cover once placed on an A4 page: its words, kept by the document as ordinary elements.
const bookCover = (): Element[] => [
  { ...createText(120, 140), id: 'author', width: 560, height: 40, label: 'Julia Marsh' },
  {
    ...createText(120, 200),
    id: 'title',
    width: 560,
    height: 160,
    label: 'The Lighthouse Keeper’s Daughter',
  },
];
const tab = (): Tab => ({
  id: 't',
  name: 'T',
  elements: bookCover(),
  pages: [{ id: 'p1', size: 'a4', orientation: 'portrait' }],
});

describe('a page placed from a removed Intro layout', () => {
  it('keeps its elements as they are when the document changes around it', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'title' }],
      ids(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const kept = out.tab.elements.filter((el) => el.id === 'author' || el.id === 'title');
    expect(kept).toEqual(bookCover());
  });

  it('is refused by id, naming the layouts that remain', () => {
    for (const gone of ['book-cover', 'case-study-cover', 'newsletter-front']) {
      const out = applyPageChanges(
        tab(),
        [{ op: 'add', kind: 'infographic', layout: gone }],
        ids(),
      );
      expect('refusal' in out && out.refusal.code, gone).toBe('layout_unknown');
      if ('refusal' in out) expect(out.refusal.message).toContain('report-cover');
    }
  });
});

describe('a page placed from a removed Agenda layout', () => {
  it('keeps its elements as they are when the document changes around it', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'agenda' }],
      ids(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const kept = out.tab.elements.filter((el) => el.id === 'author' || el.id === 'title');
    expect(kept).toEqual(bookCover());
  });

  it('is refused by id, naming the Agenda layouts that remain', () => {
    for (const gone of ['workshop', 'webinar']) {
      const out = applyPageChanges(
        tab(),
        [{ op: 'add', kind: 'infographic', layout: gone }],
        ids(),
      );
      expect('refusal' in out && out.refusal.code, gone).toBe('layout_unknown');
      if ('refusal' in out) {
        for (const id of ['agenda', 'course-outline', 'event-schedule']) {
          expect(out.refusal.message, gone).toContain(id);
        }
      }
    }
  });
});
