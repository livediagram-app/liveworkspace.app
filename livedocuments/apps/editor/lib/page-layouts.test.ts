import { describe, expect, it } from 'vitest';
import {
  layOutPages,
  pageMargin,
  PAGE_ORIENTATIONS,
  PAGE_SIZE_IDS,
  type Element,
} from '@livedocuments/document';
import { PAGE_LAYOUT_CATEGORIES, PAGE_LAYOUTS } from '@livedocuments/templates';

// docs/specs/007-editor/pages-mode.md "Layouts": every layout fits inside the page's
// margins at every size and orientation, and is a complete starting point.
const boxes = (els: Element[]) =>
  els.flatMap((el) =>
    el.type === 'arrow' ? [] : [{ x: el.x, y: el.y, r: el.x + el.width, b: el.y + el.height }],
  );

// The ninety-five of the spec, by category in the picker's order (the eleven categories, Work Tracker 1728).
const BY_CATEGORY: Record<string, string[]> = {
  intro: [
    'title',
    'section-divider',
    'report-cover',
    'magazine-cover',
    'proposal-cover',
    'question-cover',
    'foreword',
    'programme-cover',
    'carousel-cover',
  ],
  agenda: [
    'agenda',
    'contents',
    'meeting-agenda',
    'objectives',
    'course-outline',
    'in-this-issue',
    'event-schedule',
  ],
  content: [
    'top-tips',
    'questions',
    'notice',
    'values',
    'idea-board',
    'tip-of-the-day',
    'explain-key-concepts',
    'explain-cheat-sheet',
    'explain-glossary',
    'explain-myths-facts',
    'explain-fact-file',
    'explain-lesson-summary',
  ],
  highlights: [
    'quote',
    'announcement',
    'did-you-know',
    'save-the-date',
    'motivational',
    'testimonials',
    'employee-spotlight',
    'shout-outs',
    'milestone',
    'countdown',
    'product-spotlight',
    'welcome',
  ],
  media: [
    'event',
    'poster',
    'gig-poster',
    'coming-soon',
    'exhibition',
    'travel-poster',
    'hiring',
    'big-sale',
    'behind-the-scenes',
    'giveaway',
  ],
  data: [
    'big-number',
    'key-stats',
    'chart-story',
    'facts-grid',
    'survey-results',
    'progress-report',
    'pictogram',
    'ranking',
    'kpi-dashboard',
    'trend-story',
    'market-share',
    'stat-mosaic',
  ],
  steps: [
    'process',
    'checklist',
    'cycle',
    'funnel',
    'staircase',
    'customer-journey',
    'decision-flow',
    'how-to',
    'explain-how-it-works',
  ],
  time: ['timeline', 'roadmap', 'project-plan'],
  design: [
    'certificate',
    'effort-impact',
    'spectrum',
    'venn',
    'org-chart',
    'explain-anatomy',
    'explain-formula',
  ],
  detail: [
    'comparison',
    'profile',
    'pros-cons',
    'before-after',
    'feature-matrix',
    'research-poster',
    'versus',
    'pricing-tiers',
    'swot',
    'scorecard',
    'three-options',
    'persona',
  ],
  closing: ['team', 'meet-the-speakers'],
};

describe('page layouts', () => {
  it('are the ninety-five of the spec, by category, each unique', () => {
    for (const c of PAGE_LAYOUT_CATEGORIES) {
      expect(
        PAGE_LAYOUTS.filter((l) => l.category === c.id).map((l) => l.id),
        c.id,
      ).toEqual(BY_CATEGORY[c.id]);
    }
    const ids = PAGE_LAYOUTS.map((l) => l.id);
    expect(ids).toHaveLength(95);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('each sit in one of the picker categories, every category used', () => {
    const ids = new Set(PAGE_LAYOUT_CATEGORIES.map((c) => c.id));
    for (const l of PAGE_LAYOUTS) expect(ids.has(l.category)).toBe(true);
    for (const c of PAGE_LAYOUT_CATEGORIES) {
      expect(PAGE_LAYOUTS.some((l) => l.category === c.id)).toBe(true);
    }
  });

  for (const size of PAGE_SIZE_IDS) {
    for (const orientation of PAGE_ORIENTATIONS) {
      const [page] = layOutPages([{ id: 'p', orientation, size }]);
      const m = pageMargin(page!);
      const box = {
        x: page!.rect.x + m,
        y: page!.rect.y + m,
        width: page!.rect.width - 2 * m,
        height: page!.rect.height - 2 * m,
      };
      for (const layout of PAGE_LAYOUTS) {
        it(`${layout.id} fits a ${size} ${orientation} page`, () => {
          const els = layout.build(box);
          expect(els.length).toBeGreaterThan(2);
          expect(new Set(els.map((e) => e.id)).size).toBe(els.length);
          // Arrows only ever join two of the layout's own elements.
          const ids = new Set(els.map((e) => e.id));
          for (const el of els) {
            if (el.type !== 'arrow') continue;
            for (const end of [el.from, el.to]) {
              expect(end.kind === 'pinned' && ids.has(end.elementId)).toBe(true);
            }
          }
          for (const b of boxes(els)) {
            // Rounded to whole px: a pixel of slack.
            expect(b.x).toBeGreaterThanOrEqual(box.x - 1);
            expect(b.y).toBeGreaterThanOrEqual(box.y - 1);
            expect(b.r).toBeLessThanOrEqual(box.x + box.width + 1);
            expect(b.b).toBeLessThanOrEqual(box.y + box.height + 1);
            expect(b.r - b.x).toBeGreaterThan(0);
            expect(b.b - b.y).toBeGreaterThan(0);
          }
        });
      }
    }
  }
});
