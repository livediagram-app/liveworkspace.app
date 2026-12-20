'use client';
// The Theme flyout's body (docs/specs/004-interface-design/site-editor.md "The category bar"): the twelve presets as a
// picture grid, each drawn in its own type and colours, the one in use ringed, a press applying it as Theme Studio's
// tiles do; then Fine-Tune, Type, Palette, Shape and Motion with the theme's values, each opening Theme Studio at that
// part (on a phone, Remix the Look too). The footer names the pointed-at preset and what a press does.
import { useEffect, useState, type ReactNode } from 'react';
import {
  googleFontsHref,
  siteFont,
  snapWeight,
  SHAPE_RADII,
  THEME_PRESETS,
  type Site,
  type ThemePreset,
} from '@livesite/design/site';
import {
  lucideDices,
  lucidePalette,
  lucideSquareDashed,
  lucideType,
  lucideZap,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesite/ui';
import {
  CardTile,
  FlyoutFooter,
} from '@liveworkspace/workbench/components/palette/category-flyout-items';
import { FlyoutGroupTitle } from '@liveworkspace/workbench/components/palette/CategoryFlyout';
import { onFlyoutArrowKey } from '@liveworkspace/workbench/components/palette/category-flyout-keys';
import { track } from '@/lib/telemetry';
import { loadSiteFonts } from '../SiteFrame';
import { useApplyTheme } from '../useShuffle';
import { setSiteEditor, type ThemePart } from '../site-editor-store';
import { applyPreset, presetInUse } from '../theme/theme-studio-helpers';
import { motionSummary, paletteSummary, shapeSummary, typeSummary } from './theme-summary';

const g = (icon: Parameters<typeof lucideGlyph>[0]) => {
  const Glyph = lucideGlyph(icon, 18);
  return <Glyph />;
};
const PART_GLYPHS: Record<ThemePart | 'remix', ReactNode> = {
  type: g(lucideType),
  palette: g(lucidePalette),
  shape: g(lucideSquareDashed),
  motion: g(lucideZap),
  remix: g(lucideDices),
};

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function ThemeFlyout({
  site,
  canEdit,
  phone,
  onDone,
}: {
  site: Site;
  canEdit: boolean;
  phone: boolean;
  // A preset applied or a part chosen: the flyout closes.
  onDone: () => void;
}) {
  const apply = useApplyTheme();
  const theme = site.theme;
  const inUse = presetInUse(theme);
  const [pointed, setPointed] = useState<ThemePreset | null>(null);
  useEffect(() => {
    loadSiteFonts(googleFontsHref(THEME_PRESETS.map((p) => p.theme.type.heading)));
  }, []);
  const current = THEME_PRESETS.find((p) => p.id === inUse)?.label ?? 'your own theme';
  const open = (part: ThemePart) => {
    setSiteEditor({ panel: 'theme', themePart: part, insertAt: null });
    onDone();
  };
  const parts: { id: ThemePart; label: string; value: string }[] = [
    { id: 'type', label: 'Type', value: typeSummary(theme) },
    { id: 'palette', label: 'Palette', value: paletteSummary(theme) },
    { id: 'shape', label: 'Shape', value: shapeSummary(theme) },
    { id: 'motion', label: 'Motion', value: motionSummary(theme) },
  ];
  return (
    <div className="flex flex-col">
      <div
        className="flex flex-col gap-3 p-3"
        onKeyDown={(e) => onFlyoutArrowKey(e, e.currentTarget)}
      >
        <section aria-label="Presets">
          <FlyoutGroupTitle>Presets</FlyoutGroupTitle>
          <ul className="grid grid-cols-4 gap-1.5 phone:grid-cols-3">
            {THEME_PRESETS.map((preset) => {
              const t = preset.theme;
              const ringed = inUse === preset.id;
              return (
                <li key={preset.id} className="flex">
                  <button
                    type="button"
                    data-flyout-item=""
                    aria-pressed={ringed}
                    aria-label={`${preset.label}: ${preset.blurb}`}
                    aria-disabled={canEdit ? undefined : true}
                    onPointerEnter={() => setPointed(preset)}
                    onFocus={() => setPointed(preset)}
                    onClick={() => {
                      if (!canEdit) return;
                      apply(applyPreset(theme, preset), `${preset.label} theme`);
                      track('Theme', 'Changed', 'SitePreset');
                      onDone();
                    }}
                    className={`group flex w-full flex-col items-center gap-1 rounded-xl p-1 text-center ring-1 transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-500 ${
                      canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                    } ${
                      ringed
                        ? 'bg-brand-50 ring-brand-300 dark:bg-brand-500/20 dark:ring-brand-500/50'
                        : 'ring-transparent hover:bg-slate-50 hover:ring-slate-200 dark:hover:bg-slate-800/70 dark:hover:ring-slate-700'
                    }`}
                  >
                    <span
                      aria-hidden
                      style={{ background: t.palette.background, color: t.palette.text }}
                      className="flex h-12 w-full flex-col items-center justify-center gap-1 rounded-lg ring-1 ring-slate-900/10 dark:ring-white/10"
                    >
                      <span
                        className="text-[17px] leading-none"
                        style={{
                          fontFamily: siteFont(t.type.heading).stack,
                          fontWeight: snapWeight(t.type.heading, t.type.headingWeight),
                        }}
                      >
                        Aa
                      </span>
                      <span className="flex gap-1">
                        <span
                          className="h-1.5 w-3"
                          style={{
                            background: t.palette.accent,
                            borderRadius: Math.min(SHAPE_RADII[t.shape].button, 3),
                          }}
                        />
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: t.palette.muted }}
                        />
                      </span>
                    </span>
                    <span className="w-full truncate text-[11px] font-medium leading-tight text-slate-700 dark:text-slate-200">
                      {preset.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        <section aria-label="Fine-Tune">
          <FlyoutGroupTitle>Fine-Tune</FlyoutGroupTitle>
          <ul className="grid grid-cols-2 gap-1 phone:grid-cols-1">
            {parts.map((p) => (
              <li key={p.id} className="flex">
                <CardTile
                  data-flyout-item=""
                  aria-label={`${p.label}: ${p.value}. Opens Theme Studio.`}
                  onPointerEnter={() => setPointed(null)}
                  onClick={() => open(p.id)}
                  active={false}
                  plate={PART_GLYPHS[p.id]}
                  name={p.label}
                  blurb={p.value}
                />
              </li>
            ))}
            {phone && canEdit ? (
              <li className="flex">
                <CardTile
                  data-flyout-item=""
                  onClick={() => {
                    setSiteEditor({ panel: 'remix', insertAt: null });
                    onDone();
                  }}
                  active={false}
                  plate={PART_GLYPHS.remix}
                  name="Remix the Look"
                  blurb="Six fresh takes on your home page."
                />
              </li>
            ) : null}
          </ul>
        </section>
      </div>
      <FlyoutFooter
        item={
          pointed
            ? {
                name: pointed.label,
                text: canEdit
                  ? `Click to restyle all ${plural(site.pages.length, 'page')}. Undo brings ${current} back.`
                  : 'Only an Editor can change the theme.',
              }
            : null
        }
        hint="Try a preset on every page, or fine-tune one part in Theme Studio."
        touchHint="Tap a preset to try it on every page."
      />
    </div>
  );
}
