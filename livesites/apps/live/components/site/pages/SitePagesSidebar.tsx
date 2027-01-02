'use client';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '@liveworkspace/ui';
// The Pages sidebar (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): always down the canvas's left on
// a desktop, joined to the menu box above it (the site's name is in the box), the site map its scrolling body, then a
// pinned row of Add Page, Preview and Collapse Pages (livedocuments' Contents foot), then the editor's own controls.
// Collapse folds it to a slim rail of page icons with Add Page, Preview and Expand at its foot, remembered in this browser; the window decides until the person chooses (a rail under 1200 px). A phone has the Pages sheet instead
// (SitePagesSheet).
import {
  lucideChartNoAxesColumnIncreasing,
  lucidePanelLeftClose,
  lucidePanelLeftOpen,
  lucideDatabase,
  lucideFileText,
  lucideHouse,
  lucideListTree,
  lucidePlus,
} from '@liveworkspace/icons/lucide';
import {
  SidebarViewSwitch,
  sidebarPanelId,
  sidebarTabId,
} from '@liveworkspace/workbench/components/canvas/SidebarViewSwitch';
import { DockedSidebar } from '@liveworkspace/workbench/components/canvas/DockedSidebar';
import {
  CONTENTS_FOOT_BUTTON,
  CONTENTS_FOOT_IDLE,
  CONTENTS_FOOT_ROW,
  CONTENTS_FOOT_SQUARE,
  CONTENTS_FOOT_SQUARE_REST,
} from '@liveworkspace/workbench/components/canvas/contents-foot';
import { SidebarResizeHandle } from '@liveworkspace/workbench/components/canvas/SidebarResizeHandle';
import { useSidebarWidth } from '@liveworkspace/workbench/hooks/ui/useSidebarWidth';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { uiScaleStyle, toSurfacePx } from '@liveworkspace/workbench/lib/ui-scale';
import { HoverCard, lucideGlyph } from '@livesites/ui';
import { HOME_ROUTE, isCollectionRoute, siteMap } from '@livesites/design/site';
import { toolbarTopClearancePx } from '@/lib/canvas-chrome';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { useSite } from '../useSite';
import {
  showSiteView,
  SITE_VIEW_LABELS,
  SITE_VIEWS,
  useSiteViewSwitch,
} from '../dashboard/useSiteViewSwitch';
import { PreviewButton } from '../preview/PreviewButton';
import { SiteChromeControls } from '../chrome/SiteChromeControls';
import { SiteMapList } from './SiteMapList';
import { AddPagePopover } from './AddPagePopover';
import { usePageActions } from './usePageActions';

/** The sidebar's own width below the first window step, px at the panels' UI scale. */
export const SITE_PAGES_WIDTH = 248;
export const SITE_PAGES_WIDTH_KEY = 'livesites:pages-sidebar-width';
/** The rail's width, px at the panels' UI scale. */
export const SITE_PAGES_RAIL_WIDTH = 52;

// The Dashboard's jump links load with it, the first time the switch is pressed (site-dashboard.md blueprint).
const DashboardNav = dynamic(
  () => import('../dashboard/DashboardNav').then((m) => m.DashboardNav),
  {
    ssr: false,
  },
);

const Dash = lucideGlyph(lucideChartNoAxesColumnIncreasing, 16);
const Collapse = lucideGlyph(lucidePanelLeftClose, 16);
const Expand = lucideGlyph(lucidePanelLeftOpen, 16);
const Plus = lucideGlyph(lucidePlus, 16);
const SiteMapIcon = lucideGlyph(lucideListTree, 16);
const House = lucideGlyph(lucideHouse, 16);
const PageIcon = lucideGlyph(lucideFileText, 16);
const Collection = lucideGlyph(lucideDatabase, 16);

// A rail control: the size of its page buttons, so the column reads as one.
const RAIL_BUTTON =
  'touch-target relative flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 outline-none transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white dark:active:bg-slate-700';

export function useSitePagesWidth() {
  return useSidebarWidth(SITE_PAGES_WIDTH_KEY, SITE_PAGES_WIDTH);
}

function setCollapsed(collapsed: boolean) {
  setSiteEditor({ pagesCollapsed: collapsed });
  track('UI', 'Changed', collapsed ? 'SitePagesCollapsed' : 'SitePagesExpanded');
}

/** How long a mouse rests on the rail before it peeks, and how long off the peek before it folds again. */
const PEEK_OPEN_MS = 150;
const PEEK_CLOSE_MS = 300;

/** The sidebar while folded: the rail, and on a mouse's hover the whole sidebar laid over the canvas for as long as the
 *  pointer stays on it (Thomas, 2026-12-28: "hovering over it should temporarily open it, clicking it should open it
 *  permanently"). A press on the sidebar itself, not on a page, control or field, pins it open. */
export function SitePagesFolded() {
  const [peek, setPeek] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fine = useMediaQuery('(hover: hover) and (pointer: fine)');
  useEffect(() => () => clearTimer(timer), []);
  const later = (next: boolean, ms: number) => {
    clearTimer(timer);
    timer.current = setTimeout(() => setPeek(next), ms);
  };
  const enter = (e: React.PointerEvent) => {
    if (fine && e.pointerType === 'mouse') later(true, PEEK_OPEN_MS);
  };
  const leave = () => later(false, PEEK_CLOSE_MS);
  return (
    <>
      <SitePagesRail onPointerEnter={enter} onPointerLeave={leave} />
      {peek ? (
        <SitePagesSidebar
          peek={{
            onPointerEnter: () => clearTimer(timer),
            onPointerLeave: leave,
            onPin: () => {
              clearTimer(timer);
              setCollapsed(false);
            },
          }}
        />
      ) : null}
    </>
  );
}

function clearTimer(timer: { current: ReturnType<typeof setTimeout> | null }) {
  if (timer.current) clearTimeout(timer.current);
  timer.current = null;
}

// What a press on the peek uses rather than pins it: rows, buttons, links and fields.
const PEEK_CONTROLS =
  'button, a, input, textarea, select, [contenteditable], [role="button"], [role="menuitem"], [data-site-map-item]';

type Peek = { onPointerEnter: () => void; onPointerLeave: () => void; onPin: () => void };

export function SitePagesSidebar({ peek }: { peek?: Peek } = {}) {
  const { site, canEdit, commit } = useSite();
  const actions = usePageActions();
  const toolbarScale = useUiScale('toolbar');
  const scale = useUiScale('panels');
  const sized = useSitePagesWidth();
  const { available, view, dashboard } = useSiteViewSwitch();
  if (!site) return null;
  const scope = peek ? 'peek' : 'site';
  const sidebar = (
    <DockedSidebar
      side="left"
      label={SITE_VIEW_LABELS[view]}
      top={toolbarTopClearancePx(toolbarScale)}
      width={sized.width}
      scale={scale}
      joined
      // A peek is laid over the canvas, so the chrome does not measure it as the docked sidebar (the frame stays put).
      data={
        peek
          ? { 'data-site-pages-peek': '', 'data-floating-panel': '' }
          : { 'data-site-pages-sidebar': '', 'data-floating-panel': '', 'data-tour-id': 'pages' }
      }
      style={
        peek
          ? { zIndex: 'calc(var(--z-panel) + 1)', boxShadow: '0 12px 32px rgba(15,23,42,0.18)' }
          : undefined
      }
      handle={
        <SidebarResizeHandle
          label="Resize Pages"
          width={sized.width}
          scale={scale}
          onResize={sized.set}
          onCommit={sized.commit}
          onReset={sized.reset}
          onCancel={sized.cancel}
        />
      }
    >
      {available ? (
        <div className="shrink-0 px-2.5 py-2">
          <SidebarViewSwitch
            views={SITE_VIEWS}
            labels={SITE_VIEW_LABELS}
            view={view}
            onChange={showSiteView}
            scope={scope}
          />
        </div>
      ) : (
        <div className="flex h-11 shrink-0 items-center pl-3 pr-2">
          <h2 className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
            Pages
          </h2>
        </div>
      )}
      <div
        {...(available
          ? {
              role: 'tabpanel',
              id: sidebarPanelId(view, scope),
              'aria-labelledby': sidebarTabId(view, scope),
            }
          : {})}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        onWheel={(e) => e.stopPropagation()}
      >
        {dashboard ? (
          <DashboardNav />
        ) : (
          <SiteMapList site={site} canEdit={canEdit} actions={actions} commit={commit} />
        )}
      </div>
      {/* The foot row, pinned under the list as livedocuments' Contents has it (Thomas, 2026-12-20: "Add Page should be
          sticky bottom like in livedocuments, and the collapse button should be there also"): Add Page wide, then
          Preview and Collapse Pages square at its right (Thomas, 2026-12-29: "I want a preview button next to Add Page
          in the left sidebar"). Add Page opens its fields in a popover (AddPagePopover), never inline. */}
      <div data-site-pages-foot="" className={CONTENTS_FOOT_ROW}>
        {canEdit && !dashboard ? (
          <HoverCard
            className="min-w-0 flex-1"
            title="Add Page"
            description={
              actions.full
                ? 'A site holds 60 pages at most.'
                : 'A new page at the top level. More on a page adds one inside it.'
            }
          >
            <button
              type="button"
              data-site-add-page=""
              disabled={actions.full}
              onClick={() => setSiteEditor({ addingPage: { parentId: null } })}
              className={`optical-edges @container ${CONTENTS_FOOT_BUTTON} ${CONTENTS_FOOT_IDLE} h-[38px] w-full min-w-0 px-2.5`}
            >
              {/* At the sidebar's narrowest the + gives way, so the words stay whole beside Preview and Collapse. The
                  svg stays the button's own first child, so optical-edges still pulls it in by its blank margin. */}
              <Plus className="shrink-0 @max-[85px]:hidden" />
              <span className="truncate">Add Page</span>
            </button>
          </HoverCard>
        ) : (
          <span className="flex-1" />
        )}
        <PreviewButton square={`${CONTENTS_FOOT_SQUARE} ${CONTENTS_FOOT_SQUARE_REST}`} />
        <HoverCard
          title="Collapse Pages"
          description="Fold the site map to a slim rail, for more room."
        >
          <button
            type="button"
            aria-label="Collapse Pages"
            data-site-pages-collapse=""
            className={`${CONTENTS_FOOT_SQUARE} ${CONTENTS_FOOT_SQUARE_REST}`}
            onClick={() => setCollapsed(true)}
          >
            <Collapse />
          </button>
        </HoverCard>
      </div>
      {canEdit && !peek && !dashboard ? <AddPagePopover site={site} actions={actions} /> : null}
      <SiteChromeControls />
    </DockedSidebar>
  );
  if (!peek) return sidebar;
  return (
    <div
      className="contents"
      onPointerEnter={peek.onPointerEnter}
      onPointerLeave={peek.onPointerLeave}
      onPointerDownCapture={(e) => {
        // Only a press on the sidebar itself pins it; a page, a control or a field does its own thing and the peek
        // stays a peek.
        if (!(e.target as Element).closest(PEEK_CONTROLS)) peek.onPin();
      }}
    >
      {sidebar}
    </div>
  );
}

/** The sidebar folded: a slim card under the menu box, a button per page in the site map's order, then Add Page,
 *  Preview and Expand above the editor's controls. */
export function SitePagesRail({
  onPointerEnter,
  onPointerLeave,
}: {
  onPointerEnter?: (e: React.PointerEvent) => void;
  onPointerLeave?: () => void;
} = {}) {
  const { site, canEdit } = useSite();
  const actions = usePageActions();
  const current = useSiteEditor((s) => s.pageId) ?? site?.pages[0]?.id;
  const toolbarScale = useUiScale('toolbar');
  const scale = useUiScale('panels');
  const { available, dashboard } = useSiteViewSwitch();
  if (!site) return null;
  const rows = siteMap(site.pages);
  return (
    <nav
      aria-label="Pages"
      data-site-pages-rail=""
      data-floating-panel=""
      onPointerDown={(e) => e.stopPropagation()}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      style={{
        ...uiScaleStyle(scale),
        top: toSurfacePx(toolbarTopClearancePx(toolbarScale), scale),
        width: SITE_PAGES_RAIL_WIDTH,
      }}
      className="pointer-events-auto absolute bottom-3 left-3 z-[var(--z-panel)] flex flex-col items-center gap-1 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-md shadow-slate-900/5 motion-safe:transition-[opacity,translate] motion-safe:duration-200 motion-safe:starting:-translate-x-2 motion-safe:starting:opacity-0 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40"
    >
      {available ? (
        <div
          role="group"
          aria-label="Sidebar view"
          data-site-view-rail=""
          className="flex shrink-0 flex-col items-center gap-1 border-b border-slate-100 pb-1.5 dark:border-slate-800"
        >
          {SITE_VIEWS.map((v) => {
            const on = (v === 'dashboard') === dashboard;
            const Glyph = v === 'dashboard' ? Dash : SiteMapIcon;
            return (
              <HoverCard
                key={v}
                title={SITE_VIEW_LABELS[v]}
                description={
                  v === 'dashboard'
                    ? 'Whether the site is live, what needs you, and its visits.'
                    : 'The page you were on, as you left it.'
                }
              >
                <button
                  type="button"
                  aria-label={SITE_VIEW_LABELS[v]}
                  aria-pressed={on}
                  data-site-view={v}
                  onClick={() => showSiteView(v)}
                  className={
                    on
                      ? `${RAIL_BUTTON} bg-slate-200/70 text-slate-900 dark:bg-slate-700 dark:text-white`
                      : RAIL_BUTTON
                  }
                >
                  <Glyph />
                </button>
              </HoverCard>
            );
          })}
        </div>
      ) : null}
      <ol
        // In the Dashboard the rail holds the two views alone.
        hidden={dashboard}
        className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto"
        onWheel={(e) => e.stopPropagation()}
      >
        {rows.map(({ page, depth }) => {
          const open = page.id === current;
          const Icon =
            page.route === HOME_ROUTE
              ? House
              : isCollectionRoute(page.route)
                ? Collection
                : PageIcon;
          return (
            <li key={page.id} className="relative">
              {depth > 0 ? (
                <span
                  aria-hidden
                  className="absolute -left-1 top-1/2 h-px w-1.5 bg-slate-300 dark:bg-slate-600"
                />
              ) : null}
              <HoverCard
                title={page.title || 'Untitled Page'}
                line={`${page.title || 'Untitled Page'} (${page.route})`}
                description={page.route}
              >
                <button
                  type="button"
                  aria-label={`${page.title || 'Untitled Page'}, ${page.route}`}
                  aria-current={open ? 'page' : undefined}
                  onClick={() => actions.go(page.id)}
                  className={`flex size-8 cursor-pointer items-center justify-center rounded-md outline-none transition-colors duration-micro focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none ${
                    open
                      ? 'bg-cyan-50 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Icon />
                </button>
              </HoverCard>
            </li>
          );
        })}
      </ol>
      {dashboard ? <span className="flex-1" /> : null}
      {/* The foot, as the sidebar's: Add Page, Preview, then Expand, just above the editor's controls. */}
      <div
        data-site-pages-foot=""
        className="flex shrink-0 flex-col items-center gap-1 border-t border-slate-100 pt-1.5 dark:border-slate-800"
      >
        {canEdit && !dashboard ? (
          <HoverCard
            title="Add Page"
            description={
              actions.full
                ? 'A site holds 60 pages at most.'
                : 'Opens the sidebar with a new page at the top level to name.'
            }
          >
            <button
              type="button"
              aria-label="Add Page"
              data-site-add-page=""
              disabled={actions.full}
              className={RAIL_BUTTON}
              onClick={() => {
                setCollapsed(false);
                setSiteEditor({ addingPage: { parentId: null } });
              }}
            >
              <Plus />
            </button>
          </HoverCard>
        ) : null}
        <PreviewButton square={RAIL_BUTTON} />
        <HoverCard title="Expand Pages" description="Show the site map.">
          <button
            type="button"
            aria-label="Expand Pages"
            data-site-pages-expand=""
            className={RAIL_BUTTON}
            onClick={() => setCollapsed(false)}
          >
            <Expand />
          </button>
        </HoverCard>
      </div>
      <SiteChromeControls vertical />
    </nav>
  );
}
