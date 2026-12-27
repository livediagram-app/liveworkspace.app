import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./preview-motion.css', import.meta.url), 'utf8');
const keyframes = (name: string) => css.split(`@keyframes ${name} {`)[1]!.split('\n}\n')[0]!;
const rule = (name: string) => css.split(`svg .${name} {`)[1]!.split('\n  }\n')[0]!;

// Checked in a real browser when written; held here as text, since jsdom runs no animations.
describe('a hover story and a shape\u2019s own opacity', () => {
  it.each(['pv-build', 'pv-fade'])(
    '%s builds a shape up to its own opacity, never to solid',
    (name) => {
      expect(keyframes(name)).toContain('opacity: 0;');
      expect(keyframes(name)).not.toContain('opacity: 1;');
    },
  );

  // The retrospectives' mood bars grew with opacity 0 on them, so no story ever showed them.
  it.each(['pv-grow-x', 'pv-grow-y', 'pv-route'])('%s shows a shape hidden at rest', (name) => {
    expect(rule(name)).toContain('var(--pv-reveal, none) 1ms both');
    expect(css).toMatch(new RegExp(`\\[opacity='0'\\]:is\\([^)]*\\.${name}\\b`));
  });
});
