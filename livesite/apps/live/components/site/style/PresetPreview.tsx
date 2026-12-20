'use client';
// A Style preset as a live mini preview of this site (docs/specs/030-site/theme-studio.md "Presets"): the home page's
// header and first section drawn at Desktop in the preset's look, small and still, its name under it. Pressing it
// applies the preset as one undo step (the toast's Compare and Undo); the one in use is ringed.
import { memo, useMemo } from 'react';
import {
  BREAKPOINT_WIDTHS,
  SITE_HEADER,
  homePageOf,
  type Site,
  type SiteTheme,
} from '@livesite/design/site';
import { SiteFrame } from '../SiteFrame';
import { renderEditorPage } from '../site-render-cache';

const DESKTOP = BREAKPOINT_WIDTHS.desktop;
/** How much of the page the preview shows, px at Desktop: the header and the top of the first section. */
const SHOWN_HEIGHT = 900;
const noop = () => {};

/** The site cut to what a preview draws: its header and its home page's first section. */
export function previewSite(site: Site): { site: Site; pageId: string } | null {
  const home = homePageOf(site.pages) ?? site.pages[0];
  if (!home) return null;
  const first = site.sections.find((s) => s.pageId === home.id);
  const sections = site.sections.filter(
    (s) => s.pageId === SITE_HEADER || (first && s.id === first.id),
  );
  return { site: { ...site, sections }, pageId: home.id };
}

export const PresetPreview = memo(function PresetPreview({
  cut,
  theme,
  width,
}: {
  cut: { site: Site; pageId: string };
  theme: SiteTheme;
  // The tile's width on screen, px.
  width: number;
}) {
  const scale = width / DESKTOP;
  const render = useMemo(() => renderEditorPage({ ...cut.site, theme }, cut.pageId), [cut, theme]);
  return (
    <div
      aria-hidden
      inert
      data-preset-preview=""
      className="overflow-hidden"
      style={{
        width,
        height: Math.round(SHOWN_HEIGHT * scale),
        background: theme.palette.background,
      }}
    >
      <div style={{ width: DESKTOP, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <SiteFrame
          render={render}
          breakpoint="desktop"
          width={DESKTOP}
          selectedSection={null}
          selectedNode={null}
          editingNode={null}
          interactive={false}
          onPick={noop}
        />
      </div>
    </div>
  );
});
