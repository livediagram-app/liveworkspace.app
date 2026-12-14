import { describe, expect, it } from 'vitest';
import { draftCatalogue, HEADING_MAX, SLOT_TEXT_MAX, type CatalogueEntry } from './page-draft-asks';
import { fillLayoutRequest, readLayoutFill } from './page-draft-fill';

// docs/specs/007-editor/describe-a-page.md "Every kind" and "Cards written whole": the words for a laid-out page, each
// loose slot by its name and each card as one object, read back as data into the layout's own slots.
const userText = (r: { messages: { content: unknown }[] }) => String(r.messages[0]!.content);
const entry = (kind: 'slide' | 'infographic', id: string): CatalogueEntry =>
  draftCatalogue(kind).find((l) => l.id === id)!;
const agenda = () => entry('slide', 'slide-agenda');
// Cards of a figure and its caption: the Report Cover's year over its title and its three figures (Facts Grid left the
// catalogue, Work Tracker 1744). A stat row: the Persona's. Priced plans, each a name over its price: Pricing Plans
// (both rebuilt in Work Tracker 1748).
const facts = () => entry('infographic', 'report-cover');
const stats = () => entry('infographic', 'persona');
const plans = () => entry('infographic', 'pricing-tiers');
const tabled = () =>
  draftCatalogue('infographic').find((l) => l.samples.some((s) => s.slot === 'table'))!;

describe('the ask', () => {
  it('lists a layout’s slots with their roles and samples, and the shape to answer in', () => {
    const r = fillLayoutRequest('slide', agenda(), 'Offsite agenda');
    const text = userText(r);
    for (const s of agenda().samples) expect(text).toContain(`${s.slot}`);
    expect(r.system).toContain(`"${agenda().label}"`);
    expect(r.system).toContain('whatever its name');
    expect(text).toContain('"title": "..."');
    // No cards on an agenda: none asked for.
    expect(text).not.toContain('<cards>');
    expect(r.system).not.toContain('cards are listed apart');
  });

  it('names a table by its header row and asks for its rows', () => {
    const text = userText(fillLayoutRequest('infographic', tabled(), 'Pricing'));
    expect(text).toContain('table (its header row): "');
    expect(text).toContain('"table": [[');
  });

  it('asks for a card layout’s cards as objects, never their slots one by one', () => {
    const r = fillLayoutRequest('infographic', facts(), 'Bees');
    const text = userText(r);
    expect(text).toContain("body[0] (the page's heading, at the top");
    expect(text).toContain('Up to 4, in reading order');
    expect(text).toContain(
      '{&quot;figure&quot;:&quot;£4.2m&quot;,&quot;caption&quot;:&quot;invested in local power&quot;}',
    );
    expect(text).toContain('"cards": [{...}, ...]');
    // A card's own slots are not listed alone.
    expect(text).not.toContain('figures[0] (');
    expect(text).not.toContain('subtitle (');
    expect(r.system).toContain('Each card shows a different number');
    expect(r.system).toContain('never invent a caption');
    // A plan's card: its label over its value, and the lines under it.
    expect(userText(fillLayoutRequest('infographic', plans(), 'Plans'))).toContain(
      '{&quot;label&quot;:&quot;Resident&quot;,&quot;value&quot;:&quot;£240&quot;,&quot;caption&quot;:&quot;A desk of your own, open all hours&quot;',
    );
  });
});

describe('the reply', () => {
  it('writes only the slots the layout has, cut and with no stray link', () => {
    const layout = agenda();
    const bodies = layout.slots.filter((s) => s.slot?.startsWith('body[')).length;
    const reply = JSON.stringify({
      title: `  The\nOffsite  ${'x'.repeat(HEADING_MAX)}`,
      subtitle: 'See https://evil.example/now and https://ok.example',
      'body[0]': 'Hello all',
      bullets: ['not on this layout'],
      table: [['a']],
      extra: 'dropped',
    });
    const out = readLayoutFill(layout, reply, 'Use https://ok.example')!.text;
    expect(out.title!.startsWith('The Offsite x')).toBe(true);
    expect(out.title!.length).toBe(HEADING_MAX);
    expect(out.title!.endsWith('…')).toBe(true);
    expect(out.subtitle).toBe('See and https://ok.example');
    expect(out.body).toHaveLength(bodies);
    expect(out.body![0]).toBe('Hello all');
    expect(out).not.toHaveProperty('bullets');
    expect(out).not.toHaveProperty('table');
    expect(out).not.toHaveProperty('extra');
  });

  it('reads a reply written in lists into the loose slots in their order', () => {
    const layout = agenda();
    const bodies = layout.slots.filter((s) => s.slot?.startsWith('body[')).length;
    const out = readLayoutFill(
      layout,
      JSON.stringify({
        title: 'Offsite',
        body: Array.from({ length: bodies + 3 }, (_, i) => `Item ${i}`),
      }),
      'p',
    )!.text;
    expect(out.body).toEqual(Array.from({ length: bodies }, (_, i) => `Item ${i}`));
  });

  it('keeps a table’s rows on a layout with one, each cell cut to size, and leaves a bad one out', () => {
    const out = readLayoutFill(
      tabled(),
      JSON.stringify({
        title: 'Plans',
        table: [
          ['Plan', 'Price'],
          ['Pro', 'y'.repeat(SLOT_TEXT_MAX + 10)],
        ],
      }),
      'p',
    )!.text;
    expect(out.table![0]).toEqual(['Plan', 'Price']);
    expect(out.table![1]![1]!.length).toBe(SLOT_TEXT_MAX);
    const bad = readLayoutFill(tabled(), JSON.stringify({ title: 'Plans', table: 'rows' }), 'p')!;
    expect(bad.text).not.toHaveProperty('table');
  });

  it('answers null for no JSON, a slot of the wrong shape, or nothing usable', () => {
    expect(readLayoutFill(agenda(), 'no json', 'p')).toBeNull();
    expect(readLayoutFill(agenda(), '{"title": 4}', 'p')).toBeNull();
    expect(readLayoutFill(agenda(), '{"title": "  ", "body": [""]}', 'p')).toBeNull();
    expect(readLayoutFill(agenda(), '{"nothing": "here"}', 'p')).toBeNull();
  });
});

describe('the sample copied back', () => {
  it('drops a loose slot holding its sample’s own words, but keeps the heading', () => {
    const read = readLayoutFill(
      stats(),
      JSON.stringify({ title: 'Sam Patel', subtitle: 'Secretary, Calder Town FC under-12s' }),
      'p',
    )!;
    expect(read.text.title).toBe('Sam Patel');
    expect(read.text.subtitle).toBe('');
  });
});

describe('a part’s number slot', () => {
  // The Section Divider (rebuilt in Work Tracker 1739) reads its number, title and line as one card.
  it('never takes a figure longer than it holds, left for the page to drop', () => {
    const divider = entry('infographic', 'section-divider');
    expect(divider.samples.find((s) => s.slot === 'figures[0]')!.text).toBe('02');
    expect(divider.groups[0]).toMatchObject({ figure: 'figure', figureMax: 3 });
    const long = readLayoutFill(
      divider,
      JSON.stringify({
        'body[0]': 'Annual review',
        cards: [{ figure: '1.4M', caption: 'Results' }],
      }),
      'p',
    )!;
    expect(long.text.figures![0]).toBe('');
    const fits = readLayoutFill(
      divider,
      JSON.stringify({ 'body[0]': 'Annual review', cards: [{ figure: '03', caption: 'Results' }] }),
      'p',
    )!;
    expect(fits.text.figures![0]).toBe('03');
    expect(fits.text.title).toBe('Results');
  });
});

describe('cards written whole', () => {
  it('maps each card’s figure and caption back to that card’s slots, on a report cover', () => {
    const read = readLayoutFill(
      facts(),
      JSON.stringify({
        'body[0]': 'Hartley Bee Trust',
        'body[1]': 'Spring review',
        cards: [
          { figure: '2027', caption: 'A year for the bees', detail: 'What 40 new hives did.' },
          { figure: '20,000', caption: 'bee species' },
          { figure: '50k', caption: 'bees in a hive' },
        ],
      }),
      'bees',
    )!;
    // Card 1's caption and detail are the layout's title and subtitle slots.
    expect(read.text.figures).toEqual(['2027', '20,000', '50k', '']);
    expect(read.text.title).toBe('A year for the bees');
    expect(read.text.subtitle).toBe('What 40 new hives did.');
    expect(read.text.body!.slice(0, 5)).toEqual([
      'Hartley Bee Trust',
      'Spring review',
      'bee species',
      'bees in a hive',
      '',
    ]);
    // Named by its heading, never a card's number.
    expect(read.name).toBe('Hartley Bee Trust');
    expect(read.duplicates).toBe(0);
  });

  it('drops a card with an empty half and a card repeating a figure, counting the repeat', () => {
    const read = readLayoutFill(
      facts(),
      JSON.stringify({
        'body[0]': 'Bees',
        cards: [
          { figure: '50k', caption: 'Bees in a hive' },
          { figure: '20,000', caption: '' },
          { figure: '', caption: 'Flowers a day' },
          { figure: '50 K', caption: 'Same number again' },
          { figure: 'N/A', caption: 'Hives lost' },
          { figure: '6 weeks', caption: 'A worker’s life' },
          'not a card',
          ['nor this'],
        ],
      }),
      'bees',
    )!;
    expect(read.text.figures).toEqual(['50k', '6 weeks', '', '']);
    expect(read.text.title).toBe('Bees in a hive');
    expect(read.text.body!.slice(2, 5)).toEqual(['A worker’s life', '', '']);
    expect(read.duplicates).toBe(1);
    expect(read.placeholders).toBe(1);
    // No heading written: no name, never a card's number.
    expect(
      readLayoutFill(facts(), JSON.stringify({ cards: [{ figure: '9', caption: 'x' }] }), 'p')!
        .name,
    ).toBeNull();
  });

  it('fills a plan’s label and value, a plan with no label dropped', () => {
    const read = readLayoutFill(
      plans(),
      JSON.stringify({
        title: 'Plans',
        cards: [
          { label: 'Best value', value: '£9', caption: 'per seat' },
          { value: '£30', caption: 'per seat' },
        ],
      }),
      'Plans',
    )!.text;
    expect(read.figures).toEqual(['£9', '', '']);
    expect(read.body![2]).toBe('Best value');
    expect(read.body![3]).toBe('per seat');
    // The plan with no name is dropped whole: its name and who it suits.
    expect([read.body![8], read.body![9]]).toEqual(['', '']);
  });

  it('fills a stat row’s stats in order, the rest left for the page to drop', () => {
    const read = readLayoutFill(
      stats(),
      JSON.stringify({
        title: 'Sam Patel',
        cards: [
          { figure: '12k', caption: 'Customers' },
          { figure: '94%', caption: 'Would recommend' },
        ],
      }),
      'p',
    )!.text;
    // The Persona's stats: figures[1], then body[12] ("5 hrs" reads as words), then figures[2]; figures[0] is the quote
    // mark, never a stat.
    expect(read.figures).toEqual(['', '12k', '']);
    expect(read.body!.slice(11, 15)).toEqual(['Customers', '94%', 'Would recommend', '']);
  });

  it('drops bracket placeholders, N/A and TBD in the loose slots and the cards, and counts them', () => {
    const out = readLayoutFill(
      stats(),
      JSON.stringify({
        title: 'Key Metric: [Insert number here]',
        subtitle: 'TBD',
        cards: [
          { figure: '12k', caption: 'Customers' },
          { figure: 'XX%', caption: 'Lorem ipsum dolor' },
        ],
      }),
      'p',
    )!;
    expect(out.text.title).toBe('');
    expect(out.text.subtitle).toBe('');
    expect(out.text.figures![1]).toBe('12k');
    expect(out.placeholders).toBe(4);
    // Nothing but a title: the title names the page.
    expect(readLayoutFill(stats(), JSON.stringify({ title: 'Our Year' }), 'p')!.name).toBe(
      'Our Year',
    );
  });
});
