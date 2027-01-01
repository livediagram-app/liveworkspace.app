import { describeBrandContrast } from '@liveworkspace/marketing-site/lib/brand-contrast-testing';

// This product's small brand text and its bands at 4.5:1 or better, in light and in dark
// (docs/specs/019-marketing/marketing-site.md "Tone & brand"): the suite every product's marketing app runs.
describeBrandContrast({
  marketing: new URL('../', import.meta.url),
  palettes: [],
  onIndigo: [
    ['sky-300 (eyebrows)', '#7dd3fc'],
    ['emerald (Free)', '#34d399'],
    ['amber (No Account)', '#fbbf24'],
    ['sky (Open Source)', '#38bdf8'],
    ['rose (Private)', '#fb7185'],
    ['violet (Live)', '#a78bfa'],
  ],
});
