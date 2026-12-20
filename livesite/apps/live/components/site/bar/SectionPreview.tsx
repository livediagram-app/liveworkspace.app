'use client';
// A section card's preview beside its flyout (docs/specs/004-interface-design/site-editor.md "The category bar"): the
// variant drawn by the editor's own render at Desktop width, scaled to the panel, in the site's theme. Loaded only when
// a preview is first shown (SectionPreviewLazy), so the bar's first paint carries none of it.
import { useMemo } from 'react';
import { BREAKPOINT_WIDTHS, type Site } from '@livesite/design/site';
import { SiteFrame } from '../SiteFrame';
import { previewRender } from '../library/library-preview';

const DESKTOP = BREAKPOINT_WIDTHS.desktop;
// The side panel's inner width (CategoryFlyoutSide's 19rem, less its padding).
const PREVIEW_PX = 280;
const noop = () => {};

export default function SectionPreview({ site, previewKey }: { site: Site; previewKey: string }) {
  // Cached per variant and theme (library-preview.ts): pointing back at a card draws nothing again.
  const render = useMemo(() => previewRender(site, previewKey), [site, previewKey]);
  const scale = PREVIEW_PX / DESKTOP;
  const height = render ? undefined : 160;
  return (
    <div className="px-3 pb-3 pt-2.5">
      <div
        aria-hidden="true"
        data-section-preview={previewKey}
        className="pointer-events-none relative max-h-[22rem] overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800"
        style={{ width: PREVIEW_PX, height }}
      >
        {render ? (
          <div style={{ zoom: scale }}>
            <div style={{ width: DESKTOP }}>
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
        ) : null}
      </div>
      <p className="mt-2.5 text-[11.5px] leading-snug text-slate-500 dark:text-slate-400">
        Keeps your words when you swap to it later from the section’s Swap Layout.
      </p>
    </div>
  );
}
