import { describe, expect, it } from 'vitest';
import { settleTabFields } from './tab-fields';

// A tab's raw-read fields settled on the way in (each product's layers spec, "Data model").
type Tab = { layers?: unknown };
describe('settleTabFields', () => {
  const base = { id: 't', name: 'T', elements: [] as unknown[] };

  it('hands a well-formed tab back as it is', () => {
    const tab = {
      ...base,
      backgroundColor: '#fff',
      patternColor: '#000',
      layers: [
        { id: 'layer:default', name: 'Layer 1' },
        { id: 'b', name: 'Notes', visible: false, locked: true, opacity: 0.5 },
      ],
    };
    expect(settleTabFields(tab)).toBe(tab);
    expect(settleTabFields(base)).toBe(base);
  });

  it('drops background and pattern colours that are not strings', () => {
    const out = settleTabFields({ ...base, backgroundColor: true, patternColor: 3 });
    expect('backgroundColor' in out).toBe(false);
    expect('patternColor' in out).toBe(false);
  });

  it.each([['2"/><script>1</script>'], [Number.NaN], [null], [{}]])(
    'drops a pattern scale that is not a number (%j)',
    (backgroundPatternScale) => {
      const out = settleTabFields({ ...base, backgroundPatternScale });
      expect('backgroundPatternScale' in out).toBe(false);
    },
  );

  // It fades the pattern's colour, written into the drawn pattern (`rgba(…, <opacity>)`).
  it.each([['0.5"/><script>1</script>'], [Number.NaN], [null], [['1']]])(
    'drops a backdrop opacity that is not a number (%j)',
    (backgroundOpacity) => {
      const out = settleTabFields({ ...base, backgroundOpacity });
      expect('backgroundOpacity' in out).toBe(false);
    },
  );

  it('keeps a pattern scale and a backdrop opacity that are numbers', () => {
    const tab = { ...base, backgroundPatternScale: 1.5, backgroundOpacity: 0 };
    expect(settleTabFields(tab)).toBe(tab);
  });

  it.each([['x'], [0.5], [{}], [null], [[]], [[null, 1, 'a']]])(
    'drops a layers value that keeps no layer (%j)',
    (layers) => {
      expect('layers' in settleTabFields({ ...base, layers })).toBe(false);
    },
  );

  it('keeps the readable layers, names the unnamed and drops repeats and wrong-typed flags', () => {
    const out = settleTabFields({
      ...base,
      layers: [
        null,
        { id: 'a', name: 7, visible: 'no', opacity: 3 },
        { id: 'a', name: 'Again' },
        { id: '', name: 'Empty' },
        { id: 'b', name: 'B', locked: true, opacity: Number.NaN, extra: 1 },
      ],
    }) as Tab;
    expect(out.layers).toEqual([
      { id: 'a', name: 'Layer 2', opacity: 1 },
      { id: 'b', name: 'B', locked: true },
    ]);
  });
});
