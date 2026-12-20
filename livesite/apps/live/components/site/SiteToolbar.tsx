'use client';
// A site's toolbar (docs/specs/004-interface-design/site-editor.md "The chrome"): in the palette's place at the top of
// the canvas, centred over the frame, the same card and the same 36px controls. Add Section opens the Section Library;
// the breakpoint switch picks the one frame drawn; Preview Dark draws it in the site's dark palette. On a phone it also
// holds Pages (the site map sheet, as there is no sidebar) and Design (the selection's settings sheet). The site's
// look is Style, at the bottom right; its pages are the Pages sidebar.
import { useRef, type ReactNode } from 'react';
import {
  lucideListTree,
  lucidePlus,
  lucideSlidersHorizontal,
  lucideSunMoon,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesite/ui';
import { TOOLBAR_DIVIDER } from '@liveworkspace/workbench/components/chrome/toolbar-surface';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { CARD_CLASS, StripRow } from '@/components/palette/ToolbarStripRow';
import { setSiteEditor, useSiteEditor, type SitePanel } from './site-editor-store';
import { ToolButton } from './site-ui';
import { SiteFrameSwitch } from './SiteFrameSwitch';
import { useSite } from './useSite';

const PagesIcon = lucideGlyph(lucideListTree, 18);
const SectionsIcon = lucideGlyph(lucidePlus, 18);
const DesignIcon = lucideGlyph(lucideSlidersHorizontal, 18);
const DarkIcon = lucideGlyph(lucideSunMoon, 18);

export function SiteToolbar({ hidden, leading }: { hidden: boolean; leading?: ReactNode }) {
  const leadingRef = useRef<HTMLDivElement>(null);
  const phone = useIsMobileViewport();
  const { canEdit, site } = useSite();
  const scheme = useSiteEditor((s) => s.scheme);
  // The dark preview, unless the site is Always dark (its frame is dark already). On a phone there is no room in the
  // toolbar: Style's Dark Mode for Visitors has the same switch.
  const darkPreview = !!site && site.theme.darkMode !== 'always' && !phone;
  const darkOff = (site?.theme.darkMode ?? 'off') === 'off';
  const panel = useSiteEditor((s) => s.panel);
  const selection = useSiteEditor((s) => s.selection);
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
          {phone ? (
            <ToolButton
              label="Pages"
              description="The site's pages as a site map: go to one, add one, change its address."
              icon={<PagesIcon />}
              pressed={panel === 'pages'}
              onClick={() => toggle('pages')}
              testId="site-pages"
            />
          ) : null}
          {canEdit ? (
            <ToolButton
              label="Add Section"
              description="Choose a section from the library, shown in your site's look."
              icon={<SectionsIcon />}
              showLabel={!phone}
              pressed={panel === 'sections'}
              onClick={() => toggle('sections')}
              testId="site-add-section"
            />
          ) : null}
          {/* A phone has no room for the divider: the switch's own track sets it apart. */}
          {canEdit && !phone ? <span className={TOOLBAR_DIVIDER} aria-hidden /> : null}
          <SiteFrameSwitch labelled={!phone} />
          {darkPreview ? (
            <>
              <span className={TOOLBAR_DIVIDER} aria-hidden />
              <ToolButton
                label="Preview Dark"
                description={
                  darkOff
                    ? "Draw the page in the site's dark palette. Visitors see it once Dark Mode for Visitors is on in Style. Changes nothing on the site."
                    : "Draw the page in the site's dark palette, as a visitor whose device is set to dark sees it. Changes nothing on the site."
                }
                icon={<DarkIcon />}
                pressed={scheme === 'dark'}
                onClick={() => setSiteEditor({ scheme: scheme === 'dark' ? 'light' : 'dark' })}
                testId="site-preview-dark"
              />
            </>
          ) : null}
          {/* Design while something is selected: with nothing to set, a phone's row keeps the room. */}
          {phone && canEdit && selection ? (
            <ToolButton
              label="Design"
              description="Settings for what is selected."
              icon={<DesignIcon />}
              pressed={panel === 'design'}
              onClick={() => toggle('design')}
            />
          ) : null}
        </div>
      </StripRow>
    </div>
  );
}
