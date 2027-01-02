// What is behind a dialog over a person's page (person-page.md "Behind a Dialog"): one solid colour of theirs, and a
// catchup's panel that every text colour reads on.
import { readFileSync } from 'node:fs';
import { STYLE_COLOURS } from '@livemanage/people';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./person-page.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);
type Rgb = [number, number, number];
const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Rgb;
/** Every custom property the rules with exactly this selector set, later ones last. */
const vars = (selector: string) => {
  const found: Record<string, string> = {};
  for (const [, heads, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    if (heads!.split(',').some((head) => head.trim() === selector))
      for (const [, name, value] of body!.matchAll(/--([\w-]+):\s*([^;]+);/g))
        found[name!] = value!;
  return found;
};
const light = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** What `--ground` and `--sheet` come to for a person's colour. */
function surfaces(colour: string, dark: boolean) {
  const all: Record<string, string> = {
    ...vars(':root'),
    ...(dark ? vars('.dark') : {}),
    ...vars(`[data-person-colour='${colour}']`),
    ...(dark ? vars(`.dark [data-person-colour='${colour}']`) : {}),
    ...vars(`[data-modal-ground='${colour}']`),
    ...vars('[data-modal-ground]'),
    ...(dark ? vars('.dark [data-modal-ground]') : {}),
  };
  const mixed = (name: string): Rgb => {
    const made = /^color-mix\(in srgb, var\(--hue\) (\d+)%, (?:var\(--(\w+)\)|(#\w{6}))\)$/.exec(
      all[name]!,
    );
    // Anything else, a see-through one above all, is not one solid colour.
    expect(made, `${name}: ${all[name]}`).not.toBeNull();
    const share = Number(made![1]) / 100;
    const base = rgb(made![2] ? all[made![2]]! : made![3]!);
    return rgb(all['hue']!).map((v, i) => v * share + base[i]! * (1 - share)) as Rgb;
  };
  return { all, ground: mixed('ground'), sheet: mixed('sheet') };
}

describe.each(STYLE_COLOURS.flatMap((c) => [[c, 'light'] as const, [c, 'dark'] as const]))(
  'behind a dialog over someone in %s, %s',
  (colour, look) => {
    const { all, ground, sheet } = surfaces(colour, look === 'dark');

    it('a catchup’s panel holds every text colour', () => {
      for (const ink of ['ink', 'body', 'muted', 'own-ink', 'bad-ink'])
        expect(contrast(rgb(all[ink]!), sheet), ink).toBeGreaterThanOrEqual(4.5);
    });

    it('the dialog is the lighter of the two, and a step from what is behind it', () => {
      for (const panel of [sheet, rgb(look === 'dark' ? '#0f172a' : '#ffffff')]) {
        expect(light(panel)).toBeGreaterThan(light(ground));
        expect(contrast(panel, ground)).toBeGreaterThan(1.05);
      }
    });
  },
);

describe('the layer behind', () => {
  const layer = /\[data-modal-ground\] :is\(([^)]*)\)\s*\{([^}]*)\}/.exec(css);
  it('is every dialog’s, a catchup’s panel’s and a phone drawer’s', () => {
    for (const part of ['[data-dialog-backdrop]', '[data-phone-drawer-scrim]', '.modal-ground'])
      expect(layer?.[1]).toContain(part);
  });
  it('has no grid, dots or lines in a dialog’s own head', () => {
    expect(css).toMatch(
      /\[data-modal-ground\] \[data-dialog-hero-art\]\s*\{\s*background-image: none !important;/,
    );
  });
  it('never fades, and runs past its own edges', () => {
    expect(layer?.[2]).toMatch(/opacity: 1 !important/);
    expect(layer?.[2]).toMatch(/animation: none/);
    expect(layer?.[2]).toMatch(/backdrop-filter: none/);
    expect(layer?.[2]).toMatch(/box-shadow: 0 0 0 100vmax var\(--ground\)/);
  });
});
