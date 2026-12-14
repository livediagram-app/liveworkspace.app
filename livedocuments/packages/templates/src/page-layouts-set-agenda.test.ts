import { describe, expect, it } from 'vitest';
import type { Element } from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { PAGE_LAYOUTS } from './page-layouts';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Layouts", Agenda (Work Tracker 1740): the pages that say what is coming, at least
// six, each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const AGENDA = PAGE_LAYOUTS.filter((l) => l.category === 'agenda');

// Content boxes (the page less its margins) of the shapes an infographic page offers: A4, Letter, a 4:5 post, a story,
// a square and A4 turned landscape.
const BOXES = {
  a4: { x: 56, y: 56, width: 682, height: 1011, bleed: 56 },
  letter: { x: 57, y: 57, width: 702, height: 942, bleed: 57 },
  post: { x: 76, y: 76, width: 929, height: 1199, bleed: 76 },
  story: { x: 76, y: 76, width: 929, height: 1769, bleed: 76 },
  square: { x: 76, y: 76, width: 929, height: 929, bleed: 76 },
  landscape: { x: 56, y: 56, width: 1011, height: 682, bleed: 56 },
};

const texts = (els: Element[]) =>
  els.filter((el): el is Extract<Element, { type: 'text' }> => el.type === 'text');
const biggest = (id: string) =>
  texts(pageLayoutById(id as never).build(BOXES.a4)).reduce((a, b) =>
    (b.textScale ?? 0) > (a.textScale ?? 0) ? b : a,
  ).label;
const accents = (els: Element[]) =>
  els.filter((el) => el.type === 'shape' && el.colorPreset === 'bold');

describe('the Agenda infographic layouts', () => {
  it('say what is coming with seven layouts, each a different job, none shared with slides', () => {
    expect(AGENDA.map((l) => l.id)).toEqual([
      'agenda',
      'contents',
      'meeting-agenda',
      'objectives',
      'course-outline',
      'in-this-issue',
      'event-schedule',
    ]);
    expect(new Set(AGENDA.map((l) => l.label)).size).toBe(AGENDA.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of AGENDA) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in', () => {
    for (const l of AGENDA) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
    }
  });

  it('remove the Workshop and Webinar flyers that scored under 8', () => {
    for (const gone of ['workshop', 'webinar']) {
      expect(pageLayoutById(gone as never), gone).toBeUndefined();
    }
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part of each inside the page on ${shape}`, () => {
      for (const l of AGENDA) {
        const els = l.build(box);
        expect(texts(els).length, l.id).toBeGreaterThan(5);
        for (const el of els) {
          if (el.type === 'arrow') continue;
          expect(el.x, `${l.id} ${el.id}`).toBeGreaterThanOrEqual(box.x - 1);
          expect(el.y, `${l.id} ${el.id}`).toBeGreaterThanOrEqual(box.y - 1);
          expect(el.x + el.width, `${l.id} ${el.id}`).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(el.y + el.height, `${l.id} ${el.id}`).toBeLessThanOrEqual(box.y + box.height + 1);
        }
      }
    });
  }

  it('set the words beside the list on a landscape page, where a tall page stacks them', () => {
    for (const l of AGENDA.filter((x) => x.id !== 'event-schedule')) {
      const at = (box: (typeof BOXES)[keyof typeof BOXES]) => {
        const lead = texts(l.build(box)).reduce((x, y) =>
          (y.textScale ?? 0) > (x.textScale ?? 0) ? y : x,
        );
        return lead.width / box.width;
      };
      expect(at(BOXES.landscape), l.id).toBeLessThan(at(BOXES.a4) * 0.75);
    }
  });

  it('lead each with its own one thing', () => {
    expect(biggest('agenda')).toBe('Thursday, hour by hour');
    expect(biggest('contents')).toBe('Contents');
    expect(biggest('meeting-agenda')).toBe('Decide which onboarding bet we fund in Q1');
    expect(biggest('objectives')).toBe('By the end of this workshop you will be able to');
    expect(biggest('course-outline')).toBe('Product research in six weeks');
    expect(biggest('in-this-issue')).toBe('The night shift that rebuilt our warehouse');
    expect(biggest('event-schedule')).toBe('Pick your sessions');
  });

  it('mark one thing in the accent: the keynote, where to start, the decision, the last week', () => {
    // The running order's keynote dot, the contents' first chapter to read, the meeting's decision (its time block and
    // its pill), the course's last week, each outcome's tick.
    expect(accents(pageLayoutById('agenda').build(BOXES.a4))).toHaveLength(1);
    expect(accents(pageLayoutById('contents').build(BOXES.a4))).toHaveLength(1);
    expect(accents(pageLayoutById('meeting-agenda').build(BOXES.a4))).toHaveLength(2);
    expect(accents(pageLayoutById('meeting-agenda').build(BOXES.square))).toHaveLength(2);
    expect(accents(pageLayoutById('course-outline').build(BOXES.a4))).toHaveLength(1);
    expect(accents(pageLayoutById('objectives').build(BOXES.a4))).toHaveLength(3);
  });

  it('keep the conference schedule a table an author edits, the main room picked out', () => {
    const els = pageLayoutById('event-schedule').build(BOXES.a4);
    const table = els.find((el) => el.type === 'table');
    expect(table?.type).toBe('table');
    if (table?.type !== 'table') return;
    expect(table.cells[0]).toEqual(['Time', 'Main hall', 'Studio 2', 'Workshop room']);
    expect(table.cells).toHaveLength(6);
    expect(table.tableRules).toBe('rows');
    expect(table.highlightColumn).toBe(1);
  });

  it('keep the same texts on every tall page, so words written for one fit another; a square drops at most a few', () => {
    const labels = (id: string, box: (typeof BOXES)[keyof typeof BOXES]) =>
      pageLayoutById(id as never)
        .build(box)
        .flatMap((el) => ('label' in el && el.label ? [el.label] : []));
    for (const l of AGENDA) {
      const a4 = labels(l.id, BOXES.a4);
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(l.id, box), l.id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        const some = labels(l.id, box);
        expect(a4, l.id).toEqual(expect.arrayContaining(some));
        expect(some.length, l.id).toBeGreaterThanOrEqual(a4.length - 6);
      }
    }
  });
});
