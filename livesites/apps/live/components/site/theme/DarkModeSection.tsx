'use client';
// Dark Mode for Visitors (docs/specs/030-site/theme-studio.md "Dark Mode for Visitors"): whether the published site
// turns dark, never, with the visitor's system, or always; the dark palette it turns to (the theme's own dark pair,
// or one made from its light palette), and whether that passes the contrast check. The frames preview it from the
// site toolbar's Light and Dark switch.
import { useMemo } from 'react';
import { lucideCircleCheck, lucideTriangleAlert } from '@liveworkspace/icons/lucide';
import { Button, SegmentedToggle, lucideGlyph } from '@livesites/ui';
import {
  failWords,
  siteContrast,
  darkPalette,
  isDark,
  PALETTE_ROLE_LABELS,
  PALETTE_ROLES,
  type DarkMode,
  type Site,
  type SiteTheme,
} from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { Switch } from './theme-ui';
import { setDarkMode } from './theme-studio-helpers';

const Pass = lucideGlyph(lucideCircleCheck, 16);
const Warn = lucideGlyph(lucideTriangleAlert, 14);

const MODES: { value: DarkMode; label: string; description: string }[] = [
  { value: 'off', label: 'Off', description: 'The site is always drawn in its light palette' },
  {
    value: 'system',
    label: 'Follow System',
    description: "Dark when the visitor's device is set to dark",
  },
  { value: 'always', label: 'Always', description: 'Dark for every visitor' },
];

export function DarkModeSection({
  site,
  setTheme,
}: {
  site: Site;
  setTheme: (fn: (t: SiteTheme) => SiteTheme) => void;
}) {
  const { theme } = site;
  const mode = theme.darkMode ?? 'off';
  const alreadyDark = isDark(theme.palette.background);
  const dark = darkPalette(theme);
  const scheme = useSiteEditor((s) => s.scheme);
  const shown = !alreadyDark && (mode !== 'off' || scheme === 'dark');
  const failing = useMemo(() => (shown ? siteContrast(site, ['dark']) : []), [site, shown]);
  const worst = failing[0] && failWords(site, failing[0], kindLabel);
  const more = failing.length - 1;
  return (
    <div className="space-y-2.5">
      <SegmentedToggle
        label="Dark Mode for Visitors"
        fill
        value={mode}
        onChange={(next) => {
          setTheme((t) => setDarkMode(t, next));
          // The frames show what was just chosen: dark for Always, the dark palette to check for Follow System.
          setSiteEditor({ scheme: next === 'off' ? 'light' : 'dark' });
          track('Theme', 'Changed', 'SiteDarkMode');
        }}
        options={MODES}
      />
      {mode !== 'always' && !alreadyDark ? (
        <Switch
          label="Preview Dark"
          description={
            mode === 'off'
              ? 'Draw the frames in the dark palette Follow System or Always would give. Changes nothing on the site.'
              : 'Draw the frames in the dark palette, as a visitor whose device is set to dark sees it. Changes nothing on the site.'
          }
          on={scheme === 'dark'}
          onChange={(on) => setSiteEditor({ scheme: on ? 'dark' : 'light' })}
        />
      ) : null}
      {mode === 'off' && scheme !== 'dark' ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Visitors always see the light palette.
        </p>
      ) : alreadyDark ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          This palette is dark already, so visitors see it either way.
        </p>
      ) : (
        <>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {theme.dark
              ? "The theme's own dark palette."
              : 'A dark palette made from the light one.'}
            {mode === 'off'
              ? ' Visitors see the light palette until Follow System or Always is on.'
              : ''}
          </p>
          <ul aria-label="Dark Palette" className="flex gap-1.5">
            {PALETTE_ROLES.map((role) => (
              <li
                key={role}
                role="img"
                aria-label={`${PALETTE_ROLE_LABELS[role]} ${dark[role]}`}
                className="h-8 flex-1 rounded-md border border-slate-200 dark:border-slate-700"
                style={{ background: dark[role] }}
              />
            ))}
          </ul>
          {failing.length ? (
            <div role="status" className="flex items-start gap-2 text-xs">
              <span className="mt-px shrink-0 text-amber-600 dark:text-amber-400">
                <Warn />
              </span>
              <p className="min-w-0 flex-1 break-words text-slate-700 dark:text-slate-200">
                {worst!.what} is hard to read
                {more > 0 ? `, and ${more} more colour ${more === 1 ? 'pair' : 'pairs'}` : ''}.
                {mode === 'off' ? ' Colours fixes this once Follow System or Always is on.' : ''}
              </p>
              {mode === 'off' ? null : (
                <Button
                  variant="ghost"
                  size="xs"
                  className="min-h-11 shrink-0 cursor-pointer md:-mt-1.5 md:min-h-7"
                  onClick={() => setSiteEditor({ styleView: 'colours' })}
                >
                  Fix in Colours
                </Button>
              )}
            </div>
          ) : (
            <p
              role="status"
              className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
            >
              <Pass />
              All Text Passes Contrast in the Dark
            </p>
          )}
        </>
      )}
    </div>
  );
}
