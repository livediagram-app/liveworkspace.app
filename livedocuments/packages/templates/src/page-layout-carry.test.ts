// A page's content carried into a new layout (docs/specs/007-editor/pages-mode.md "Content
// carries over").
import { describe, expect, it } from 'vitest';
import {
  createImage,
  createPinnedArrow,
  createShape,
  createText,
  type Element,
  type ImageElement,
  type ShapeElement,
  type TextElement,
} from '@livedocuments/document';
import { pageLayoutById } from './layout-catalogue';
import { carryPageContent, warmLayoutPlaceholders } from './page-layout-carry';
import type { PageLayoutId } from './page-layouts';
import { cpuBudgetMs, cpuNowMs } from '@liveworkspace/vitest-config/cpu-time';

const TALL = { x: 0, y: 0, width: 700, height: 990 };
const build = (id: PageLayoutId) => pageLayoutById(id).build(TALL);

const text = (y: number, label: string, extra: Partial<TextElement> = {}): TextElement => ({
  ...createText(0, y),
  width: 600,
  height: 60,
  label,
  textSize: 'md',
  ...extra,
});
const image = (y: number, w: number, h: number, imageId: string | null): ImageElement => ({
  ...createImage(0, y),
  width: w,
  height: h,
  imageId,
});
const texts = (els: readonly Element[]) =>
  els.filter((el): el is TextElement => el.type === 'text');
const labels = (els: readonly Element[]) => texts(els).map((el) => el.label);
const relabel = (els: Element[], from: string, to: string) =>
  els.map((el) => (el.type === 'text' && el.label === from ? { ...el, label: to } : el));

describe('carryPageContent', () => {
  it('leaves another layout untouched: placeholders stay behind', () => {
    const placed = build('poster');
    expect(carryPageContent(build('title'), placed)).toEqual(placed);
  });

  it('keeps the new layout ids, so its pinned arrows hold', () => {
    const placed = build('decision-flow');
    const out = carryPageContent(
      relabel(build('title'), 'Your first ninety days as a manager', 'Q3 Results'),
      placed,
    );
    expect(out.map((el) => el.id)).toEqual(placed.map((el) => el.id));
    expect(out.filter((el) => el.type === 'arrow')).toEqual(
      placed.filter((el) => el.type === 'arrow'),
    );
  });

  it('carries a title page into a poster: title, lead and picture', () => {
    let page = relabel(build('title'), 'Your first ninety days as a manager', 'Q3 Results');
    page = relabel(
      page,
      'What to do in your first week, month and quarter, and who to ask when you are stuck.',
      'Revenue grew in every region.',
    );
    page = page.map((el) => (el.type === 'image' ? { ...el, imageId: 'photo-1' } : el));
    const placed = build('poster');
    const out = carryPageContent(page, placed);
    const title = texts(out).find((el) => el.label === 'Q3 Results')!;
    // In the poster's headline place, with its look.
    const headline = texts(placed).find((el) => el.label === 'Leave only footprints.')!;
    expect(title.id).toBe(headline.id);
    expect(title.y).toBe(headline.y);
    expect(labels(out)).toContain('Revenue grew in every region.');
    const picture = out.find((el): el is ImageElement => el.type === 'image')!;
    expect(picture.imageId).toBe('photo-1');
    expect(picture.objectFit).toBe('cover');
  });

  // Work Tracker 1732: a photo carried into Product Shot shows whole, as a fresh upload there does, never cropped.
  it("gives a carried picture its new frame's fit: whole in a Product Shot, filling a full bleed photo", () => {
    const SLIDE = { x: 0, y: 0, width: 1600, height: 900 };
    const before = pageLayoutById('slide-photo-words')
      .build(SLIDE)
      .map((el) => (el.type === 'image' ? { ...el, imageId: 'photo-1' } : el));
    const pictureOf = (els: Element[]) =>
      els.find((el): el is ImageElement => el.type === 'image' && el.imageId === 'photo-1')!;
    const product = carryPageContent(before, pageLayoutById('slide-product-shot').build(SLIDE));
    expect(pictureOf(product).objectFit).toBe('contain');
    const bleed = carryPageContent(before, pageLayoutById('slide-full-bleed-photo').build(SLIDE));
    expect(pictureOf(bleed).objectFit).toBe('cover');
  });

  it('matches words by role, each role in reading order', () => {
    const prev = [
      text(0, 'Old title', { textSize: 'lg', textScale: 2 }),
      text(100, 'Old lead', { textSize: 'lg' }),
      text(200, 'Body one'),
      text(300, 'Body two'),
    ];
    const placed = [
      text(500, 'second body'),
      text(400, 'first body'),
      text(0, 'Lead slot', { textSize: 'lg', y: 300 }),
      text(10, 'Title slot', { textSize: 'lg', textScale: 3, height: 140 }),
    ];
    expect(labels(carryPageContent(prev, placed))).toEqual([
      'Body two',
      'Body one',
      'Old lead',
      'Old title',
    ]);
  });

  it('keeps figures for figures', () => {
    const prev = [text(0, 'Headline words', { textSize: 'lg', textScale: 2 }), text(100, '42%')];
    const placed = [
      text(0, '73%', { textSize: 'lg', textScale: 5, height: 220 }),
      text(300, 'slot'),
    ];
    const out = labels(carryPageContent(prev, placed));
    expect(out[0]).toBe('42%');
    // The headline found no title place, so it is kept below rather than set as an item.
    expect(out.slice(1)).toEqual(['slot', 'Headline words']);
  });

  it('fills the items in order, never the title or the lead, and keeps the rest', () => {
    const prev = [text(0, 'One'), text(100, 'Two'), text(200, 'Three')];
    const placed = [
      text(0, 'Title slot', { textSize: 'lg', textScale: 2, height: 100 }),
      text(100, 'Lead slot', { textSize: 'lg' }),
      text(200, 'body slot'),
    ];
    expect(labels(carryPageContent(prev, placed))).toEqual([
      'Title slot',
      'Lead slot',
      'One',
      'Two\nThree',
    ]);
  });

  it('pairs headings with headings and details with details, each in order', () => {
    const item = (y: number, head: string, detail: string) => [
      text(y, head, { textBold: true, height: 40 }),
      text(y + 40, detail, { height: 40 }),
    ];
    const prev = [...item(0, 'Head A', 'Detail A'), ...item(100, 'Head B', 'Detail B')];
    // The new layout's items side by side: each a heading over its detail.
    const card = (x: number, head: string, detail: string) => [
      text(0, head, { textBold: true, x, width: 280, height: 40 }),
      text(40, detail, { x, width: 280, height: 40 }),
    ];
    const placed = [
      ...card(320, 'Second head', 'Second detail'),
      ...card(0, 'First head', 'First detail'),
    ];
    expect(labels(carryPageContent(prev, placed))).toEqual([
      'Head B',
      'Detail B',
      'Head A',
      'Detail A',
    ]);
  });

  it('keeps words with no place in one plain text box under the layout; a picture with no place stays behind', () => {
    const prev = [image(0, 100, 100, 'a'), text(40, 'Words'), text(0, 'First')];
    const square = { ...createShape('square', 0, 0), width: 300, height: 100 };
    const box = { x: 0, y: 0, width: 600, height: 800 };
    const out = carryPageContent(prev, [square], box);
    expect(out[0]).toEqual(square);
    expect(out).toHaveLength(2);
    const kept = out[1] as TextElement;
    // In reading order, a line each, across the content box, in body type.
    expect(kept).toMatchObject({
      type: 'text',
      label: 'First\nWords',
      x: 0,
      y: 124,
      width: 600,
      textSize: 'md',
      textAlignX: 'left',
      textAlignY: 'top',
    });
    expect(kept.textScale).toBeUndefined();
    expect(kept.id).not.toBe(square.id);
  });

  it('sets the kept words over the layout’s foot when there is no room under it', () => {
    const full = { ...createShape('square', 0, 0), width: 600, height: 790 };
    const box = { x: 0, y: 0, width: 600, height: 800 };
    const kept = carryPageContent([text(0, 'Words')], [full], box)[1] as TextElement;
    expect(kept.y + kept.height).toBe(800);
    // With no content box, the layout's own bounds stand in.
    const loose = carryPageContent([text(0, 'Words')], [full])[1] as TextElement;
    expect(loose).toMatchObject({ x: 0, width: 600 });
    expect(loose.y + loose.height).toBe(790);
  });

  it('carries the largest picture into the largest place, empty placeholders not at all', () => {
    const prev = [image(0, 100, 100, 'small'), image(0, 400, 400, 'big'), image(0, 900, 900, null)];
    const placed = [image(0, 50, 50, null), image(0, 600, 300, null)];
    const out = carryPageContent(prev, placed) as ImageElement[];
    expect(out.map((el) => el.imageId)).toEqual(['small', 'big']);
    expect(out[1]!.width).toBe(600);
  });

  it('carries a shape data into the next shape of its kind, untouched ones not at all', () => {
    const stats = [{ value: '9', caption: 'Mine' }];
    const edited: ShapeElement = { ...createShape('stat-row', 0, 0), stats };
    const untouched = build('persona').find(
      (el): el is ShapeElement => el.type === 'shape' && el.shape === 'stat-row',
    )!;
    const slot: ShapeElement = { ...createShape('stat-row', 50, 400), width: 640 };
    const second: ShapeElement = { ...createShape('stat-row', 50, 600), stats: [] };
    const out = carryPageContent([untouched, edited], [slot, second]) as ShapeElement[];
    expect(out[0]).toMatchObject({ stats, x: 50, y: 400, width: 640 });
    expect(out[1]!.stats).toEqual([]);
  });

  // A shape's words go only into a shape that holds words, never onto Title Page's accent rule (a thin square).
  it('carries a shape words only into a shape that holds words', () => {
    const page = build('days-to-go').map((el) =>
      el.type === 'shape' && el.label === '1 May' ? { ...el, label: 'Old way' } : el,
    );
    const out = carryPageContent(page, build('title'));
    expect(out.some((el) => el.type === 'shape' && el.label === 'Old way')).toBe(false);
    // Kept, as words in the box below rather than lost.
    expect(labels(out).some((l) => l?.split('\n').includes('Old way'))).toBe(true);
    // Into a later shape of its kind that holds words, past one that holds none.
    const words: ShapeElement = { ...createShape('square', 0, 0), label: 'Mine' };
    const rule: ShapeElement = { ...createShape('square', 0, 100), label: '', height: 8 };
    const card: ShapeElement = { ...createShape('square', 0, 300), label: 'Card' };
    expect(carryPageContent([words], [rule, card])).toMatchObject([
      { label: '' },
      { label: 'Mine', y: 300 },
    ]);
    // A shape with data as well takes the next of its kind, its words kept below it.
    const iconed: ShapeElement = { ...words, iconId: 'star' };
    expect(carryPageContent([iconed], [rule])).toMatchObject([
      { label: '', iconId: 'star' },
      { type: 'text', label: 'Mine' },
    ]);
    // A shape with no place of its kind keeps its words too; a placeholder's words stay behind.
    const circle: ShapeElement = { ...createShape('circle', 0, 0), label: 'Round words' };
    expect(labels(carryPageContent([circle], [rule]))).toEqual(['Round words']);
  });

  it('carries rich text with the words, and drops the slot own runs', () => {
    const richText = [{ text: 'Strong words', bold: true }];
    const prev = [text(0, 'Strong words', { richText })];
    const placed = [text(0, 'slot', { richText: [{ text: 'slot' }] })];
    expect((carryPageContent(prev, placed)[0] as TextElement).richText).toEqual(richText);
    const plain = carryPageContent([text(0, 'Plain')], placed)[0] as TextElement;
    expect(plain.richText).toBeUndefined();
  });

  it('shrinks long words to fit their place, never growing and never below 60% or 14 px', () => {
    const slot = text(0, 'Short', { textSize: 'lg', textScale: 2, width: 800, height: 160 });
    const short = carryPageContent([text(0, 'Hi', { textSize: 'lg', textScale: 3 })], [slot]);
    expect((short[0] as TextElement).textScale).toBe(2);
    const long = 'A much longer headline than this place was ever built for';
    const fitted = carryPageContent([text(0, long, { textSize: 'lg', textScale: 3 })], [slot]);
    const scale = (fitted[0] as TextElement).textScale!;
    expect(scale).toBeLessThan(2);
    expect(scale).toBeGreaterThanOrEqual(1.2);
    // Too long for the place even at its floor: the place keeps its own words, the words go below whole.
    const huge = carryPageContent([text(0, long.repeat(20), { textSize: 'lg' })], [slot]);
    expect(huge[0]).toEqual(slot);
    expect((huge[1] as TextElement).label).toBe(long.repeat(20));
    expect((huge[1] as TextElement).textScale).toBeUndefined();
    // A place set at 20 px shrinks no further than 14 px, whatever the words' length.
    const small = text(0, 'Small', { textScale: 20 / 22, width: 200, height: 25 });
    let shrunk = 0;
    for (let n = 1; n <= 60; n += 1) {
      const words = 'x'.repeat(n);
      const into = carryPageContent([text(0, words)], [small])[0] as TextElement;
      if (into.label !== words) continue;
      expect(22 * into.textScale!).toBeGreaterThanOrEqual(14 - 0.01);
      if (into.textScale! < 20 / 22) shrunk += 1;
    }
    expect(shrunk).toBeGreaterThan(0);
  });

  it('passes a place by for the next one of its role when the words would not fit it readably', () => {
    const tight = text(0, 'Tight', { width: 120, height: 30 });
    const roomy = text(100, 'Roomy', { width: 600, height: 120 });
    const long = 'Words that run far past a small name card';
    const out = carryPageContent([text(0, long)], [tight, roomy]);
    expect(labels(out)).toEqual(['Tight', long]);
  });

  it('never puts words into a label unless they were one, and labels only into labels', () => {
    const prev = [
      text(0, 'OUR WORK', { textCase: 'upper', textSize: 'sm' }),
      text(100, 'A point of mine'),
    ];
    const placed = [
      text(0, 'Kicker', { textCase: 'upper', letterSpacing: 0.12, textSize: 'md' }),
      text(100, 'Eyebrow', { textSize: 'sm' }),
      text(200, 'HOW WE WORK', { textSize: 'md' }),
      text(300, 'Body slot'),
    ];
    expect(labels(carryPageContent(prev, placed))).toEqual([
      'OUR WORK',
      'Eyebrow',
      'HOW WE WORK',
      'A point of mine',
    ]);
    // A label with no label place left is kept below, never set as an item.
    expect(labels(carryPageContent(prev.slice(0, 1), [text(0, 'Body slot')]))).toEqual([
      'Body slot',
      'OUR WORK',
    ]);
  });

  it('carries into slide layouts too', () => {
    const page = relabel(build('title'), 'Your first ninety days as a manager', 'Q3 Results');
    const slide = carryPageContent(page, pageLayoutById('slide-cover').build(TALL));
    expect(labels(slide)).toContain('Q3 Results');
  });

  it("leaves a layout's mark alone: a carried title goes into Quote Card's words, not its quote mark", () => {
    const page = relabel(build('title'), 'Your first ninety days as a manager', 'Lumen 2.0');
    const card = carryPageContent(page, pageLayoutById('slide-quote-card').build(TALL));
    expect(labels(card)).toContain('“');
    expect(labels(card)).toContain('Lumen 2.0');
    // The words are the card's largest frame, bigger than the mark's column beside them.
    const words = texts(card).find((el) => el.label === 'Lumen 2.0')!;
    const mark = texts(card).find((el) => el.label === '“')!;
    expect(words.width * words.height).toBeGreaterThan(mark.width * mark.height);
  });

  it('keeps a written heading when switching into, and back out of, each rebuilt Intro layout', () => {
    const page = relabel(build('poster'), 'Leave only footprints.', 'Q3 Results');
    for (const id of [
      'title',
      'section-divider',
      'question-cover',
      'foreword',
      'programme-cover',
    ] as const) {
      const into = carryPageContent(page, build(id));
      expect(labels(into), id).toContain('Q3 Results');
      const back = carryPageContent(into, build('poster'));
      expect(labels(back), id).toContain('Q3 Results');
    }
  });

  it('stays within budget: placeholders warm in under 400 ms, a carry in under 20 ms', () => {
    const t0 = cpuNowMs();
    warmLayoutPlaceholders();
    expect(cpuNowMs() - t0).toBeLessThan(cpuBudgetMs(400));
    const big = Array.from({ length: 300 }, (_, i) => text(i * 3, `Line ${i} words`));
    const t1 = cpuNowMs();
    carryPageContent(big, build('agenda'));
    expect(cpuNowMs() - t1).toBeLessThan(cpuBudgetMs(20));
  });

  it('ignores arrows on the old page', () => {
    const a = text(0, 'Mine');
    const b = text(100, 'Yours');
    const arrow = createPinnedArrow(a.id, 's', b.id, 'n');
    const placed = [text(0, 'slot')];
    const out = carryPageContent([arrow, a, b], placed);
    expect(out.some((el) => el.type === 'arrow')).toBe(false);
    expect(labels(out)).toEqual(['Mine', 'Yours']);
  });
});
