import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The heroes' paint (liveworkspace/docs/specs/010-site/site.md "The front door", Paint): their glows are radial
// gradients, never a CSS `filter` blur, and nothing over them takes a `backdrop-filter`. iPad Safari re-rasterises a
// large blur, and the backdrop layers sampling it, when it repaints under a touch (a long press, a press-and-drag
// scroll), and the front door's colours broke there.
const HEROES = [
  'components/landing/HubArt.tsx',
  'components/landing/HubStage.tsx',
  'components/landing/HeroActions.tsx',
  'components/landing/HeroPromises.tsx',
  'components/LegalPage.tsx',
  'components/landing/ClosingBanner.tsx',
  'app/page.tsx',
  'app/organisations/page.tsx',
  'components/blog/BlogParts.tsx',
  'components/blog/ArticlePage.tsx',
];

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

// A Tailwind blur or backdrop-blur utility (`blur`, `blur-3xl`, `backdrop-blur-md`, `blur-[2px]`), or a blur() in an
// inline style or arbitrary value. Comments are dropped first, so prose saying why is fine.
const BLUR = /(?<![\w-])(?:backdrop-)?blur(?:-[^\s'"`]+)?(?=[\s'"`])|blur\(/g;

describe('hero paint', () => {
  it.each(HEROES)('%s blurs nothing, by filter or by backdrop', (path) => {
    const code = read(path)
      .split('\n')
      .filter((line) => !line.trim().startsWith('//') && !line.trim().startsWith('{/*'))
      .join('\n');
    expect(code.match(BLUR) ?? []).toEqual([]);
  });

  it('draws the front door and legal glows as gradients, marked as the glow layer', () => {
    const hub = read('components/landing/HubArt.tsx');
    expect(hub).toMatch(/data-hero-glow/);
    expect(hub).toMatch(/const GLOW =\s*'[^']*bg-radial-\[closest-side\][^']*to-transparent/);
    const legal = read('components/LegalPage.tsx');
    expect(legal).toMatch(/data-hero-glow/);
    expect(legal).toMatch(/radial-gradient\(closest-side, \$\{app\.accent\}, transparent\)/);
  });

  it('moves the orbit by opacity and transform alone', () => {
    // An animated stroke, size or place repaints or lays out the art on every frame (site.md, Paint).
    const css = read('app/landing-motion.css');
    for (const name of ['lw-stream', 'lw-settle', 'lw-drift-a', 'lw-ping']) {
      const body = new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\n\\}`).exec(css)?.[1] ?? '';
      const moved = [...body.matchAll(/^\s+([a-z-]+):/gm)].map((m) => m[1]);
      expect(moved.length, name).toBeGreaterThan(0);
      expect(
        moved.filter((property) => !['opacity', 'transform'].includes(property!)),
        name,
      ).toEqual([]);
    }
    const set = [...css.matchAll(/\.lw-set(?:\[data-on\])? \{([^}]*)\}/g)].map((m) => m[1]).join();
    expect(set).toMatch(/transition:\s*opacity/);
    expect(set).not.toMatch(/transition:[^;]*\b(?:all|left|top|width|height|filter)\b/);
    expect(read('components/landing/HubArt.tsx')).not.toMatch(/lw-flow|strokeDash/);
  });

  it('fades the closing banner’s glows out inside the card, on a surface of its own on the dark page', () => {
    const banner = read('components/landing/ClosingBanner.tsx');
    // Each glow reaches transparent at its own box's nearest side, and the boxes sit within the card.
    expect(banner).toMatch(/const CLOSING_GLOW = '[^']*\binset-y-0\b[^']*'/);
    expect(banner).toMatch(
      /const CLOSING_SKY =\s*'bg-\[radial-gradient\(closest-side_at_[^']*,transparent\)\]'/,
    );
    expect(banner).toMatch(
      /const CLOSING_VIOLET =\s*'bg-\[radial-gradient\(closest-side_at_[^']*,transparent\)\]'/,
    );
    // The dark page is slate-950, so the card lifts to slate-900 with a hairline there, and the headline balances.
    const card = /data-closing-banner=""\s*className="([^"]*)"/.exec(banner)?.[1] ?? '';
    expect(card).toMatch(/\bdark:bg-slate-900\b/);
    expect(card).toMatch(/\bring-white\/10\b/);
    expect(banner).toMatch(/<h2 className="[^"]*\btext-balance\b[^"]*">\s*\{title\}/);
  });

  it.each(['app/page.tsx', 'app/organisations/page.tsx'])(
    '%s ends on the one closing banner',
    (path) => {
      expect(read(path)).toMatch(/<ClosingBanner title=/);
    },
  );
});
