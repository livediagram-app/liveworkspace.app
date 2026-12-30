import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

// Editor arrival (docs/specs/004-interface-design/motion.md): the chrome fades in, the board appears
// at once, since fading the canvas world re-lays out the page's compositing as it starts and ends.
describe('the editor fade-in rule', () => {
  const rule = () => {
    const css = read('./globals.css');
    const match = /\{\s*((?:\[data-[a-z-]+\],?\s*)+)\{\s*animation: fade-in/.exec(css);
    if (!match) throw new Error('the editor fade-in rule is missing from globals.css');
    return match[1]!.split(',').map((s) => s.trim());
  };

  it('fades the chrome in, never the board', () => {
    expect(rule()).toEqual([
      '[data-floating-panel]',
      '[data-editor-tabbar]',
      '[data-zoom-cluster]',
    ]);
  });
});
