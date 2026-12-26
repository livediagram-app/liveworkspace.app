import { describe, expect, it } from 'vitest';
import { parseStart } from './routes';

// Capped words are cut by the shared cutText (@liveworkspace/model-core/text-cut): a plain `slice` at the cap left half
// an emoji (a lone surrogate), drawn as a replacement box and stored as U+FFFD.
const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
// Words whose emoji straddles `max`.
const over = (max: number) => `${'a'.repeat(max - 1)}😀 more`;

const teamNameOf = (teamName: string) => {
  const scope = parseStart({
    key: 'team:t1',
    requestedBy: 'user_ada',
    scope: { kind: 'team', teamId: 't1', teamName },
  })?.scope;
  return scope?.kind === 'team' ? scope.teamName : undefined;
};

describe('words cut at their cap', () => {
  it.each<[string, () => string | undefined]>([
    ['the team’s name on an export', () => teamNameOf(over(200))],
  ])('never keep half an emoji: %s', (_what, made) => {
    const kept = made();
    expect(kept).toContain('aaaa');
    expect(kept).not.toMatch(LONE);
  });
});
