import { describe, expect, it } from 'vitest';
import { createText, type Element, type Tab } from '@livedocuments/document';
import { applyPageChanges } from './page-changes';

// docs/specs/007-editor/pages-mode.md "Layouts", Intro, Agenda, Content, Highlights, Media, Data, Steps, Design, Detail
// and Closing (Work Tracker 1739 to 1745, 1747 to 1749): the Book Cover, Case Study and Newsletter infographics, then the
// Workshop and Webinar ones, then seven Content ones, then seven Highlights ones, then five Media ones, then five Data
// ones, then two Steps ones, three Design ones, six Detail ones and Meet the Speakers, left the catalogue. A layout only places elements,
// so a page placed from one keeps them as they are, and an agent asking for one by id is refused, told the layouts
// that remain.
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

describe('a page placed from a removed Content layout', () => {
  const GONE = [
    'explain-key-concepts',
    'explain-cheat-sheet',
    'explain-fact-file',
    'explain-lesson-summary',
    'idea-board',
    'notice',
    'tip-of-the-day',
  ];

  it('keeps its elements as they are when the document changes around it', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'key-ideas' }],
      ids(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const kept = out.tab.elements.filter((el) => el.id === 'author' || el.id === 'title');
    expect(kept).toEqual(bookCover());
  });

  it('is refused by id, naming the Content layouts that remain', () => {
    for (const gone of GONE) {
      const out = applyPageChanges(
        tab(),
        [{ op: 'add', kind: 'infographic', layout: gone }],
        ids(),
      );
      expect('refusal' in out && out.refusal.code, gone).toBe('layout_unknown');
      if ('refusal' in out) {
        for (const id of ['top-tips', 'key-ideas', 'explainer']) {
          expect(out.refusal.message, gone).toContain(id);
        }
      }
    }
  });
});

describe('a page placed from a removed Highlights layout', () => {
  const GONE = [
    'save-the-date',
    'motivational',
    'shout-outs',
    'milestone',
    'countdown',
    'product-spotlight',
    'welcome',
  ];

  it('keeps its elements as they are when the document changes around it', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'trusted-by' }],
      ids(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const kept = out.tab.elements.filter((el) => el.id === 'author' || el.id === 'title');
    expect(kept).toEqual(bookCover());
  });

  it('is refused by id, naming the Highlights layouts that remain', () => {
    for (const gone of GONE) {
      const out = applyPageChanges(
        tab(),
        [{ op: 'add', kind: 'infographic', layout: gone }],
        ids(),
      );
      expect('refusal' in out && out.refusal.code, gone).toBe('layout_unknown');
      if ('refusal' in out) {
        for (const id of ['quote', 'key-takeaway', 'trusted-by']) {
          expect(out.refusal.message, gone).toContain(id);
        }
      }
    }
  });
});

describe('a page placed from a removed Media layout', () => {
  const GONE = ['gig-poster', 'exhibition', 'hiring', 'big-sale', 'giveaway'];

  it('keeps its elements as they are when the document changes around it', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'photo-gallery' }],
      ids(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const kept = out.tab.elements.filter((el) => el.id === 'author' || el.id === 'title');
    expect(kept).toEqual(bookCover());
  });

  it('is refused by id, naming the Media layouts that remain', () => {
    for (const gone of GONE) {
      const out = applyPageChanges(
        tab(),
        [{ op: 'add', kind: 'infographic', layout: gone }],
        ids(),
      );
      expect('refusal' in out && out.refusal.code, gone).toBe('layout_unknown');
      if ('refusal' in out) {
        expect(out.refusal.message, gone).toContain('An infographic page takes the layouts');
        for (const id of ['poster', 'product-shot', 'video-feature']) {
          expect(out.refusal.message, gone).toContain(id);
        }
      }
    }
  });
});

describe('a page placed from a removed Data layout', () => {
  const GONE = ['key-stats', 'facts-grid', 'survey-results', 'progress-report', 'stat-mosaic'];

  it('keeps its elements as they are when the document changes around it', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'big-number' }],
      ids(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const kept = out.tab.elements.filter((el) => el.id === 'author' || el.id === 'title');
    expect(kept).toEqual(bookCover());
  });

  it('is refused by id, naming the Data layouts that remain', () => {
    for (const gone of GONE) {
      const out = applyPageChanges(
        tab(),
        [{ op: 'add', kind: 'infographic', layout: gone }],
        ids(),
      );
      expect('refusal' in out && out.refusal.code, gone).toBe('layout_unknown');
      if ('refusal' in out) {
        for (const id of ['big-number', 'chart-story', 'kpi-dashboard']) {
          expect(out.refusal.message, gone).toContain(id);
        }
      }
    }
  });
});

describe('a page placed from a removed Design layout', () => {
  // Work Tracker 1747: Certificate, Anatomy and Formula Explained left; the other four were rebuilt under their ids.
  const GONE = ['certificate', 'explain-anatomy', 'explain-formula'];

  it('keeps its elements as they are when the document changes around it', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'pillars' }],
      ids(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const kept = out.tab.elements.filter((el) => el.id === 'author' || el.id === 'title');
    expect(kept).toEqual(bookCover());
  });

  it('is refused by id, naming the Design layouts that remain', () => {
    for (const gone of GONE) {
      const out = applyPageChanges(
        tab(),
        [{ op: 'add', kind: 'infographic', layout: gone }],
        ids(),
      );
      expect('refusal' in out && out.refusal.code, gone).toBe('layout_unknown');
      if ('refusal' in out) {
        for (const id of ['effort-impact', 'hub-spokes', 'pyramid']) {
          expect(out.refusal.message, gone).toContain(id);
        }
      }
    }
  });
});

describe('a page placed from a removed Steps layout', () => {
  const GONE = ['customer-journey', 'explain-how-it-works'];

  it('is refused by id, naming the Steps layouts that remain', () => {
    for (const gone of GONE) {
      const out = applyPageChanges(
        tab(),
        [{ op: 'add', kind: 'infographic', layout: gone }],
        ids(),
      );
      expect('refusal' in out && out.refusal.code, gone).toBe('layout_unknown');
      if ('refusal' in out) {
        for (const id of ['process', 'how-to', 'decision-flow', 'staircase']) {
          expect(out.refusal.message, gone).toContain(id);
        }
      }
    }
  });
});

// Work Tracker 1748: six Detail infographics left the catalogue; the rest were rebuilt under their ids.
describe('a page placed from a removed Detail layout', () => {
  const GONE = [
    'comparison',
    'profile',
    'before-after',
    'scorecard',
    'three-options',
    'research-poster',
  ];

  it('keeps its elements as they are when the document changes around it', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'spec-sheet' }],
      ids(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const kept = out.tab.elements.filter((el) => el.id === 'author' || el.id === 'title');
    expect(kept).toEqual(bookCover());
  });

  it('is refused by id, naming the Detail layouts that remain', () => {
    for (const gone of GONE) {
      const out = applyPageChanges(
        tab(),
        [{ op: 'add', kind: 'infographic', layout: gone }],
        ids(),
      );
      expect('refusal' in out && out.refusal.code, gone).toBe('layout_unknown');
      if ('refusal' in out) {
        for (const id of ['pricing-tiers', 'versus', 'spec-sheet']) {
          expect(out.refusal.message, gone).toContain(id);
        }
      }
    }
  });
});

describe('a page placed from a removed Closing layout', () => {
  it('keeps its elements as they are when the document changes around it', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'thank-you' }],
      ids(),
    );
    if ('refusal' in out) throw new Error(out.refusal.message);
    const kept = out.tab.elements.filter((el) => el.id === 'author' || el.id === 'title');
    expect(kept).toEqual(bookCover());
  });

  it('is refused by id, naming the Closing layouts that remain', () => {
    const out = applyPageChanges(
      tab(),
      [{ op: 'add', kind: 'infographic', layout: 'meet-the-speakers' }],
      ids(),
    );
    expect('refusal' in out && out.refusal.code).toBe('layout_unknown');
    if ('refusal' in out) {
      for (const id of ['in-summary', 'thank-you', 'team']) {
        expect(out.refusal.message).toContain(id);
      }
    }
  });
});
