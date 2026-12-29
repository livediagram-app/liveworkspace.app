'use client';
// Style (docs/specs/030-site/theme-studio.md, site-editor.md "Style"): the site's whole look in the right panel, from
// the Style button at the bottom right (a bottom sheet on a phone), as livedocuments' Style is. One-click presets
// first, each a live mini preview of this site in that look; then Fine Tune, a row per part (Type, Colours, Dark Mode
// for Visitors, Shape and Motion) that opens it with a Back. Shuffle in the header with the Keep While Shuffling chips
// under the presets. A preset and a shuffle apply with the toast's Compare and Undo; a small edit commits straight
// away as one undo step. An Editor's alone.
import { useCallback, useEffect, useMemo } from 'react';
import { lucideChevronLeft, lucideShuffle } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';
import {
  SHAPE_RADII,
  THEME_PRESETS,
  googleFontsHref,
  setTheme,
  siteFont,
  snapWeight,
  themeFonts,
  type SiteTheme,
  bodyFontId,
} from '@livesites/design/site';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor, type StyleView } from '../site-editor-store';
import { SitePanel, ToolButton } from '../site-ui';
import { useSite } from '../useSite';
import { rolledLooks, useApplyTheme, useShuffle } from '../useShuffle';
import { loadSiteFonts } from '../SiteFrame';
import { KeepChips } from '../theme/theme-ui';
import { TypeSection } from '../theme/TypeSection';
import { PaletteSection } from '../theme/PaletteSection';
import { DarkModeSection } from '../theme/DarkModeSection';
import { ShapeMotionSection } from '../theme/ShapeMotionSection';
import { applyPreset, presetInUse } from '../theme/theme-studio-helpers';
import { FineTuneRow } from './FineTuneRow';
import { PresetPreview, previewSite } from './PresetPreview';

const ShuffleIcon = lucideGlyph(lucideShuffle, 16);
const Back = lucideGlyph(lucideChevronLeft, 18);

/** A preview tile's width in the panel, px: two across the 300 px panel. */
const TILE = 128;

const VIEW_TITLE: Record<StyleView, string> = {
  type: 'Type',
  colours: 'Colours',
  dark: 'Dark Mode for Visitors',
  shape: 'Shape and Motion',
};

/** The telemetry type of each part opened (site-editor-chrome.md "Telemetry"). */
const VIEW_EVENT: Record<StyleView, string> = {
  type: 'SiteStyleType',
  colours: 'SiteStyleColours',
  dark: 'SiteStyleDark',
  shape: 'SiteStyleShape',
};

const DARK_LINE = {
  off: 'Off: always light',
  system: "Follows the visitor's system",
  always: 'Always dark',
} as const;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function StylePanel() {
  const { site, canEdit, commit } = useSite();
  const view = useSiteEditor((s) => s.styleView);
  const shuffle = useShuffle();
  const theme = site?.theme;
  useEffect(() => {
    if (theme) loadSiteFonts(googleFontsHref(themeFonts(theme)));
  }, [theme]);
  const edit = useCallback(
    (fn: (t: SiteTheme) => SiteTheme) => commit((s) => setTheme(s, fn(s.theme))),
    [commit],
  );
  if (!site || !theme || !canEdit) return null;
  const close = () => setSiteEditor({ panel: null, styleView: null });
  const open = (v: StyleView) => {
    setSiteEditor({ styleView: v });
    track('UI', 'Opened', VIEW_EVENT[v]);
  };
  return (
    <SitePanel
      name="Style"
      title={view ? VIEW_TITLE[view] : 'Style'}
      help="changingTheme"
      onClose={close}
      leading={
        view ? (
          <button
            type="button"
            data-panel-back=""
            aria-label="Back to Style"
            onClick={() => setSiteEditor({ styleView: null })}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 outline-none hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Back />
          </button>
        ) : undefined
      }
      actions={
        view ? undefined : (
          <ToolButton
            label="Shuffle"
            description="Roll a fresh set of looks to pick from, within what you keep (Shift+S)"
            icon={<ShuffleIcon />}
            showLabel
            onClick={shuffle}
            testId="theme-shuffle"
          />
        )
      }
    >
      {view === 'type' ? (
        <div className="px-4 py-3">
          <TypeSection site={site} setTheme={edit} />
        </div>
      ) : view === 'colours' ? (
        <div className="px-4 py-3">
          <PaletteSection theme={theme} setTheme={edit} />
        </div>
      ) : view === 'dark' ? (
        <div className="px-4 py-3">
          <DarkModeSection theme={theme} setTheme={edit} />
        </div>
      ) : view === 'shape' ? (
        <div className="px-4 py-3">
          <ShapeMotionSection theme={theme} setTheme={edit} />
        </div>
      ) : (
        <StyleHome theme={theme} open={open} />
      )}
    </SitePanel>
  );
}

function StyleHome({ theme, open }: { theme: SiteTheme; open: (v: StyleView) => void }) {
  const { site } = useSite();
  const apply = useApplyTheme();
  const inUse = presetInUse(theme);
  const seed = useSiteEditor((s) => s.stylePicks);
  const keep = useSiteEditor((s) => s.keep);
  // Shuffled, the tiles are looks rolled from the seed (rolled once per seed and what is kept, not per edit), else the
  // named presets.
  const rolled = useMemo(
    () => (seed === null ? null : rolledLooks(theme, keep, seed)),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- a roll holds while the site's look changes under it
    [seed, keep],
  );
  const tiles =
    rolled?.map((look, i) => ({
      id: `rolled-${i}`,
      label: `${siteFont(look.type.heading).label} and ${siteFont(bodyFontId(look.type.body)).label}`,
      blurb: 'A shuffled look',
      look,
      accent: look.palette.accent,
      radius: SHAPE_RADII[look.shape].button,
      ringed: false,
      lead: 'New look',
      layouts: !keep.layout,
      seed: seed! + i,
    })) ??
    THEME_PRESETS.map((preset) => ({
      id: preset.id,
      label: preset.label,
      blurb: preset.blurb,
      look: applyPreset(theme, preset),
      accent: preset.theme.palette.accent,
      radius: SHAPE_RADII[preset.theme.shape].button,
      ringed: inUse === preset.id,
      lead: `${preset.label} theme`,
      layouts: false,
      seed: undefined,
    }));
  // The cut the previews draw: the site's header and first section, the same object while those are unchanged.
  const cut = useMemo(() => (site ? previewSite(site) : null), [site]);
  useEffect(() => {
    loadSiteFonts(googleFontsHref(THEME_PRESETS.flatMap((p) => themeFonts(p.theme))));
  }, []);
  const heading = siteFont(theme.type.heading);
  const body = siteFont(bodyFontId(theme.type.body));
  const p = theme.palette;
  return (
    <div>
      <section aria-labelledby="style-presets" className="px-4 pb-3 pt-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3
            id="style-presets"
            className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
          >
            {rolled ? 'Shuffled Looks' : 'Presets'}
          </h3>
          {rolled ? (
            <button
              type="button"
              onClick={() => setSiteEditor({ stylePicks: null })}
              className="cursor-pointer rounded px-1 py-0.5 text-xs font-semibold text-cyan-700 outline-none hover:bg-cyan-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-cyan-300 dark:hover:bg-cyan-400/10"
            >
              Back to Presets
            </button>
          ) : null}
        </div>
        <ul
          className="grid grid-cols-2 gap-x-2 gap-y-3"
          aria-label={rolled ? 'Shuffled Looks' : 'Presets'}
        >
          {tiles.map((tile) => (
            <li key={tile.id}>
              <button
                type="button"
                aria-pressed={tile.ringed}
                aria-label={`${tile.label}: ${tile.blurb}`}
                data-style-preset={tile.id}
                onClick={() => {
                  apply(tile.look, tile.lead, { layouts: tile.layouts, seed: tile.seed });
                  track('Theme', 'Changed', rolled ? 'SiteShuffle' : 'SitePreset');
                }}
                className="group/preset flex w-full cursor-pointer flex-col gap-1.5 rounded-lg text-left outline-none"
              >
                <span
                  className={`block overflow-hidden rounded-lg transition-[box-shadow,translate] duration-micro motion-reduce:transition-none group-hover/preset:-translate-y-px group-active/preset:translate-y-0 group-focus-visible/preset:ring-2 group-focus-visible/preset:ring-brand-500 group-focus-visible/preset:ring-offset-2 dark:group-focus-visible/preset:ring-offset-slate-900 ${
                    tile.ringed
                      ? 'ring-2 ring-brand-600 ring-offset-2 ring-offset-white dark:ring-brand-400 dark:ring-offset-slate-900'
                      : 'ring-1 ring-slate-200 group-hover/preset:shadow-md group-hover/preset:ring-slate-300 dark:ring-slate-700 dark:group-hover/preset:ring-slate-600'
                  }`}
                >
                  {cut ? <PresetPreview cut={cut} theme={tile.look} width={TILE} /> : null}
                </span>
                <span className="flex items-center gap-1.5 px-0.5">
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0"
                    style={{ background: tile.accent, borderRadius: Math.min(tile.radius, 3) }}
                  />
                  <span className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                    {tile.label}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <KeepChips />
        </div>
      </section>
      <section
        aria-labelledby="style-fine-tune"
        className="border-t border-slate-100 px-2 pb-3 pt-3 dark:border-slate-800"
      >
        <h3
          id="style-fine-tune"
          className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
        >
          Fine Tune
        </h3>
        <FineTuneRow
          title="Type"
          line={`${heading.label} and ${body.label}`}
          onOpen={() => open('type')}
          art={
            <span
              className="text-lg leading-none text-slate-800 dark:text-slate-100"
              style={{
                fontFamily: heading.stack,
                fontWeight: snapWeight(theme.type.heading, theme.type.headingWeight),
              }}
            >
              Aa
            </span>
          }
        />
        <FineTuneRow
          title="Colours"
          line={`Accent ${p.accent.toUpperCase()}`}
          onOpen={() => open('colours')}
          art={
            <span className="grid size-full grid-cols-2">
              <span style={{ background: p.background }} />
              <span style={{ background: p.accent }} />
              <span style={{ background: p.text }} />
              <span style={{ background: p.muted }} />
            </span>
          }
        />
        <FineTuneRow
          title="Dark Mode for Visitors"
          line={DARK_LINE[theme.darkMode ?? 'off']}
          onOpen={() => open('dark')}
          art={
            <span className="grid size-full grid-cols-2">
              <span style={{ background: p.background }} />
              <span className="bg-slate-900" />
            </span>
          }
        />
        <FineTuneRow
          title="Shape and Motion"
          line={`${cap(theme.shape)} corners, ${theme.motion === 'none' ? 'still' : `${theme.motion} motion`}`}
          onOpen={() => open('shape')}
          art={
            <span
              className="block h-4 w-6"
              style={{
                background: p.accent,
                borderRadius: Math.min(SHAPE_RADII[theme.shape].button, 8),
              }}
            />
          }
        />
      </section>
    </div>
  );
}
