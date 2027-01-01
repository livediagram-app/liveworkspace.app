'use client';
// Where the Dashboard is drawn (docs/specs/040-publishing/site-dashboard.md "The switch"): over the whole canvas beside the
// Pages sidebar, on its own warm ground. The canvas stays as it was under it, unseen and out of reach, so Pages comes back to
// the same page and place. On a phone the switch is its top row, beside the app button.
import { useEffect, type ReactNode } from 'react';
import { SidebarViewSwitch } from '@liveworkspace/workbench/components/canvas/SidebarViewSwitch';
import { Button } from '@livesites/ui';
import { openPublish } from '@/components/publish/publish-store';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { showSiteView, SITE_VIEW_LABELS, SITE_VIEWS } from './useSiteViewSwitch';

const CANVAS_LAYER = '[data-canvas-content]';

export function SiteDashboardSurface({
  left,
  top = 0,
  leading,
  children,
}: {
  /** Clear of the menu box, where the rail leaves it standing over the dashboard's corner. */
  top?: number;
  /** The sidebar's or rail's width on screen, which the dashboard starts after. */
  left: number;
  /** The app button, where a phone's strip would hold it. */
  leading?: ReactNode;
  children: ReactNode;
}) {
  const phone = useIsMobileViewport();
  // The page behind is out of the tab order and unread by a screen reader while the dashboard covers it.
  useEffect(() => {
    const layers = [...document.querySelectorAll<HTMLElement>(CANVAS_LAYER)];
    for (const el of layers) el.inert = true;
    return () => {
      for (const el of layers) el.inert = false;
    };
  }, []);
  const stop = (e: { stopPropagation(): void }) => e.stopPropagation();
  return (
    <div
      data-site-dashboard-surface=""
      data-region="canvas-dashboard"
      onPointerDown={stop}
      onPointerMove={stop}
      onPointerUp={stop}
      onClick={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
      onWheel={stop}
      className="pointer-events-auto absolute inset-0 flex cursor-default flex-col bg-[#faf8f5] text-slate-900 motion-safe:animate-fade-in dark:bg-slate-950 dark:text-slate-100"
      // Over the page and under the sidebar or rail, whose gaps show this ground.
      style={{ paddingLeft: left, paddingTop: top, zIndex: 'calc(var(--z-panel) - 1)' }}
    >
      {phone ? (
        <div className="flex shrink-0 items-center gap-2 px-3 pb-2 pt-3">
          {leading}
          <div className="min-w-0 flex-1">
            <SidebarViewSwitch
              views={SITE_VIEWS}
              labels={SITE_VIEW_LABELS}
              view="dashboard"
              onChange={showSiteView}
              touch
              scope="phone"
            />
          </div>
          <Button size="sm" className="h-11 shrink-0" onClick={openPublish}>
            Publish
          </Button>
        </div>
      ) : null}
      <div data-dashboard-scroll="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {children}
      </div>
    </div>
  );
}
