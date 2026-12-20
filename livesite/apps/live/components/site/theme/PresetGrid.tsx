'use client';
// The preset tiles (docs/specs/030-site/theme-studio.md "Presets"): each drawn in its own type and palette, its name in
// its heading face over its background, an accent swatch and a line on what it suits. Pressing one applies it as one
// undo step; the tile of the theme in use is ringed until the theme is changed.
import { useEffect } from 'react';
import {
  googleFontsHref,
  siteFont,
  snapWeight,
  SHAPE_RADII,
  THEME_PRESETS,
  type SiteTheme,
} from '@livesite/design/site';
import { track } from '@/lib/telemetry';
import { loadSiteFonts } from '../SiteFrame';
import { useApplyTheme } from '../useShuffle';
import { applyPreset, presetInUse } from './theme-studio-helpers';

export function PresetGrid({ theme }: { theme: SiteTheme }) {
  const apply = useApplyTheme();
  const inUse = presetInUse(theme);
  useEffect(() => {
    loadSiteFonts(googleFontsHref(THEME_PRESETS.map((p) => p.theme.type.heading)));
  }, []);
  return (
    <ul className="grid grid-cols-2 gap-2" aria-label="Presets">
      {THEME_PRESETS.map((preset) => {
        const t = preset.theme;
        const ringed = inUse === preset.id;
        const face = siteFont(t.type.heading);
        return (
          <li key={preset.id}>
            <button
              type="button"
              aria-pressed={ringed}
              aria-label={`${preset.label}: ${preset.blurb}`}
              onClick={() => {
                apply(applyPreset(theme, preset), `${preset.label} theme`);
                track('Theme', 'Changed', 'SitePreset');
              }}
              style={{ background: t.palette.background, color: t.palette.text }}
              className={`flex h-full min-h-[84px] w-full cursor-pointer flex-col items-start gap-1.5 rounded-lg border p-2.5 text-left transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                ringed
                  ? 'border-transparent ring-2 ring-brand-600 ring-offset-2 ring-offset-white dark:ring-brand-400 dark:ring-offset-slate-900'
                  : 'border-slate-200 hover:shadow-md dark:border-slate-700'
              }`}
            >
              <span
                className="block w-full truncate text-[17px] leading-tight"
                style={{
                  fontFamily: face.stack,
                  fontWeight: snapWeight(t.type.heading, t.type.headingWeight),
                  letterSpacing: `${t.type.headingTracking}em`,
                  textTransform: t.type.headingUpper ? 'uppercase' : undefined,
                }}
              >
                {preset.label}
              </span>
              <span className="flex w-full items-center gap-1.5">
                <span
                  aria-hidden
                  className="h-3 w-6 shrink-0"
                  style={{
                    background: t.palette.accent,
                    borderRadius: Math.min(SHAPE_RADII[t.shape].button, 6),
                  }}
                />
                <span
                  className="min-w-0 truncate text-[11px] leading-snug"
                  style={{ color: t.palette.muted }}
                >
                  {preset.blurb}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
