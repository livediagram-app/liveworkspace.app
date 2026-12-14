import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  shrinkTextToBox,
  type Element,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { kit } from './page-layout-kit';
import { dateTile } from './page-layout-tall-kit';
import { PAGE_LAYOUTS } from './page-layouts';
import { HISTORY, spread, wordsFit } from './page-layouts-set-time-2';
import { calendarMonth, calendarMonthOf } from './page-layouts-set-time-4';
import { ON_ACCENT } from './slide-layout-kit';
import { SLIDE_LAYOUTS } from './slide-layouts';

// docs/specs/007-editor/pages-mode.md "Time infographics" (Work Tracker 1746): the pages that show when things happen,
// at least six layouts, each a different job, none a slide's; each laid out for a tall page, a square and a landscape one.
const TIME = PAGE_LAYOUTS.filter((l) => l.category === 'time');
const IDS = [
  'timeline',
  'roadmap',
  'project-plan',
  'days-to-go',
  'key-dates',
  'month-calendar',
  'phases',
];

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

const texts = (els: Element[]) => els.filter((el): el is TextElement => el.type === 'text');
const overlap = (a: TextElement, b: TextElement) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 2 &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 2;
const build = (id: string, box: (typeof BOXES)[keyof typeof BOXES] = BOXES.a4) =>
  pageLayoutById(id as never).build(box);
const accents = (els: Element[]) =>
  els.filter((el): el is ShapeElement => el.type === 'shape' && el.colorPreset === 'bold');

// The clock pinned: Month Calendar draws the coming month (13 December 2026: January 2027).
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 13, 12));
});
afterAll(() => {
  vi.useRealTimers();
});

describe('the Time infographic layouts', () => {
  it('show when with seven layouts, each a different job, none shared with slides', () => {
    expect(TIME.map((l) => l.id)).toEqual(IDS);
    expect(new Set(TIME.map((l) => l.label)).size).toBe(TIME.length);
    const slideBuilds = new Set(SLIDE_LAYOUTS.map((l) => l.build));
    for (const l of TIME) expect(slideBuilds.has(l.build), l.id).toBe(false);
  });

  it('say when to use each, when not to and what to fill in, in one tight line', () => {
    for (const l of TIME) {
      expect(l.whenToUse, l.id).toMatch(/\bNot\b/);
      expect(l.whenToUse, l.id).toMatch(/\bFill\b/);
      expect(l.whenToUse.length, l.id).toBeLessThanOrEqual(100);
    }
  });

  for (const [shape, box] of Object.entries(BOXES)) {
    it(`keeps every part inside the page on ${shape}, no words over others, every text fitting its box`, () => {
      for (const id of IDS) {
        const els = build(id, box);
        expect(texts(els).length, id).toBeGreaterThan(5);
        for (const el of els) {
          if (el.type === 'arrow') continue;
          expect(el.x, `${id} ${el.id}`).toBeGreaterThanOrEqual(box.x - 1);
          expect(el.y, `${id} ${el.id}`).toBeGreaterThanOrEqual(box.y - 1);
          expect(el.x + el.width, `${id} ${el.id}`).toBeLessThanOrEqual(box.x + box.width + 1);
          expect(el.y + el.height, `${id} ${el.id}`).toBeLessThanOrEqual(box.y + box.height + 1);
        }
        const ts = texts(els);
        for (const t of ts) expect(shrinkTextToBox(t), `${id} "${t.label}"`).toBe(t);
        for (let i = 0; i < ts.length; i += 1) {
          for (let j = i + 1; j < ts.length; j += 1) {
            // A header line's two kickers share its band; a date tile's words sit inside its tile.
            if (ts[i]!.textCase === 'upper' && ts[j]!.textCase === 'upper') continue;
            if (ts[i]!.textAlignX === 'center' && ts[j]!.textAlignX === 'center') continue;
            expect(overlap(ts[i]!, ts[j]!), `${id}: "${ts[i]!.label}" / "${ts[j]!.label}"`).toBe(
              false,
            );
          }
        }
      }
    });
  }

  it('mark the one thing in the accent: the latest year, Now, the late work, the next gate, the next date, the big day, the current phase', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      expect(accents(build('timeline', box)), 'timeline').toHaveLength(1);
      expect(accents(build('roadmap', box)).map((el) => el.label)).toEqual(['NOW']);
      // The late workstream's pill, and the opening's diamond.
      const plan = build('project-plan', box);
      expect(accents(plan).map((el) => el.label || el.shape)).toEqual(['1 week late', 'diamond']);
      expect(accents(build('days-to-go', box)).map((el) => el.label)).toEqual(['1 May']);
      expect(accents(build('key-dates', box))).toHaveLength(1);
      expect(accents(build('month-calendar', box))).toHaveLength(1);
      expect(accents(build('phases', box))).toHaveLength(1);
    }
  });

  it('set the words on the accent in near white, so they read on a dark page too', () => {
    const near = (id: string) =>
      texts(build(id))
        .filter((t) => t.textColor === ON_ACCENT)
        .map((t) => t.label);
    expect(near('key-dates')).toEqual(['WED', '10', 'FEB']);
    // The coming month's big day: the third Saturday of January 2027.
    expect(near('month-calendar')).toEqual(['16']);
    expect(near('phases')).toEqual(['Phase 3', 'Build']);
    // No other text carries a colour of its own: the theme inks it, light or dark.
    for (const id of IDS) {
      for (const t of texts(build(id))) {
        if (t.textColor) expect(t.textColor, `${id} "${t.label}"`).toBe(ON_ACCENT);
      }
    }
  });

  it('draws today and the opening on the plan, and today’s pill under the rows', () => {
    for (const box of [BOXES.a4, BOXES.square, BOXES.landscape]) {
      const els = build('project-plan', box);
      const bars = els.filter((el) => el.type === 'shape' && el.shape === 'progress-bar');
      expect(bars.map((b) => (b as ShapeElement).progress)).toEqual([100, 45, 60, 50, 10]);
      expect(els.find((el) => el.type === 'shape' && el.label === 'TODAY')).toBeDefined();
    }
  });

  it('builds its date tile solid in the accent or tinted', () => {
    const k = kit(BOXES.a4);
    const [solid, ...words] = dateTile(k, 0, 0, 80, ['SAT', '21', 'JUNE']);
    expect(solid).toMatchObject({ colorPreset: 'bold' });
    expect(words.map((w) => (w as TextElement).textColor)).toEqual([
      ON_ACCENT,
      ON_ACCENT,
      ON_ACCENT,
    ]);
    const [tint, ...inked] = dateTile(k, 0, 0, 80, ['MON', '4', 'JAN'], 'tint');
    expect(tint).toMatchObject({ colorPreset: 'soft' });
    expect(inked.map((w) => (w as TextElement).textColor)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('spreads rows over the room left, never closer than their least gap', () => {
    expect(spread(103, 70, 3, 4)).toBe(14);
    expect(spread(100, 120, 3, 4)).toBe(4);
    expect(spread(100, 70, 0, 4)).toBe(4);
  });

  it('sets a phase’s name no larger than its longest word fits its block', () => {
    const k = kit(BOXES.square);
    const name = (w: number) =>
      k.text(0, 0, w, 60, 'Consultation', { textSize: 'lg', textScale: 2, textBold: true });
    expect(wordsFit(name(600))).toBe(true);
    expect(wordsFit(name(100))).toBe(false);
    for (const box of Object.values(BOXES)) {
      for (const t of texts(build('phases', box)))
        expect(wordsFit(t), `${box.width}x${box.height} ${t.label}`).toBe(true);
    }
  });

  it('keep the same texts on every tall page, so words written for one fit another; a square drops at most a few', () => {
    const labels = (id: string, box: (typeof BOXES)[keyof typeof BOXES]) =>
      build(id, box).flatMap((el) => ('label' in el && el.label ? [el.label] : []));
    for (const id of IDS) {
      const a4 = labels(id, BOXES.a4);
      for (const box of [BOXES.letter, BOXES.post, BOXES.story])
        expect(labels(id, box), id).toEqual(a4);
      for (const box of [BOXES.square, BOXES.landscape]) {
        // A landscape Timeline adds the one figure its left column sums the story up with.
        const some = labels(id, box).filter((l) => !HISTORY.figure.includes(l as never));
        expect(a4, id).toEqual(expect.arrayContaining(some));
        expect(some.length, id).toBeGreaterThanOrEqual(a4.length - 7);
      }
    }
  });
});

describe('Key Dates names', () => {
  // The editor check (Work Tracker 1746): on a square a longer name took two lines in room for one.
  it('have room for two lines on every page, clear of the line under them', () => {
    for (const box of Object.values(BOXES)) {
      const ts = texts(build('key-dates', box));
      for (const [, , , event] of [
        ['', '', '', 'Term starts'],
        ['', '', '', 'Parents’ evening'],
      ]) {
        const name = ts.find((t) => t.label === event)!;
        const two = { ...name, label: 'Parents’\nevening' };
        expect(shrinkTextToBox(two), `${box.width}x${box.height} ${event}`).toBe(two);
        const under = ts.find((t) => t !== name && t.x === name.x && t.y > name.y)!;
        expect(under.y).toBeGreaterThanOrEqual(name.y + name.height);
      }
    }
  });
});

describe('Month Calendar', () => {
  const grid = (els: Element[]) => {
    const ts = texts(els);
    const mon = ts.find((t) => t.label === 'MON')!;
    const sun = ts.find((t) => t.label === 'SUN')!;
    const cw = (sun.x - mon.x) / 6;
    const numbers = ts.filter((t) => /^\d{1,2}$/.test(t.label ?? '') && t.y > mon.y);
    return { numbers, col: (t: TextElement) => Math.round((t.x - mon.x) / cw) };
  };
  const words = (title: string, dates: string[] = []) => {
    const body: string[] = [
      'Ashby Library',
      'What’s on',
      'MON',
      'TUE',
      'WED',
      'THU',
      'FRI',
      'SAT',
      'SUN',
    ];
    dates.forEach((d) => body.push(d, 'An event', 'All day'));
    return { title, body };
  };
  const drawn = (box: (typeof BOXES)[keyof typeof BOXES], w?: ReturnType<typeof words>) =>
    pageLayoutById('month-calendar').build({ ...box, ...(w ? { words: w } : {}) });

  it('placed by hand, draws the coming month, its events on their weekdays', () => {
    const els = drawn(BOXES.a4);
    const labels = texts(els).map((t) => t.label);
    expect(labels).toContain('January at the library');
    expect(labels).toContain('What’s on in January');
    // 1 January 2027 is a Friday; the first Saturday is the 2nd.
    const { numbers, col } = grid(els);
    expect(numbers).toHaveLength(31);
    expect(col(numbers[0]!)).toBe(4);
    expect(labels).toContain('Sat 2');
    expect(labels).toContain('Wed 13');
    vi.setSystemTime(new Date(2027, 11, 20));
    expect(texts(drawn(BOXES.a4)).map((t) => t.label)).toContain('January at the library');
    expect(calendarMonthOf(undefined, new Date(2027, 11, 20))).toEqual({ year: 2028, month: 0 });
    vi.setSystemTime(new Date(2026, 11, 13, 12));
  });

  const MONTHS = [
    // February in a leap year: 29 days from a Tuesday.
    { title: 'February 2028 at the library', days: 29, first: 1, weeks: 5 },
    // A 31-day month from a Sunday, in six rows.
    { title: 'Talks in March 2026', days: 31, first: 6, weeks: 6 },
    // Named with no year: its next turn (June 2027), from a Tuesday.
    { title: 'Jun at the library', days: 30, first: 1, weeks: 5 },
  ];
  for (const m of MONTHS) {
    it(`"${m.title}" starts on its weekday, holds its days and fits every page`, () => {
      for (const [shape, box] of Object.entries(BOXES)) {
        const els = drawn(box, words(m.title, ['Sat 5', 'Wed 9', 'Sat 12', 'Sat 31', 'Sun 40']));
        const { numbers, col } = grid(els);
        expect(
          numbers.map((t) => t.label),
          shape,
        ).toEqual(Array.from({ length: m.days }, (_, i) => String(i + 1)));
        expect(col(numbers[0]!), shape).toBe(m.first);
        expect(new Set(numbers.map((t) => t.y)).size, shape).toBe(m.weeks);
        for (const el of els) {
          if (el.type === 'arrow') continue;
          expect(
            el.y + el.height,
            `${shape} ${'label' in el ? el.label : el.id}`,
          ).toBeLessThanOrEqual(box.y + box.height + 1);
          expect(el.x + el.width, shape).toBeLessThanOrEqual(box.x + box.width + 1);
        }
        for (const t of texts(els)) expect(shrinkTextToBox(t), `${shape} "${t.label}"`).toBe(t);
        // One accent day, on a real date.
        const accent = accents(els);
        expect(accent, shape).toHaveLength(1);
      }
    });
  }

  it('tints the days the words date, in range, and keeps the big day on one of them', () => {
    const m = calendarMonth(
      words('February 2027', ['Sat 6', 'Wed 10', 'Sat 30', 'Sat 20', 'Sat 27']),
      new Date(),
    );
    expect(m.days).toBe(28);
    // "Sat 30" is not a date in February: that event keeps its sample day.
    expect(m.events.map((e) => e.day)).toEqual([6, 10, 13, 20, 27]);
    expect(m.big).toBe(20);
    expect(m.events.every((e) => e.day >= 1 && e.day <= m.days)).toBe(true);
  });

  it('reads a date written as an ordinal ("Tue 14th") as that day', () => {
    const m = calendarMonth(
      words('February 2027', ['Sat 6th', 'Wed 3rd', 'Mon 1st', 'Tue 2nd', 'Sat 27th']),
      new Date(),
    );
    expect(m.events.map((e) => e.day).sort((a, b) => a - b)).toEqual([1, 2, 3, 6, 27]);
  });

  it('reads a month written short or long, with or without its year', () => {
    const now = new Date(2026, 11, 13);
    expect(calendarMonthOf({ title: 'Sept at the club' }, now)).toEqual({ year: 2027, month: 8 });
    expect(calendarMonthOf({ body: ['Club', 'What’s on in December'] }, now)).toEqual({
      year: 2026,
      month: 11,
    });
    expect(calendarMonthOf({ subtitle: 'All of May 2031' }, now)).toEqual({ year: 2031, month: 4 });
    expect(calendarMonthOf({ title: 'Our busy month' }, now)).toEqual({ year: 2027, month: 0 });
  });
});
