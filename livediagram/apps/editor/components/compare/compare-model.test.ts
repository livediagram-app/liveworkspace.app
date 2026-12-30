// @vitest-environment jsdom
// Compare Versions' model and picture (docs/specs/013-workspace/compare-versions.md "How a change is drawn", "One diff";
// blueprint CV2, CV3, CV22).
import { describe, expect, it } from 'vitest';
import { tabChanges } from '@livediagram/document-views';
import { changeCount, classifyChange, compareEntries, fieldWords } from './compare-model';
import type { Element } from '@livediagram/document';
import { tabAsSeen } from '@/lib/export-as-seen';
import { renderTabToSvg } from '@/lib/export-tab';
import { comparePicture, GHOST_OPACITY } from './compare-picture';
import { MARK_STYLES, markColour } from './compare-marks';
import { pointKey, pointOfKey } from './compare-store';
import { everyKind, shapeAt, tabOf } from './__fixtures__/compare-tabs';

describe('classifyChange (CV2)', () => {
  it('marks an addition and a removal by their op alone', () => {
    expect(classifyChange({ op: '+', changes: [] })).toEqual(['added']);
    expect(classifyChange({ op: '-', changes: [] })).toEqual(['removed']);
  });

  it("marks a change's fields in a fixed order, anything else once as changed", () => {
    const field = (f: string) => ({ field: f, text: f, before: null, after: null });
    expect(
      classifyChange({
        op: '~',
        changes: [field('restyled'), field('label'), field('moved'), field('note'), field('kind')],
      }),
    ).toEqual(['moved', 'relabelled', 'restyled', 'changed']);
    expect(classifyChange({ op: '~', changes: [field('resized')] })).toEqual(['resized']);
  });
});

describe('compareEntries (CV3)', () => {
  it("reads the CLI tab diff's entries, one per change, each kind marked distinctly", () => {
    const { from, to } = everyKind();
    const entries = compareEntries(from, to);
    // The same entries, in the same order, as the CLI's diff: one computation.
    expect(entries.map((e) => [e.op, e.id])).toEqual(tabChanges(from, to).map((c) => [c.op, c.id]));
    const kinds = Object.fromEntries(entries.map((e) => [e.id, e.kinds]));
    expect(kinds).toEqual({
      gone: ['removed'],
      move: ['moved'],
      grow: ['resized'],
      word: ['relabelled'],
      paint: ['restyled'],
      link: ['changed'],
      new: ['added'],
    });
  });

  it('places a removal where it was, a move where it went with where it was, and an arrow along its line', () => {
    const { from, to } = everyKind();
    const byId = new Map(compareEntries(from, to).map((e) => [e.id, e]));
    expect(byId.get('gone')!.box).toEqual({ x: 0, y: 200, width: 120, height: 60 });
    expect(byId.get('move')!.box).toEqual({ x: 260, y: 140, width: 120, height: 60 });
    expect(byId.get('move')!.fromBox).toEqual({ x: 200, y: 0, width: 120, height: 60 });
    expect(byId.get('grow')!.fromBox).toBeNull();
    const link = byId.get('link')!;
    expect(link.route!.length).toBeGreaterThanOrEqual(2);
    expect(link.box).not.toBeNull();
  });

  it('lists a comment thread only when someone changed it, not when its author ids differ', () => {
    const comment = {
      id: 'c1',
      text: 'Hi',
      createdAt: 1,
      authorName: 'Bo',
      authorColor: '#123456',
    };
    const noted = (over: object) =>
      tabOf([
        shapeAt('a', 0, 0, {
          commentThread: { resolved: false, comments: [{ ...comment, ...over }] },
        }),
      ]);
    const snapshot = noted({ authorId: 'user_bo' });
    expect(compareEntries(snapshot, noted({}))).toEqual([]);
    expect(compareEntries(snapshot, noted({ text: 'Hello' }))[0]!.words).toEqual([
      'Comment thread changed',
    ]);
  });

  it('says what changed in words', () => {
    const { from, to } = everyKind();
    const words = Object.fromEntries(compareEntries(from, to).map((e) => [e.id, e.words]));
    expect(words.word).toEqual(['Label “Pay” → “Payment”']);
    expect(words.new).toEqual(['Added']);
    expect(words.gone).toEqual(['Removed']);
    expect(words.move).toEqual(['Moved']);
    expect(fieldWords({ field: 'label', text: 'label', before: 'A', after: undefined })).toBe(
      'Label “A” → none',
    );
    expect(fieldWords({ field: 'note', text: 'note changed', before: 1, after: 2 })).toBe(
      'Note changed',
    );
  });

  // The CLI's diff counts these ("+1 other field"), which told a person nothing.
  it('names what changed inside a table, a chart or any other element', () => {
    const table = (cell: string) =>
      ({
        id: 't',
        type: 'table',
        x: 0,
        y: 0,
        width: 300,
        height: 90,
        cells: [['A'], [cell]],
      }) as never;
    expect(compareEntries(tabOf([table('1')]), tabOf([table('2')]))[0]!.words).toEqual([
      'Table cells changed',
    ]);
    const other = (...fields: string[]) =>
      fieldWords({ field: 'other', text: '+n other fields', before: null, after: fields });
    expect(other('lineSeries', 'lineCategories')).toBe('Chart data changed');
    expect(other('opacity', 'pageSubtitle')).toBe('Opacity, page subtitle changed');
    expect(other('opacity', 'cells', 'code', 'layerId', 'imageId')).toBe(
      'Opacity, table cells, code, 2 more changed',
    );
    const link = (before: string, after: string) =>
      fieldWords({ field: 'link', text: `link ${before} → ${after}`, before, after });
    expect(link('none', 'doc:1')).toBe('Link added');
    expect(link('doc:1', 'none')).toBe('Link removed');
    expect(link('doc:1', 'doc:2')).toBe('Link changed');
  });

  it('finds nothing between a tab and itself', () => {
    const { from } = everyKind();
    expect(compareEntries(from, from)).toEqual([]);
    expect(changeCount(0)).toBe('0 changes');
    expect(changeCount(1)).toBe('1 change');
    expect(changeCount(7)).toBe('7 changes');
  });
});

describe('a turned element', () => {
  it('is ringed as it is drawn, not as its unturned box', () => {
    const from = tabOf([shapeAt('a', 0, 0, { rotation: 90, label: 'x' })]);
    const to = tabOf([shapeAt('a', 0, 0, { rotation: 90, label: 'y' })]);
    const box = compareEntries(from, to)[0]!.box!;
    // 120 by 60 about (60, 30), on its end.
    expect(box.x).toBeCloseTo(30, 6);
    expect(box.y).toBeCloseTo(-30, 6);
    expect(box.width).toBeCloseTo(60, 6);
    expect(box.height).toBeCloseTo(120, 6);
  });
});

describe('comparePicture (CV22)', () => {
  it('draws To with the removed elements as faint ghosts, in one picture wide enough for both', () => {
    const from = tabOf([
      shapeAt('a', 0, 0, { label: 'Here' }),
      shapeAt('b', 600, 400, { label: 'Gone' }),
    ]);
    const to = tabOf([shapeAt('a', 0, 0, { label: 'Here' })]);
    const picture = comparePicture(from, to, new Set(['b']));
    expect(picture.svg).toContain('Here');
    expect(picture.svg).toContain(`data-compare-ghosts="" opacity="${GHOST_OPACITY}"`);
    expect(picture.svg).toContain('Gone');
    expect(picture.viewBox.x + picture.viewBox.width).toBeGreaterThanOrEqual(720);
    expect(picture.viewBox.y + picture.viewBox.height).toBeGreaterThanOrEqual(460);
    expect(picture.surface).toBe('light');
  });

  it('picks the marks for the paper the tab is drawn on, never the theme', () => {
    const to = tabOf([shapeAt('a', 0, 0)], { backgroundColor: '#0f172a' });
    const picture = comparePicture(to, to, new Set());
    expect(picture.surface).toBe('dark');
    expect(picture.svg).not.toContain('data-compare-ghosts');
    expect(markColour('added', picture.surface)).toBe(MARK_STYLES.added.dark);
  });

  it('is drawn in the viewer’s half of the theme, ghosts included, as the canvas is', () => {
    const to = tabOf([shapeAt('a', 0, 0)]);
    const from = tabOf([shapeAt('a', 0, 0), shapeAt('b', 0, 200, { label: 'Gone' })]);
    const dark = comparePicture(from, to, new Set(['b']), { appearance: 'dark' });
    const seen = tabAsSeen(from, 'dark');
    expect(dark.surface).toBe('dark');
    expect(dark.paper).toBe(seen.backgroundColor);
    // The ghost carries the dark half's ink and no paper of its own.
    const ghost = dark.svg.slice(dark.svg.indexOf('data-compare-ghosts'));
    const alone = renderTabToSvg({ ...seen, elements: [seen.elements[1]!] }, { pattern: false });
    const inks = (svg: string) =>
      [...svg.matchAll(/(?:fill|stroke)="(#[0-9a-f]{6})"/g)].map((m) => m[1]);
    expect(inks(ghost)).toEqual(inks(alone).slice(1));
    expect(comparePicture(from, to, new Set(['b']), { appearance: 'light' }).surface).toBe('light');
  });

  it('draws the tab’s photos, a removed one as a ghost', () => {
    const photo = (id: string, x: number): Element => ({
      id,
      type: 'image',
      x,
      y: 0,
      width: 80,
      height: 80,
      imageId: id,
    });
    const images = new Map([
      ['kept', { href: 'data:image/png;base64,a2VwdA==' }],
      ['lost', { href: 'data:image/png;base64,bG9zdA==' }],
    ]);
    const { svg } = comparePicture(
      tabOf([photo('kept', 0), photo('lost', 200)]),
      tabOf([photo('kept', 0)]),
      new Set(['lost']),
      { images },
    );
    expect(svg).toContain('a2VwdA==');
    expect(svg.slice(svg.indexOf('data-compare-ghosts'))).toContain('bG9zdA==');
  });
});

// The marks' shades (compare-versions.md "How a change is drawn"): each at least 4.5:1 on its paper, and the kinds
// apart in lightness as well as hue, so colour is never the only signal.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe('MARK_STYLES', () => {
  it('passes 4.5:1 on a white paper and on a dark one', () => {
    for (const style of Object.values(MARK_STYLES)) {
      expect(contrast(style.light, '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(style.dark, '#0f172a')).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives every kind its own glyph and word', () => {
    const styles = Object.values(MARK_STYLES);
    expect(new Set(styles.map((s) => JSON.stringify(s.glyph))).size).toBe(styles.length);
    expect(new Set(styles.map((s) => s.word)).size).toBe(styles.length);
  });

  it('sets added and removed apart in lightness, not hue alone', () => {
    for (const surface of ['light', 'dark'] as const) {
      const added = luminance(MARK_STYLES.added[surface]);
      const removed = luminance(MARK_STYLES.removed[surface]);
      expect(Math.abs(added - removed)).toBeGreaterThan(0.05);
    }
  });
});

describe('points', () => {
  it('round-trips a point through its picker value', () => {
    for (const point of [
      { kind: 'now' } as const,
      { kind: 'change', id: 'cs_1' } as const,
      { kind: 'snapshot', id: 's:2' } as const,
    ])
      expect(pointOfKey(pointKey(point))).toEqual(point);
    expect(pointOfKey('change:')).toEqual({ kind: 'now' });
    expect(pointOfKey('nonsense')).toEqual({ kind: 'now' });
  });
});
