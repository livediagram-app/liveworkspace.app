// What a file keeps of an embedded file's picture (live-embeds.md "The snapshot picture").
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { isCoarsePicture, withCoarsePictures, withCoarsePicturesIn } from './coarse-picture';
import { COARSE_PICTURE, SHARP_MARK, SHARP_PICTURE, SHARP_PNG } from './testing/pictures';

const embed = (livePoster: unknown, over: object = {}) => ({
  id: 'e1',
  type: 'video',
  liveItem: { app: 'liveplanner', itemId: 'p1' },
  livePoster,
  liveName: 'Roadmap',
  ...over,
});

describe('a coarse picture', () => {
  it('is a PNG of at most 16 pixels a side', () => {
    expect(isCoarsePicture(COARSE_PICTURE)).toBe(true);
    for (const other of [
      SHARP_PNG,
      SHARP_PICTURE,
      'data:image/webp;base64,AAAA',
      'data:image/png;base64,AAAA',
      `data:image/png;base64,${'A'.repeat(40)}`,
      `${COARSE_PICTURE}"`,
      `${COARSE_PICTURE}${'A'.repeat(2_000)}`,
      undefined,
      7,
    ])
      expect(isCoarsePicture(other)).toBe(false);
  });
});

describe('the pictures in a document', () => {
  it('keeps a coarse one and the very same text when there is nothing to change', () => {
    for (const value of [
      { elements: [embed(COARSE_PICTURE)] },
      { elements: [{ id: 'a', label: 'a poster, "livePoster": none' }] },
      { poster: 'https://i.example.com/still.jpg', livePoster: null },
      { 'not livePoster': SHARP_PICTURE },
    ]) {
      const text = JSON.stringify(value);
      expect(withCoarsePictures(text)).toBe(text);
      expect(withCoarsePicturesIn(value)).toBe(value);
    }
    expect(withCoarsePicturesIn(undefined)).toBeUndefined();
  });

  it('takes any other away, wherever the field stands, and leaves the rest of the element', () => {
    const { livePoster: _gone, ...rest } = embed(SHARP_PICTURE);
    const doc = {
      first: { livePoster: SHARP_PICTURE, a: 1 },
      last: { a: 1, livePoster: SHARP_PNG },
      alone: { livePoster: SHARP_PICTURE },
      site: { kind: 'file', code: 'C', poster: SHARP_PICTURE },
      elements: [embed(SHARP_PICTURE), embed(COARSE_PICTURE)],
    };
    const want = {
      first: { a: 1 },
      last: { a: 1 },
      alone: {},
      site: { kind: 'file', code: 'C' },
      elements: [rest, embed(COARSE_PICTURE)],
    };
    expect(JSON.parse(withCoarsePictures(JSON.stringify(doc)))).toEqual(want);
    expect(JSON.parse(withCoarsePictures(JSON.stringify(doc, null, 2)))).toEqual(want);
    expect(withCoarsePicturesIn(doc)).toEqual(want);
  });

  it('reads JSON held inside JSON, to any depth, and slashes written escaped', () => {
    let held: string = JSON.stringify({ elements: [embed(SHARP_PICTURE)], n: 1 });
    for (let depth = 0; depth < 3; depth++) {
      const kept = withCoarsePictures(held);
      expect(kept).not.toContain(SHARP_MARK);
      let back: unknown = kept;
      while (typeof back === 'string') back = (JSON.parse(back) as { data?: unknown }).data ?? 0;
      held = JSON.stringify({ data: held });
    }
    const slashed = JSON.stringify(embed(SHARP_PICTURE)).replaceAll('/', '\\/');
    expect(withCoarsePictures(slashed)).not.toContain(SHARP_MARK);
  });

  it('leaves a text that ends inside a picture as it is: it is a piece of a longer one', () => {
    const text = JSON.stringify(embed(SHARP_PICTURE));
    const piece = text.slice(0, text.indexOf(SHARP_MARK) + 40);
    expect(withCoarsePictures(piece)).toBe(piece);
  });

  it('costs a large document next to nothing', () => {
    const plain = JSON.stringify({
      elements: Array.from({ length: 20_000 }, (_, i) => ({ id: `e${i}`, label: 'x'.repeat(120) })),
    });
    const full = JSON.stringify({
      elements: Array.from({ length: 20 }, () => embed(SHARP_PICTURE)).concat(
        (JSON.parse(plain) as { elements: never[] }).elements,
      ),
    });
    expect(plain.length).toBeGreaterThan(2_500_000);
    expect(cpuMsOf(() => void withCoarsePictures(plain))).toBeLessThan(cpuBudgetMs(40));
    expect(cpuMsOf(() => void withCoarsePictures(full))).toBeLessThan(cpuBudgetMs(60));
  });
});
