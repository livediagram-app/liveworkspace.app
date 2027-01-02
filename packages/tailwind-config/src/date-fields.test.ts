import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// docs/specs/004-interface-design/date-fields.md "The rule": on touch WebKit the value is centred in the box's height,
// whether that comes from padding or is fixed. A desktop browser never matches the block, so only the source can be held.

const css = readFileSync(new URL('../theme.css', import.meta.url), 'utf8');

/** What is inside the braces that open at or after `from`. */
function block(from: number): string {
  const open = css.indexOf('{', from);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i);
  }
  throw new Error('unbalanced block');
}

describe('date fields on touch WebKit', () => {
  const touch = block(css.indexOf('@supports (-webkit-touch-callout: none)'));
  const field = /input:where\([^{]+\)\s*\{([^}]+)\}/.exec(touch)?.[1] ?? '';
  const value = /input::-webkit-date-and-time-value\s*\{([^}]+)\}/.exec(touch)?.[1] ?? '';

  it('centre the value in the box, which a block never did', () => {
    expect(field).toMatch(/display:\s*flex;/);
    expect(field).toMatch(/align-items:\s*center;/);
    expect(field).not.toMatch(/display:\s*block/);
  });

  it('keep the value at the left, a line high when empty', () => {
    expect(value).toMatch(/flex:\s*1 1 auto;/);
    expect(value).toMatch(/margin-inline:\s*0;/);
    expect(value).toMatch(/text-align:\s*left;/);
    expect(value).toMatch(/min-height:\s*1\.5em;/);
    expect(value).toMatch(/line-height:\s*1\.5;/);
  });
});
