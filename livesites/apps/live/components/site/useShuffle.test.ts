// Shuffle's tiles (docs/specs/030-site/theme-studio.md "Shuffle and Remix"): twelve looks, none the site's, none
// twice, and no two tiles side by side, nor one over the other in a row of three, named by the same font pairing.
import { describe, expect, it } from 'vitest';
import { THEME_PRESETS } from '@livesites/design/site';
import { STYLE_PICKS, rolledLooks } from './useShuffle';

const pair = (t: { type: { heading: string; body: string } }) => `${t.type.heading}|${t.type.body}`;

describe('rolledLooks', () => {
  const theme = THEME_PRESETS[0]!.theme;

  it('never puts one pairing on two tiles within a row of three of each other', () => {
    for (let seed = 1; seed < 400; seed += 13) {
      const looks = rolledLooks(theme, {}, seed);
      expect(looks).toHaveLength(STYLE_PICKS);
      looks.forEach((look, i) => {
        for (let back = 1; back <= 3 && back <= i; back++) {
          expect(pair(look), `seed ${seed}, tile ${i}`).not.toBe(pair(looks[i - back]!));
        }
      });
    }
  });

  it('still rolls distinct looks, none the site’s, when the type is kept and every tile shares a pairing', () => {
    const looks = rolledLooks(theme, { type: true }, 42);
    expect(looks.length).toBeGreaterThan(0);
    expect(new Set(looks.map(pair)).size).toBe(1);
    const keys = looks.map((l) => JSON.stringify(l));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain(JSON.stringify(theme));
  });
});
