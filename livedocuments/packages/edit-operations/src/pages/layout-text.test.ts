import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it, vi } from 'vitest';
import type { PageChange } from '@livedocuments/api-schema';
import { slotsInWords } from '@liveworkspace/edit-operations/layout-slots';
import {
  createShape,
  createText,
  shrinkTextToBox,
  textLinesAt,
  type Element,
  type TextElement,
  type PageKind,
  type Tab,
} from '@livedocuments/document';
import { figureTextScale, layoutCatalogueFor } from '@livedocuments/templates';
import { applyPageChanges } from './page-changes';
import { layoutTextOf } from './layout-text';
import { pageSummaries, pagesTextsLeftOut } from './summary';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

// docs/specs/024-agents/pages-for-agents.md "Text slots" and "A laid-out page's texts".

const counter = (prefix: string) => {
  let n = 0;
  return () => `${prefix}-${++n}`;
};
const ids = () => ({ page: counter('pg'), flow: counter('art') });
const fresh = (): Tab => ({ id: 't', name: 'T', elements: [] });

const run = (tab: Tab, changes: PageChange[]) => {
  const out = applyPageChanges(tab, changes, ids());
  if ('refusal' in out) throw new Error(`${out.refusal.code}: ${out.refusal.message}`);
  return out;
};
const labelOf = (tab: Tab, id: string) =>
  (tab.elements.find((el) => el.id === id) as { label?: string } | undefined)?.label;
const slotIds = (laid: Map<string, { id: string; slot: string | null }[]>, slot: string) =>
  [...laid.values()][0]!
    .filter((s) => s.slot === slot || s.slot?.startsWith(`${slot}[`))
    .map((s) => s.id);

describe('the layout slots table', () => {
  // Month Calendar draws the coming month, its days as figures: the clock pinned (June 2027 coming), the table holds.
  // Pinned as the suite is collected, since the table is built then.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2027, 4, 15, 12));
  afterAll(() => {
    vi.useRealTimers();
  });
  // The table assistants read (docs/specs/024-agents/layout-slots.md) against the slots each layout builds: a layout
  // whose texts change shows here. UPDATE_LAYOUT_SLOTS=1 writes the table afresh.
  const file = fileURLToPath(
    new URL('../../../../docs/specs/024-agents/layout-slots.md', import.meta.url),
  );
  const section = (kind: Exclude<PageKind, 'article' | 'flashcard'>, heading: string) => [
    `## ${heading}`,
    '',
    '| Layout | Name | Slots |',
    '| --- | --- | --- |',
    ...layoutCatalogueFor(kind).layouts.map((layout) => {
      const { laid } = run(fresh(), [{ op: 'add', kind, layout: layout.id }]);
      return `| \`${layout.id}\` | ${layout.label} | ${slotsInWords([...laid.values()][0]!)} |`;
    }),
    '',
  ];
  const table = [
    '# Layout text slots',
    '',
    'The text slots of every slide and infographic layout, as [Pages for agents](pages-for-agents.md) "Text slots"',
    'reads them from the layout as built: `title`, `subtitle`, `bullets` and `body`, with how many items each list',
    'holds; `figures` are its numbers, times and prices. A stat row, a process, a checklist and a timeline count their',
    'own words in that order (a stat’s value a figure, its caption a body text), and `table` is the layout’s first',
    'table, written row by row. This table is written by, and checked',
    'against the layouts by, `packages/edit-operations/src/pages/layout-text.test.ts` (`UPDATE_LAYOUT_SLOTS=1`',
    'rewrites it; prettier then lines up its columns).',
    '',
    ...section('slide', 'Slides'),
    ...section('infographic', 'Infographics'),
  ].join('\n');

  // A table row as its cells, whatever padding the formatter gives the columns.
  const rows = (md: string) =>
    md
      .split('\n')
      .filter((line) => line.startsWith('| `'))
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim())
          .join(' | '),
      );

  it('lists every layout with the slots it builds', () => {
    if (process.env.UPDATE_LAYOUT_SLOTS) writeFileSync(file, table);
    expect(rows(readFileSync(file, 'utf8'))).toEqual(rows(table));
  });
});

describe('a layout written by slot', () => {
  it('writes the headline and bullets, drops the bullets left over with their dots, and says so', () => {
    const before = run(fresh(), [{ op: 'add', kind: 'slide', layout: 'slide-key-points' }]);
    const out = run(fresh(), [
      {
        op: 'add',
        kind: 'slide',
        layout: 'slide-key-points',
        text: { title: 'Why now', bullets: ['Costs fell', 'Demand rose', 'Rivals left'] },
      },
    ]);
    const [title] = slotIds(out.laid, 'title');
    expect(labelOf(out.tab, title!)).toBe('Why now');
    expect(slotIds(out.laid, 'bullets').map((id) => labelOf(out.tab, id))).toEqual([
      'Costs fell',
      'Demand rose',
      'Rivals left',
    ]);
    // One line and its dot gone.
    expect(out.tab.elements).toHaveLength(before.tab.elements.length - 2);
    expect(out.lines).toContain("Page 1: Removed the layout's 1 unused bullet.");
  });

  it('refits a kit headline to longer words, never past the layout’s own size', () => {
    // A layout's ids are fresh each time it is built: the headline is found by its slot.
    const headline = (text?: { title: string }) => {
      const out = run(fresh(), [
        { op: 'add', kind: 'slide', layout: 'slide-cover', ...(text ? { text } : {}) },
      ]);
      const [id] = slotIds(out.laid, 'title');
      return (out.tab.elements.find((el) => el.id === id) as { textScale: number }).textScale;
    };
    const own = headline();
    expect(
      headline({ title: 'A headline a good deal longer than the sample one the layout came with' }),
    ).toBeLessThan(own);
    expect(headline({ title: 'Hi' })).toBe(own);
  });

  it('keeps a body text’s sample when fewer are given, and says which way to change it', () => {
    const out = run(fresh(), [
      { op: 'add', kind: 'slide', layout: 'slide-objectives', text: { body: ['First goal'] } },
    ]);
    const body = slotIds(out.laid, 'body');
    expect(labelOf(out.tab, body[0]!)).toBe('First goal');
    expect(
      out.lines.some((l) => l.startsWith("Page 1: 6 body texts keep the layout's sample")),
    ).toBe(true);
  });

  it('writes a labelled box’s words as they are, its box and type kept', () => {
    const box = { ...createShape('square', 0, 200), id: 'b', label: 'Step one' } as Element;
    const title = {
      ...createText(0, 0),
      id: 'h',
      label: 'Plan the launch',
      textSize: 'lg',
    } as Element;
    const out = layoutTextOf([title, box], { subtitle: 'Book the venue for the whole team' });
    const written = out.elements.find((el) => el.id === 'b')!;
    expect(written).toEqual({ ...box, label: 'Book the venue for the whole team' });
  });

  it('writes a stat slide’s big numbers by their own slot', () => {
    const out = run(fresh(), [
      {
        op: 'add',
        kind: 'slide',
        layout: 'slide-three-numbers',
        text: { title: 'Traction', figures: ['120k', '4.9', '18m'] },
      },
    ]);
    expect(slotIds(out.laid, 'figures').map((id) => labelOf(out.tab, id))).toEqual([
      '120k',
      '4.9',
      '18m',
    ]);
  });

  it('shrinks a one-word figure longer than the sample to the box’s width, and leaves one that fits', () => {
    // A figure of one word never wraps by line count, but the canvas breaks it between its characters (Work Tracker
    // 1731): £12.4m in Big Number's box on a 4:3 slide drew as "£12.4" over "m".
    const figure = (figures?: string[]) => {
      const out = run(fresh(), [
        {
          op: 'add',
          kind: 'slide',
          size: 'slide-classic',
          layout: 'slide-hero-number',
          ...(figures ? { text: { figures } } : {}),
        },
      ]);
      const [id] = slotIds(out.laid, 'figures');
      return out.tab.elements.find((el) => el.id === id) as TextElement & { textScale: number };
    };
    const own = figure();
    const longer = figure(['£12.4m']);
    expect(longer.textScale).toBeLessThan(own.textScale);
    expect(longer.textScale).toBeLessThanOrEqual(figureTextScale(longer.width, '£12.4m'));
    expect(figure(['£9m']).textScale).toBe(own.textScale);
    // Words of more than one wrap by line count as any text does: the figure's box is one line tall, so they shrink.
    const words = figure(['1 in 4']);
    expect(words.textScale).toBeLessThan(own.textScale);
    expect(textLinesAt(words, words.textScale)).toBe(1);
  });

  it('shrinks longer words until they really fit, where rounding the type would bring them back over', () => {
    // Work Tracker 1745: "12 months" in Cycle's middle on a 4:5 post stepped to a scale that fits, then rounded back up
    // to one that wraps. shrinkTextToBox now rounds down (Work Tracker 1771), so the check a text fits its box passes.
    const middle = (size: 'a4' | 'social', body: string[]) => {
      const out = run(fresh(), [
        { op: 'add', kind: 'infographic', size, layout: 'cycle', text: { body } },
      ]);
      const [id] = slotIds(out.laid, 'body[2]');
      return out.tab.elements.find((el) => el.id === id) as TextElement & { textScale: number };
    };
    const sample = ['Brightpath Software · How we work', 'Team handbook'];
    for (const size of ['a4', 'social'] as const) {
      const own = middle(size, sample);
      const longer = middle(size, [...sample, '12 months']);
      expect(longer.label).toBe('12 months');
      expect(longer.textScale, size).toBeLessThan(own.textScale);
      expect(shrinkTextToBox(longer), size).toBe(longer);
    }
    // A box where the step lands just under a hundredth that wraps (0.68 rounded up): the hundredth below.
    const middle0 = {
      ...createText(0, 0),
      id: 'm',
      label: '2 weeks',
      textSize: 'lg',
      textBold: true,
      textScale: 1.13,
      width: 144,
      height: 48,
    } as TextElement;
    const head = {
      ...createText(0, -200),
      id: 'h',
      label: 'Our sprint loop',
      textSize: 'lg',
      textScale: 2,
    } as Element;
    const filled = layoutTextOf([head, middle0], {
      title: 'Our sprint loop',
      subtitle: '12 months',
      body: ['12 months'],
    }).elements.find((el) => el.id === 'm') as TextElement;
    expect(filled.label).toBe('12 months');
    expect(filled.textScale).toBeLessThan(0.68);
    expect(shrinkTextToBox(filled)).toBe(filled);
    // Words that fit at no size the floor allows keep the floor's size: no step below it.
    const long =
      'A very long stretch of words that no single line in the ring could ever hold at any size at all';
    const floor = middle('social', [...sample, long]);
    const built = middle('social', sample);
    expect(floor.textScale).toBe(shrinkTextToBox({ ...built, label: long }).textScale);
  });

  it('keeps a long step name or question close to its fellows’ size, with room for it to wrap', () => {
    // Work Tracker 1745: a Process step's name and a Decision Flow question had room for the sample's lines only, so a
    // longer one written in shrank to half or 70% of the rest; now two and three lines hold them at 80% or more.
    const scales = (layout: string, body: string[], slots: string[]) => {
      const out = run(fresh(), [
        { op: 'add', kind: 'infographic', size: 'a4', layout, text: { body } },
      ]);
      return slots.map((slot) => {
        const [id] = slotIds(out.laid, slot);
        const el = out.tab.elements.find((e) => e.id === id) as TextElement & { textScale: number };
        expect(shrinkTextToBox(el), slot).toBe(el);
        return el.textScale;
      });
    };
    const head = ['Hartley Council · Planning', 'Householder applications'];
    const [long, other] = scales(
      'process',
      [
        ...head,
        'Apply online',
        'Day 1',
        'Send your plans.',
        'We check your application is complete and valid',
      ],
      ['body[5]', 'body[2]'],
    );
    // Two lines at the estimate's measure (more cautious than the canvas's) hold it a step smaller, not half.
    expect(long).toBeGreaterThanOrEqual(other! * 0.8);
    const question =
      'Is it paper, card, a food tin, a drinks can, a glass jar or bottle, or a plastic bottle or tub?';
    expect(question.length).toBeGreaterThanOrEqual(95);
    const [asked, first] = scales(
      'decision-flow',
      [
        'Hartley Council · Recycling',
        'Kitchen guide',
        'Is it clean and dry?',
        'Rinse it first.',
        question,
      ],
      ['body[4]', 'body[2]'],
    );
    // Four lines at the estimate's measure; three hold it a step smaller (the canvas's own measure sets it narrower).
    expect(asked).toBeGreaterThanOrEqual(first! * 0.8);
  });

  it('keeps The Change’s before and after at the layout’s size, and at one size, whatever is written in', () => {
    // Work Tracker 1731: each side's box holds five characters at full size, so real figures keep it; when one must
    // shrink, both do.
    for (const size of ['slide', 'slide-classic'] as const) {
      const sides = (figures?: string[]) => {
        const out = run(fresh(), [
          {
            op: 'add',
            kind: 'slide',
            size,
            layout: 'slide-change',
            ...(figures ? { text: { figures } } : {}),
          },
        ]);
        return slotIds(out.laid, 'figures')
          .map((id) => out.tab.elements.find((el) => el.id === id))
          .filter((el): el is TextElement & { textScale: number } => el?.type === 'text');
      };
      const [own] = sides();
      for (const [before, after] of [
        ['11', '3'],
        ['£1.2m', '£300k'],
        ['120', '45'],
      ] as const) {
        const [b, a] = sides([before, '→', after]);
        expect(b!.label, size).toBe(before);
        expect(a!.label, size).toBe(after);
        expect(b!.textScale, `${size} ${before}`).toBe(own!.textScale);
        expect(a!.textScale, `${size} ${after}`).toBe(own!.textScale);
      }
      // Longer ones shrink to one line, both sides together.
      const [b, a] = sides(['9 days', '→', '2']);
      expect(b!.textScale, size).toBeLessThan(own!.textScale);
      expect(textLinesAt(b!, b!.textScale), size).toBe(1);
      expect(a!.textScale, size).toBe(b!.textScale);
    }
  });

  it('writes a layout change by slot too, the last layout of a page the one answered', () => {
    const tab = run(fresh(), [{ op: 'add', kind: 'slide', layout: 'slide-key-points' }]).tab;
    const out = run(tab, [
      { op: 'layout', page: 1, layout: 'slide-key-points' },
      {
        op: 'layout',
        page: 1,
        layout: 'slide-key-idea',
        text: { title: 'Thank you', subtitle: 'Questions?' },
      },
    ]);
    expect(slotsInWords([...out.laid.values()][0]!)).toBe('title, subtitle, body ×5');
    const [subtitle] = slotIds(out.laid, 'subtitle');
    expect(labelOf(out.tab, subtitle!)).toBe('Questions?');
  });

  it('refuses text with no layout to fill', () => {
    const out = applyPageChanges(
      fresh(),
      [{ op: 'add', kind: 'slide', text: { title: 'Alone' } }],
      ids(),
    );
    expect(out).toMatchObject({ refusal: { code: 'invalid_value' } });
  });

  it('answers no texts for a page the call laid out and then deleted', () => {
    const tab = run(fresh(), [{ op: 'add', kind: 'slide', layout: 'slide-cover' }]).tab;
    const out = run(tab, [
      { op: 'add', kind: 'slide', layout: 'slide-key-points' },
      { op: 'delete', page: 2 },
    ]);
    expect(out.laid.size).toBe(0);
  });
});

describe('the answer’s texts', () => {
  it('lists each laid-out page’s texts with the refs the views print', () => {
    const tab = run(fresh(), [{ op: 'add', kind: 'slide', layout: 'slide-cover' }]).tab;
    const out = run(tab, [
      { op: 'add', kind: 'slide', layout: 'slide-key-points', text: { title: 'Why now' } },
    ]);
    const [first, second] = pageSummaries(out.tab, out.laid);
    expect(first!.texts).toBeUndefined();
    expect(second!.texts!.find((t) => t.slot === 'title')).toMatchObject({ text: 'Why now' });
    expect(second!.texts!.every((t) => typeof t.ref === 'string' && t.ref.length >= 4)).toBe(true);
    expect(pagesTextsLeftOut([first!, second!], out.laid)).toBe(null);
  });

  it('answers fifty pages of the fullest layout well inside the tool result’s 150,000 characters', () => {
    const fullest = layoutCatalogueFor('infographic')
      .layouts.map((l) => ({
        id: l.id,
        n: (
          run(fresh(), [{ op: 'add', kind: 'infographic', layout: l.id }])
            .laid.values()
            .next().value ?? []
        ).length,
      }))
      .sort((a, b) => b.n - a.n)[0]!;
    expect(fullest.n).toBeGreaterThanOrEqual(30);
    for (const pages of [40, 50]) {
      const started = cpuNowMs();
      const out = run(
        fresh(),
        Array.from({ length: pages }, (): PageChange => ({
          op: 'add',
          kind: 'infographic',
          layout: fullest.id,
        })),
      );
      const summaries = pageSummaries(out.tab, out.laid);
      const leftOut = pagesTextsLeftOut(summaries, out.laid);
      const answer = JSON.stringify({
        lines: leftOut ? [...out.lines, leftOut] : out.lines,
        pages: summaries,
      });
      // Measured 52 ms (40 pages, 69,898 characters) and 57 ms (50 pages, 72,678) at load average 6; held at
      // 3,000 ms for CI under load.
      expect(cpuNowMs() - started, `${pages} pages`).toBeLessThan(cpuBudgetMs(3000));
      expect(answer.length, `${pages} pages`).toBeLessThan(150_000);
      if (pages === 50) expect(leftOut).toMatch(/^Texts of pages \d+-50 are left out/);
    }
  });
});
