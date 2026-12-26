import { describe, expect, it } from 'vitest';
import { readImportOptions, readImportRows } from './import';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const importedTeam = (team: string) => {
  const read = readImportRows([{ team, email: 'a@b.test' }]);
  return read.ok ? read.value[0]!.team : undefined;
};

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['an imported field', () => importedTeam(over(320))],
    ['the file’s name', () => readImportOptions({ fileName: over(120) }).fileName ?? undefined],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
