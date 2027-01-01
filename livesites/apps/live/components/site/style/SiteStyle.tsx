'use client';
// Style (docs/specs/004-interface-design/site-editor.md "Style", docs/specs/030-site/theme-studio.md): the site's whole
// look in livedocuments' Style popover, rising from the bottom-right Style button (a bottom sheet on a phone). Its home
// is livedocuments' layout: the parts of the look as cards, two to a row (Type, Colours, Dark Mode for Visitors, Shape
// and Motion, Page Transitions across both), each opening in place with the header's back button; then the presets in the shared paged carousel
// with Shuffle in its heading and Keep While Shuffling under it. A preset and a shuffled look apply with the toast's
// Compare and Undo; a small edit commits straight away as one undo step. An Editor's alone.
//
// It passes presses through: a press on the frame still selects there, which closes Style and opens that selection's
// Design (site-editor-store's takesPanel). Escape is the site's keys' (site-keys.ts escapeStep): a part back to the
// home, then closed.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PAGE_TRANSITION_LABELS,
  SHAPE_RADII,
  THEME_PRESETS,
  bodyFontId,
  googleFontsHref,
  setTheme,
  siteFont,
  snapWeight,
  themeFonts,
  type SiteTheme,
} from '@livesites/design/site';
import { AnimatedHeightBox } from '@liveworkspace/workbench/components/primitives/AnimatedHeightBox';
import { PagedCarousel } from '@liveworkspace/workbench/components/primitives/PagedCarousel';
import { TabStylePopover } from '@liveworkspace/workbench/components/dialogs/tab-style/TabStylePopover';
import {
  StyleCard,
  StyleShuffleHeading,
} from '@liveworkspace/workbench/components/dialogs/tab-style/StyleCard';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { placeFocus } from '@liveworkspace/ui';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor, type StyleView } from '../site-editor-store';
import { useSite } from '../useSite';
import {
  applyLook,
  rolledLayouts,
  rolledLooks,
  useApplyTheme,
  useShuffle,
  type RolledLayouts,
} from '../useShuffle';
import { loadSiteFonts } from '../SiteFrame';
import { KeepChips } from '../theme/theme-ui';
import { TypeSection } from '../theme/TypeSection';
import { PaletteSection } from '../theme/PaletteSection';
import { DarkModeSection } from '../theme/DarkModeSection';
import { ShapeMotionSection } from '../theme/ShapeMotionSection';
import { PageTransitionSection } from '../theme/PageTransitionSection';
import { applyPreset, presetInUse } from '../theme/theme-studio-helpers';
import { PresetPreview, previewSite } from './PresetPreview';

/** A preview tile's width before it is measured, px: three across the 44 rem popover. */
const TILE = 200;

/** A press on these keeps Style open: the bottom-right cluster it rises from (Undo, Redo, Zoom, the Style button that
 *  toggles it) and the toasts (a theme's Compare and Undo). */
export const STYLE_KEEPS_OPEN_ON = '[data-zoom-cluster], [data-toast-stack]';

/** The Style button in the bottom-right cluster (ThemeStrip), which the focus goes back to. */
const STYLE_BUTTON = '[data-tour-id="canvas-theme"]';

const VIEW_TITLE: Record<StyleView, string> = {
  type: 'Type',
  colours: 'Colours',
  dark: 'Dark Mode for Visitors',
  shape: 'Shape and Motion',
  transition: 'Page Transitions',
};

/** The header's line for each screen. */
const VIEW_LINE: Record<StyleView | 'home', string> = {
  home: 'Pick a look for the whole site, then fine-tune any part of it.',
  type: 'The faces, weights and sizes every page sets its words in.',
  colours: 'The six colours every page draws in.',
  dark: 'What visitors whose device is set to dark see.',
  shape: 'The corners of cards and buttons, and how sections arrive.',
  transition: 'How one page gives way to the next as visitors move around the site.',
};

/** The telemetry type of each part opened (site-editor-chrome.md "Telemetry"). */
const VIEW_EVENT: Record<StyleView, string> = {
  type: 'SiteStyleType',
  colours: 'SiteStyleColours',
  dark: 'SiteStyleDark',
  shape: 'SiteStyleShape',
  transition: 'SiteStyleTransition',
};

const DARK_LINE = {
  off: 'Off: always light',
  system: "Follows the visitor's system",
  always: 'Always dark',
} as const;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The Page Transitions card's value: "Fade, standard", or "None". */
const transitionLine = (theme: SiteTheme) =>
  theme.transition && theme.transition !== 'none'
    ? `${PAGE_TRANSITION_LABELS[theme.transition]}, ${theme.transitionSpeed ?? 'standard'}`
    : 'None';
const motionLine = (motion: SiteTheme['motion']) =>
  motion === 'none' ? 'still' : `${motion} motion`;
const pairing = (look: SiteTheme) =>
  `${siteFont(look.type.heading).label} and ${siteFont(bodyFontId(look.type.body)).label}`;

export function SiteStyle() {
  const { site, canEdit, commit } = useSite();
  const view = useSiteEditor((s) => s.styleView);
  // How the next screen arrives: a part slides in from the right, the home back from the left.
  const [enter, setEnter] = useState<'fade' | 'forward' | 'back'>('fade');
  const theme = site?.theme;
  useEffect(() => {
    if (theme) loadSiteFonts(googleFontsHref(themeFonts(theme)));
  }, [theme]);
  // Closed, the focus goes to the Style button whatever opened Style: the search, a shortcut or a field of the right
  // panel is gone by then. Only when it went with the popover, never from where the person has since pressed.
  useEffect(
    () => () => {
      const now = document.activeElement;
      if (now && now !== document.body) return;
      const button = document.querySelector<HTMLElement>(STYLE_BUTTON);
      if (button) placeFocus(button, { preventScroll: true });
    },
    [],
  );
  const edit = useCallback(
    (fn: (t: SiteTheme) => SiteTheme) => commit((s) => setTheme(s, fn(s.theme))),
    [commit],
  );
  if (!site || !theme || !canEdit) return null;
  const close = () => setSiteEditor({ panel: null, styleView: null });
  const open = (v: StyleView) => {
    setEnter('forward');
    setSiteEditor({ styleView: v });
    track('UI', 'Opened', VIEW_EVENT[v]);
  };
  const home = () => {
    setEnter('back');
    setSiteEditor({ styleView: null });
  };
  return (
    <TabStylePopover
      label="Style"
      title={view ? VIEW_TITLE[view] : 'Style'}
      subtitle={VIEW_LINE[view ?? 'home']}
      help={<HelpArticleLink article="changingTheme" variant="header" />}
      onClose={close}
      onBack={view ? home : undefined}
      backLabel="Back to Style"
      // The site's keys own Escape: a part back to the home, then closed (site-keys.ts).
      escape={false}
      passThrough={{ keepOpenOn: STYLE_KEEPS_OPEN_ON }}
    >
      <div data-site-style={view ?? 'home'} className="contents">
        <AnimatedHeightBox viewKey={view ?? 'home'} enter={enter}>
          {view === 'type' ? (
            <div className="pt-3">
              <TypeSection site={site} setTheme={edit} />
            </div>
          ) : view === 'colours' ? (
            <div className="pt-3">
              <PaletteSection site={site} setTheme={edit} commit={commit} />
            </div>
          ) : view === 'dark' ? (
            <div className="pt-3">
              <DarkModeSection site={site} setTheme={edit} />
            </div>
          ) : view === 'shape' ? (
            <div className="pt-3">
              <ShapeMotionSection theme={theme} setTheme={edit} />
            </div>
          ) : view === 'transition' ? (
            <div className="pt-3">
              <PageTransitionSection theme={theme} setTheme={edit} />
            </div>
          ) : (
            <StyleHome theme={theme} open={open} />
          )}
        </AnimatedHeightBox>
      </div>
    </TabStylePopover>
  );
}

function StyleHome({ theme, open }: { theme: SiteTheme; open: (v: StyleView) => void }) {
  const heading = siteFont(theme.type.heading);
  const body = siteFont(bodyFontId(theme.type.body));
  const p = theme.palette;
  return (
    <div className="mt-3 flex flex-col gap-4">
      {/* The parts of the look, two to a row as livedocuments' cards are (StyleCard), one to a row on a phone, where
          two would cut every value short. */}
      <div className="px-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" data-site-style-cards="">
          <StyleCard
            label="Type"
            value={`${heading.label} and ${body.label}`}
            onClick={() => open('type')}
            data-fine-tune="Type"
            thumb={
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
          <StyleCard
            label="Colours"
            value={`Accent ${p.accent.toUpperCase()}`}
            onClick={() => open('colours')}
            data-fine-tune="Colours"
            thumbClassName=""
            thumb={
              <span className="grid size-full grid-cols-2">
                <span style={{ background: p.background }} />
                <span style={{ background: p.accent }} />
                <span style={{ background: p.text }} />
                <span style={{ background: p.muted }} />
              </span>
            }
          />
          <StyleCard
            label="Dark Mode for Visitors"
            value={DARK_LINE[theme.darkMode ?? 'off']}
            onClick={() => open('dark')}
            data-fine-tune="Dark Mode for Visitors"
            thumbClassName=""
            thumb={
              <span className="grid size-full grid-cols-2">
                <span style={{ background: p.background }} />
                <span className="bg-slate-900" />
              </span>
            }
          />
          <StyleCard
            label="Shape and Motion"
            value={`${cap(theme.shape)} corners, ${motionLine(theme.motion)}`}
            onClick={() => open('shape')}
            data-fine-tune="Shape and Motion"
            thumb={
              <span
                className="block h-3.5 w-7"
                style={{
                  background: p.accent,
                  borderRadius: Math.min(SHAPE_RADII[theme.shape].button, 7),
                }}
              />
            }
          />
          {/* The fifth card across both columns, so the rows stay even. */}
          <div className="sm:col-span-2">
            <StyleCard
              label="Page Transitions"
              value={transitionLine(theme)}
              onClick={() => open('transition')}
              data-fine-tune="Page Transitions"
              thumb={
                <span className="relative block h-5 w-7">
                  <span
                    className="absolute left-0 top-0 block h-3.5 w-5 rounded-sm ring-1 ring-black/10"
                    style={{ background: p.surface }}
                  />
                  <span
                    className="absolute bottom-0 right-0 block h-3.5 w-5 rounded-sm"
                    style={{ background: p.accent }}
                  />
                </span>
              }
            />
          </div>
        </div>
      </div>
      <Presets theme={theme} />
    </div>
  );
}

type Tile = {
  id: string;
  label: string;
  // Under the name: the preset's type pairing, or a shuffled look's corners and motion.
  line: string;
  // The accessible name's line: what a preset suits, or the shuffled look's line.
  blurb: string;
  look: SiteTheme;
  ringed: boolean;
  lead: string;
  // A shuffled look's layouts, rolled with it: what its preview draws and a press applies.
  layouts: RolledLayouts | null;
  // What its preview draws: the site's header and first section, a shuffled look's in its layouts.
  cut: ReturnType<typeof previewSite>;
};

/** The presets, or a shuffle's looks, six at a time in the shared carousel, as livedocuments' Quick Picks are. */
function Presets({ theme }: { theme: SiteTheme }) {
  const { site } = useSite();
  const apply = useApplyTheme();
  const shuffle = useShuffle();
  const phone = useIsMobileViewport();
  const inUse = presetInUse(theme);
  const seed = useSiteEditor((s) => s.stylePicks);
  const keep = useSiteEditor((s) => s.keep);
  // Shuffled, the tiles are looks rolled from the seed with their layouts, once per seed, from the site and the chips
  // as they were then: applying one, or pressing a chip, changes the next roll, never this one (theme-studio.md
  // "Shuffle").
  const rolled = useMemo(
    () =>
      seed === null || !site
        ? null
        : rolledLooks(theme, keep, seed).map((look, i) => ({
            look,
            layouts: keep.layout ? null : rolledLayouts(site, seed + i),
          })),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- a roll holds while the site and the chips change under it
    [seed],
  );
  // The cut the previews draw: the site's header and first section, the same object while those are unchanged.
  const cut = useMemo(() => (site ? previewSite(site) : null), [site]);
  // A shuffled tile's cut in its own layouts, so it draws what a press on it gives.
  const cuts = useMemo(
    () =>
      cut && rolled
        ? rolled.map(({ look, layouts }) => ({ ...cut, site: applyLook(cut.site, look, layouts) }))
        : null,
    [cut, rolled],
  );
  const current = JSON.stringify(theme);
  const tiles: Tile[] =
    rolled?.map(({ look, layouts }, i) => {
      const line = `${cap(look.shape)} corners, ${motionLine(look.motion)}`;
      return {
        id: `rolled-${i}`,
        label: pairing(look),
        line,
        blurb: line,
        look,
        ringed: JSON.stringify(look) === current,
        lead: 'New look',
        layouts,
        cut: cuts?.[i] ?? cut,
      };
    }) ??
    THEME_PRESETS.map((preset) => ({
      id: preset.id,
      label: preset.label,
      line: pairing(preset.theme),
      blurb: preset.blurb,
      look: applyPreset(theme, preset),
      ringed: inUse === preset.id,
      lead: `${preset.label} theme`,
      layouts: null,
      cut,
    }));
  useEffect(() => {
    loadSiteFonts(googleFontsHref(THEME_PRESETS.flatMap((p) => themeFonts(p.theme))));
  }, []);
  const title = rolled ? 'Shuffled Looks' : 'Presets';
  return (
    <section aria-label={title} data-site-style-presets="" className="flex flex-col gap-2 px-2">
      <PagedCarousel
        // A fresh roll (or back to the presets) opens on its first page.
        key={seed ?? 'presets'}
        items={tiles}
        perPage={6}
        label={title}
        heading={
          <StyleShuffleHeading
            title={title}
            shuffleData={{ 'data-testid': 'theme-shuffle' }}
            onShuffle={shuffle}
            controls={
              <>
                {rolled ? (
                  <button
                    type="button"
                    onClick={() => setSiteEditor({ stylePicks: null })}
                    className="cursor-pointer whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Back to Presets
                  </button>
                ) : null}
                {/* Remix, the six-take carousel, is a phone's (theme-studio.md "Shuffle and Remix"). */}
                {phone ? (
                  <button
                    type="button"
                    onClick={() => setSiteEditor({ panel: 'remix', styleView: null })}
                    className="cursor-pointer whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Remix
                  </button>
                ) : null}
              </>
            }
          />
        }
        gridClass="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
        renderItem={(tile) => (
          <button
            key={tile.id}
            type="button"
            aria-pressed={tile.ringed}
            aria-label={`${tile.label}: ${tile.blurb}`}
            data-style-preset={tile.id}
            onClick={() => {
              apply(tile.look, tile.lead, { layouts: tile.layouts });
              track('Theme', 'Changed', rolled ? 'SiteShuffle' : 'SitePreset');
            }}
            className="group relative flex cursor-pointer flex-col gap-0.5 rounded-lg p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <span
              className={`relative mb-0.5 block w-full overflow-hidden rounded-md transition-shadow ${tile.ringed ? 'ring-2 ring-brand-500 dark:ring-brand-400' : 'ring-1 ring-slate-200 group-hover:ring-slate-300 dark:ring-slate-700 dark:group-hover:ring-slate-500'}`}
            >
              {tile.cut ? <PresetPreview cut={tile.cut} theme={tile.look} width={TILE} /> : null}
            </span>
            {/* One line, cut, for a preset and a shuffled look alike (a shuffled look's name is its pairing, whole in
                the tile's label): a name that wrapped made that page of tiles taller, and Shuffle moved the popover. */}
            <span
              data-style-preset-name
              className="truncate px-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200"
            >
              {tile.label}
            </span>
            <span className="truncate px-0.5 text-[10px] text-slate-500 dark:text-slate-400">
              {tile.line}
            </span>
          </button>
        )}
      />
      <div className="px-1 pt-1">
        <KeepChips />
      </div>
    </section>
  );
}
