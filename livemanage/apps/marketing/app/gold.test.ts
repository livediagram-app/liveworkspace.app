import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// White never goes on gold, and gold text on white is the deep one (livemanage/docs/specs/004-interface-design/
// colour.md). Contrast is worked out here, so a colour changed in the CSS or the art has to pass it again.

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const css = read('app/art.css');
function heroVar(selector: string, name: string): string {
  const block = css.split(`${selector} {`)[1]!.split('}')[0]!;
  return block.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1]!;
}

function files(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(`${dir}/${e.name}`)
      : /\.tsx?$/.test(e.name) && !e.name.includes('.test.')
        ? [`${dir}/${e.name}`]
        : [],
  );
}

describe('gold', () => {
  it.each(['\n.hero-band', '.dark .hero-band'])('reads in the hero (%s)', (selector) => {
    const bg = heroVar(selector, 'hero-bg');
    for (const ink of ['hero-ink', 'hero-muted'])
      expect(contrast(heroVar(selector, ink), bg), ink).toBeGreaterThan(7);
    expect(
      contrast(heroVar(selector, 'hero-cta-ink'), heroVar(selector, 'hero-cta')),
    ).toBeGreaterThan(7);
  });

  it('repaints the shared primary button in gold with dark text', () => {
    const rule = read('app/globals.css').match(/\.bg-brand-700\.text-white,[^{]*\{([^}]*)\}/)![1]!;
    expect(rule).toContain('background-color: #f5c518');
    expect(rule).toContain('color: #2a1f00');
    expect(contrast('#2a1f00', '#f5c518')).toBeGreaterThan(7);
  });

  it('never sets white on a gold fill, or bright gold text on a light one', () => {
    for (const file of ['app', 'components', 'site'].flatMap(files)) {
      for (const [line] of read(file).matchAll(/['"`][^'"`\n]*['"`]/g)) {
        if (/(?<!:)bg-\[#f5c518\]/.test(line)) expect(line, file).not.toMatch(/(?<!:)text-white/);
        expect(line, file).not.toMatch(/(?<![:\w-])text-\[#(?:f5c518|fcd34d|f7d033)\]/);
      }
    }
  });
});
