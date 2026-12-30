import { describe, expect, it } from 'vitest';
import { SIGN_IN_METHOD_TOKENS } from '@liveworkspace/auth-client/sign-in-methods';
import { DARK_CARD } from './appearance-colours';
import { contrastRatio } from './colour-maths';
import { methodLine } from './split-lines';

const lines = SIGN_IN_METHOD_TOKENS.map((token) => ({ token, ...methodLine(token) }));

describe('the lines of a sign-in split', () => {
  it.each(lines)('$token reads on the card in light and dark', ({ light, dark }) => {
    expect(contrastRatio(light, '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(dark, DARK_CARD)).toBeGreaterThanOrEqual(3);
  });

  it('gives every kind a colour and a dash of its own', () => {
    for (const of of ['light', 'dark', 'dash'] as const)
      expect(new Set(lines.map((l) => l[of])).size, of).toBe(lines.length);
  });
});
