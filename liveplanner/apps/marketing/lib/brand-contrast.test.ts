import { describeBrandContrast } from '@liveworkspace/marketing-site/lib/brand-contrast-testing';

// This product's small brand text and its bands at 4.5:1 or better, in light and in dark
// (docs/specs/019-marketing/marketing-site.md "Tone & brand"): the suite every product's marketing app runs.
describeBrandContrast({
  marketing: new URL('../', import.meta.url),
  palettes: [new URL('../../../packages/tailwind-config/theme.css', import.meta.url)],
  onIndigo: [
    ['violet-300 (eyebrows)', '#c4b5fd'],
    ['emerald (Free)', '#34d399'],
    ['amber (No Account)', '#fbbf24'],
    ['sky (Your Work, Yours)', '#38bdf8'],
    ['rose (Private)', '#fb7185'],
    ['violet (Live)', '#a78bfa'],
  ],
});
