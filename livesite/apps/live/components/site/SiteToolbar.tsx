'use client';
// A site tab's toolbar (docs/specs/004-interface-design/site-editor.md "Chrome"): in the palette's place at the top of
// the canvas, the same card, the same 36px controls. Pages, Sections and Theme open their panels; Shuffle draws a new
// look; the frames switch shows or hides Tablet (on a phone, one button steps through the width drawn, and Shuffle
// lives in Remix the Look). Design opens the selected
// thing's settings on a phone, where there is no room for the panel beside the canvas.
import { useRef, type ReactNode } from 'react';
import {
  lucideFileText,
  lucideLayers,
  lucideMonitor,
  lucidePalette,
  lucidePlus,
  lucideShuffle,
  lucideSmartphone,
  lucideSlidersHorizontal,
  lucideSunMoon,
  lucideTablet,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesite/ui';
import { TOOLBAR_DIVIDER } from '@liveworkspace/workbench/components/chrome/toolbar-surface';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import type { Breakpoint } from '@livesite/design/site';
import { CARD_CLASS, StripRow } from '@/components/palette/ToolbarStripRow';
import { setSiteEditor, useSiteEditor, type SitePanel } from './site-editor-store';
import { ToolButton } from './site-ui';
import { useShuffle } from './useShuffle';
import { useSite } from './useSite';

const PagesIcon = lucideGlyph(lucideFileText, 18);
const SectionsIcon = lucideGlyph(lucidePlus, 18);
const ThemeIcon = lucideGlyph(lucidePalette, 18);
const ShuffleIcon = lucideGlyph(lucideShuffle, 18);
const DesignIcon = lucideGlyph(lucideSlidersHorizontal, 18);
const LayersIcon = lucideGlyph(lucideLayers, 18);
const DarkIcon = lucideGlyph(lucideSunMoon, 18);
const FRAME_ICONS: Record<Breakpoint, ReturnType<typeof lucideGlyph>> = {
  desktop: lucideGlyph(lucideMonitor, 18),
  tablet: lucideGlyph(lucideTablet, 18),
  phone: lucideGlyph(lucideSmartphone, 18),
};
const FRAME_LABELS: Record<Breakpoint, string> = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  phone: 'Phone',
};

const NEXT_FRAME: Record<Breakpoint, Breakpoint> = {
  phone: 'desktop',
  desktop: 'tablet',
  tablet: 'phone',
};

export function SiteToolbar({ hidden, leading }: { hidden: boolean; leading?: ReactNode }) {
  const leadingRef = useRef<HTMLDivElement>(null);
  const phone = useIsMobileViewport();
  const { canEdit, site } = useSite();
  const scheme = useSiteEditor((s) => s.scheme);
  // The dark preview, unless the site is Always dark (its frames are dark already). On a phone there is no room in
  // the toolbar: Theme Studio's Dark Mode for Visitors has the same switch.
  const darkPreview = !!site && site.theme.darkMode !== 'always' && !phone;
  const darkOff = (site?.theme.darkMode ?? 'off') === 'off';
  const panel = useSiteEditor((s) => s.panel);
  const tablet = useSiteEditor((s) => s.tablet);
  const breakpoint = useSiteEditor((s) => s.breakpoint);
  const selection = useSiteEditor((s) => s.selection);
  const shuffle = useShuffle();
  const CurrentFrame = FRAME_ICONS[breakpoint];
  const toggle = (p: SitePanel) => setSiteEditor({ panel: panel === p ? null : p, insertAt: null });
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className={`pointer-events-none absolute inset-x-0 top-3 z-[var(--z-toolbar)] flex-col items-center [&>*]:pointer-events-auto ${
        hidden ? 'hidden' : 'flex'
      }`}
    >
      <StripRow leading={leading} leadingRef={leadingRef}>
        <div
          data-floating-panel=""
          data-tour-id="palette"
          role="toolbar"
          aria-label="Site"
          className={CARD_CLASS}
        >
          <ToolButton
            label="Pages"
            description="The site's pages, their addresses and which show in the navigation."
            icon={<PagesIcon />}
            showLabel={!phone}
            pressed={panel === 'pages'}
            onClick={() => toggle('pages')}
          />
          {canEdit ? (
            <>
              <ToolButton
                label="Add Section"
                description="Choose a section from the library, shown in your site's theme."
                icon={<SectionsIcon />}
                showLabel={!phone}
                pressed={panel === 'sections'}
                onClick={() => toggle('sections')}
                testId="site-add-section"
              />
              <ToolButton
                label="Theme"
                description="Type, colour, corners and motion for every page at once."
                icon={<ThemeIcon />}
                showLabel={!phone}
                pressed={panel === 'theme' || panel === 'remix'}
                onClick={() => toggle(phone ? 'remix' : 'theme')}
              />
              {phone ? null : (
                <ToolButton
                  label="Shuffle"
                  description="Try a fresh look, keeping what you have locked. Undo brings the last one back."
                  icon={<ShuffleIcon />}
                  onClick={shuffle}
                />
              )}
            </>
          ) : null}
          <span className={TOOLBAR_DIVIDER} aria-hidden />
          {phone ? (
            // One button on a phone, where there is no room for three: it shows the width drawn and steps to the next.
            <ToolButton
              label={`${FRAME_LABELS[breakpoint]} Width`}
              description={`Showing the page at ${FRAME_LABELS[breakpoint]} width. Press for ${FRAME_LABELS[NEXT_FRAME[breakpoint]]}.`}
              icon={<CurrentFrame />}
              onClick={() => setSiteEditor({ breakpoint: NEXT_FRAME[breakpoint] })}
            />
          ) : (
            <ToolButton
              label={tablet ? 'Hide Tablet' : 'Show Tablet'}
              description="Draw each page at Tablet width between Desktop and Phone."
              icon={<FRAME_ICONS.tablet />}
              pressed={tablet}
              onClick={() => setSiteEditor({ tablet: !tablet })}
            />
          )}
          {darkPreview ? (
            <ToolButton
              label="Preview Dark"
              description={
                darkOff
                  ? "Draw the frames in the site's dark palette. Visitors see it once Dark Mode for Visitors is on in Theme. Changes nothing on the site."
                  : "Draw the frames in the site's dark palette, as a visitor whose device is set to dark sees it. Changes nothing on the site."
              }
              icon={<DarkIcon />}
              pressed={scheme === 'dark'}
              onClick={() => setSiteEditor({ scheme: scheme === 'dark' ? 'light' : 'dark' })}
              testId="site-preview-dark"
            />
          ) : null}
          {phone && canEdit ? (
            <ToolButton
              label="Design"
              description="Settings for what is selected."
              icon={selection ? <DesignIcon /> : <LayersIcon />}
              pressed={panel === 'design'}
              disabled={!selection}
              onClick={() => toggle('design')}
            />
          ) : null}
        </div>
      </StripRow>
    </div>
  );
}
