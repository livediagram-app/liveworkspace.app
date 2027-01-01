// Theme presets (docs/specs/030-site/theme-studio.md "Presets"): complete themes, each a considered pairing of type,
// palette, shape, motion and page transition, every one passing the contrast check (presets.test.ts holds them to
// it). Pure data.
import type { SiteTheme, ThemeType } from './types';

export type ThemePreset = {
  id: string;
  label: string;
  /** One line on what it suits, under its name. */
  blurb: string;
  theme: SiteTheme;
};

const type = (
  heading: string,
  body: string,
  headingWeight: number,
  scale: number,
  extra: Partial<ThemeType> = {},
): ThemeType => ({
  heading,
  body,
  headingWeight,
  headingTracking: -0.02,
  scale,
  baseSize: 17,
  ...extra,
});

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'warm-craft',
    label: 'Warm Craft',
    blurb: 'Bakeries, cafes, makers',
    theme: {
      preset: 'warm-craft',
      type: type('fraunces', 'inter', 400, 1.33, { headingTracking: -0.035 }),
      palette: {
        background: '#f6efe4',
        surface: '#fbf7f0',
        text: '#2b1d14',
        muted: '#5a4636',
        accent: '#a84a24',
        'accent-ink': '#fff8ee',
      },
      // Its own dark pair: a roasted brown evening, the terracotta warmed to read on it.
      dark: {
        background: '#1f1712',
        surface: '#2a201a',
        text: '#f6efe4',
        muted: '#cdbba8',
        accent: '#e0875a',
        'accent-ink': '#1f1712',
      },
      shape: 'round',
      motion: 'calm',
      transition: 'fade',
    },
  },
  {
    id: 'brutal',
    label: 'Brutal',
    blurb: 'Studios, architects, loud launches',
    theme: {
      preset: 'brutal',
      type: type('archivo', 'archivo', 900, 1.36, {
        headingUpper: true,
        headingTracking: -0.03,
        baseSize: 17,
      }),
      palette: {
        background: '#edede8',
        surface: '#ffffff',
        text: '#111111',
        muted: '#47473f',
        accent: '#c8250f',
        'accent-ink': '#ffffff',
      },
      // Its own dark pair: the derived one, its accent lifted until small words in it read.
      dark: {
        background: '#141411',
        surface: '#201f1c',
        text: '#efefea',
        muted: '#b7b7b7',
        accent: '#ed4e36',
        'accent-ink': '#1f1f1f',
      },
      shape: 'square',
      motion: 'snappy',
      transition: 'wipe',
      transitionSpeed: 'quick',
    },
  },
  {
    id: 'gallery',
    label: 'Gallery',
    blurb: 'Portfolios, photographers, artists',
    theme: {
      preset: 'gallery',
      type: type('instrument-serif', 'inter', 400, 1.36, { headingTracking: -0.02 }),
      palette: {
        background: '#ffffff',
        surface: '#f3f3f1',
        text: '#141414',
        muted: '#5c5c58',
        accent: '#141414',
        'accent-ink': '#ffffff',
      },
      // Its own dark pair: the accent is the ink, as in light. A grey one reads muddy as a band or a button.
      dark: {
        background: '#141414',
        surface: '#1f1f1f',
        text: '#eeeeee',
        muted: '#b7b7b7',
        accent: '#eeeeee',
        'accent-ink': '#141414',
      },
      shape: 'square',
      motion: 'calm',
      transition: 'fade',
      transitionSpeed: 'slow',
    },
  },
  {
    id: 'broadsheet',
    label: 'Broadsheet',
    blurb: 'Journals, magazines, long reads',
    theme: {
      preset: 'broadsheet',
      type: type('playfair-display', 'source-serif-4', 700, 1.3, {
        headingTracking: -0.015,
        baseSize: 18,
      }),
      palette: {
        background: '#f8f5ee',
        surface: '#efe9dc',
        text: '#1a1a1a',
        muted: '#514c44',
        accent: '#9b1c1c',
        'accent-ink': '#ffffff',
      },
      // Its own dark pair: the derived one, its accent lifted until small words in it read.
      dark: {
        background: '#16140f',
        surface: '#211f1a',
        text: '#f1eee7',
        muted: '#b7b7b7',
        accent: '#dd5d53',
        'accent-ink': '#1f1f1f',
      },
      shape: 'square',
      motion: 'none',
      transition: 'fade',
    },
  },
  {
    id: 'soft',
    label: 'Soft',
    blurb: 'Wellbeing, coaching, community',
    theme: {
      preset: 'soft',
      type: type('outfit', 'dm-sans', 600, 1.3, { headingTracking: -0.02 }),
      palette: {
        background: '#fbf8f6',
        surface: '#f1ebf6',
        text: '#2a2433',
        muted: '#5f5670',
        accent: '#6d4fc2',
        'accent-ink': '#ffffff',
      },
      // Its own dark pair: the derived one, its accent lifted until small words in it read.
      dark: {
        background: '#151312',
        surface: '#211f1d',
        text: '#f1eeec',
        muted: '#bbb3c7',
        accent: '#8e73e8',
        'accent-ink': '#1f1f1f',
      },
      shape: 'round',
      motion: 'calm',
      transition: 'rise',
    },
  },
  {
    id: 'studio',
    label: 'Studio',
    blurb: 'Agencies, design studios, freelancers',
    theme: {
      preset: 'studio',
      type: type('space-grotesk', 'ibm-plex-sans', 700, 1.32, { headingTracking: -0.04 }),
      palette: {
        background: '#f4f4f0',
        surface: '#ffffff',
        text: '#0d0d0d',
        muted: '#52524c',
        accent: '#2f55e4',
        'accent-ink': '#ffffff',
      },
      // Its own dark pair: the derived one, its accent lifted until small words in it read.
      dark: {
        background: '#141411',
        surface: '#1f1f1d',
        text: '#efefeb',
        muted: '#b7b7b7',
        accent: '#4e7eff',
        'accent-ink': '#1f1f1f',
      },
      shape: 'soft',
      motion: 'snappy',
      transition: 'zoom',
    },
  },
  {
    id: 'night',
    label: 'Night',
    blurb: 'Events, music, after dark',
    theme: {
      preset: 'night',
      type: type('red-hat-display', 'manrope', 800, 1.32, { headingTracking: -0.03 }),
      palette: {
        background: '#0b0f14',
        surface: '#151b23',
        text: '#e6edf3',
        muted: '#9eabb8',
        accent: '#6b96ff',
        'accent-ink': '#0b0f14',
      },
      shape: 'soft',
      motion: 'lively',
      transition: 'fade-through',
    },
  },
  {
    id: 'clean-saas',
    label: 'Clean SaaS',
    blurb: 'Products, apps, start-ups',
    theme: {
      preset: 'clean-saas',
      type: type('inter', 'inter', 700, 1.28, { headingTracking: -0.035, baseSize: 17 }),
      palette: {
        background: '#ffffff',
        surface: '#f5f7fb',
        text: '#0f172a',
        muted: '#475569',
        accent: '#4f46e5',
        'accent-ink': '#ffffff',
      },
      // Its own dark pair: the slate night most product sites wear, the accent lifted a step.
      dark: {
        background: '#0b1120',
        surface: '#141c2f',
        text: '#e8edf6',
        muted: '#a3b0c6',
        accent: '#8b93ff',
        'accent-ink': '#0b1120',
      },
      shape: 'soft',
      motion: 'calm',
      transition: 'slide',
    },
  },
  {
    id: 'botanical',
    label: 'Botanical',
    blurb: 'Florists, gardens, weddings',
    theme: {
      preset: 'botanical',
      type: type('cormorant-garamond', 'work-sans', 600, 1.36, { headingTracking: -0.01 }),
      palette: {
        background: '#f1f3ec',
        surface: '#e3e8da',
        text: '#1f2a1f',
        muted: '#4a5749',
        accent: '#3d6838',
        'accent-ink': '#ffffff',
      },
      // Its own dark pair: a greenhouse at dusk, the leaf green brightened.
      dark: {
        background: '#121a14',
        surface: '#1a241c',
        text: '#eaf0e6',
        muted: '#b0bfaa',
        accent: '#8cc47e',
        'accent-ink': '#121a14',
      },
      shape: 'round',
      motion: 'calm',
      transition: 'fade',
    },
  },
  {
    id: 'coastal',
    label: 'Coastal',
    blurb: 'Travel, hotels, outdoors',
    theme: {
      preset: 'coastal',
      type: type('dm-serif-display', 'dm-sans', 400, 1.33, { headingTracking: -0.02 }),
      palette: {
        background: '#f3f7f8',
        surface: '#e2edf0',
        text: '#0f2a33',
        muted: '#3c5861',
        accent: '#0e6b85',
        'accent-ink': '#ffffff',
      },
      // Its own dark pair: deep water, the sea blue lifted to sky.
      dark: {
        background: '#0d1a20',
        surface: '#13252d',
        text: '#e7f1f4',
        muted: '#a7bec6',
        accent: '#6fb6cf',
        'accent-ink': '#0d1a20',
      },
      shape: 'soft',
      motion: 'calm',
      transition: 'rise',
    },
  },
  {
    id: 'playful',
    label: 'Playful',
    blurb: 'Kids, food trucks, festivals',
    theme: {
      preset: 'playful',
      type: type('nunito', 'nunito', 800, 1.3, { headingTracking: -0.02 }),
      palette: {
        background: '#fff7e6',
        surface: '#ffe9b8',
        text: '#1d1a2f',
        muted: '#4c4763',
        accent: '#ce1854',
        'accent-ink': '#ffffff',
      },
      // Its own dark pair: the derived one, its accent lifted until small words in it read.
      dark: {
        background: '#181309',
        surface: '#241f12',
        text: '#f2eee6',
        muted: '#b6b5ca',
        accent: '#f1436f',
        'accent-ink': '#1f1f1f',
      },
      shape: 'round',
      motion: 'lively',
      transition: 'push',
    },
  },
  {
    id: 'terminal',
    label: 'Terminal',
    blurb: 'Developers, tools, changelogs',
    theme: {
      preset: 'terminal',
      type: type('jetbrains-mono', 'ibm-plex-sans', 700, 1.3, { headingTracking: -0.02 }),
      palette: {
        background: '#0f1110',
        surface: '#1a1d1b',
        text: '#d8f3dc',
        muted: '#9fb8a5',
        accent: '#7ee787',
        'accent-ink': '#0f1110',
      },
      shape: 'square',
      motion: 'snappy',
      transition: 'fade-through',
      transitionSpeed: 'quick',
    },
  },
];

export const DEFAULT_THEME_PRESET = 'clean-saas';

export function themePreset(id: string | undefined): ThemePreset | undefined {
  return THEME_PRESETS.find((p) => p.id === id);
}

/** The theme a site starts with when nothing else is chosen. */
export function defaultSiteTheme(): SiteTheme {
  return structuredClone(themePreset(DEFAULT_THEME_PRESET)!.theme);
}
