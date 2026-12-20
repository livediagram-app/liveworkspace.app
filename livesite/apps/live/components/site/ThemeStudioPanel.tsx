'use client';
// Theme Studio (docs/specs/030-site/theme-studio.md): the site's whole look in one panel from the left rail (a bottom
// sheet on a phone). Presets, Type, Palette, Shape and Motion; Shuffle in the header with the Keep While Shuffling
// chips under it. A small edit commits straight away as one undo step and clears the preset's ring; a preset, a photo
// palette and a shuffle apply through useApplyTheme, with the toast's Compare and Undo.
import { useCallback, useEffect } from 'react';
import { lucideShuffle } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesite/ui';
import { googleFontsHref, setTheme, themeFonts, type SiteTheme } from '@livesite/design/site';
import { setSiteEditor } from './site-editor-store';
import { PanelSection, SitePanel, ToolButton } from './site-ui';
import { useSite } from './useSite';
import { useShuffle } from './useShuffle';
import { loadSiteFonts } from './SiteFrame';
import { KeepChips } from './theme/theme-ui';
import { PresetGrid } from './theme/PresetGrid';
import { TypeSection } from './theme/TypeSection';
import { PaletteSection } from './theme/PaletteSection';
import { DarkModeSection } from './theme/DarkModeSection';
import { ShapeMotionSection } from './theme/ShapeMotionSection';

const ShuffleIcon = lucideGlyph(lucideShuffle, 16);

export function ThemeStudioPanel() {
  const { site, canEdit, commit } = useSite();
  const shuffle = useShuffle();
  const theme = site?.theme;
  useEffect(() => {
    if (theme) loadSiteFonts(googleFontsHref(themeFonts(theme)));
  }, [theme]);
  const edit = useCallback(
    (fn: (t: SiteTheme) => SiteTheme) => commit((s) => setTheme(s, fn(s.theme))),
    [commit],
  );
  if (!site || !theme) return null;
  return (
    <SitePanel
      name="Theme Studio"
      title="Theme Studio"
      side="left"
      width={340}
      onClose={() => setSiteEditor({ panel: null })}
      actions={
        canEdit ? (
          <ToolButton
            label="Shuffle"
            description="Draw a fresh look within what you keep (Shift+S)"
            icon={<ShuffleIcon />}
            showLabel
            onClick={shuffle}
            testId="theme-shuffle"
          />
        ) : null
      }
    >
      <fieldset disabled={!canEdit} className="m-0 min-w-0 border-0 p-0">
        <legend className="sr-only">Theme</legend>
        {canEdit ? (
          <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <KeepChips />
          </div>
        ) : null}
        <PanelSection title="Presets">
          <PresetGrid theme={theme} />
        </PanelSection>
        <PanelSection title="Type">
          <TypeSection site={site} setTheme={edit} />
        </PanelSection>
        <PanelSection title="Palette">
          <PaletteSection theme={theme} setTheme={edit} />
        </PanelSection>
        <PanelSection title="Dark Mode for Visitors">
          <DarkModeSection theme={theme} setTheme={edit} />
        </PanelSection>
        <PanelSection title="Shape and Motion">
          <ShapeMotionSection theme={theme} setTheme={edit} />
        </PanelSection>
      </fieldset>
    </SitePanel>
  );
}
