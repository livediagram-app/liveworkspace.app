'use client';
// The Pages sidebar (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): always down the canvas's left on
// a desktop, joined to the menu box above it (the site's name is in the box), the site map its body, Add Page under
// it and the editor's own controls at its foot. Collapse folds it to a slim rail of page icons, remembered in this
// browser; the window decides until the person chooses (a rail under 1200 px). A phone has the Pages sheet instead
// (SitePagesSheet).
import {
  lucidePanelLeftClose,
  lucidePanelLeftOpen,
  lucideDatabase,
  lucideFileText,
  lucideHouse,
  lucidePlus,
} from '@liveworkspace/icons/lucide';
import { DockedSidebar } from '@liveworkspace/workbench/components/canvas/DockedSidebar';
import { SidebarResizeHandle } from '@liveworkspace/workbench/components/canvas/SidebarResizeHandle';
import { useSidebarWidth } from '@liveworkspace/workbench/hooks/ui/useSidebarWidth';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { uiScaleStyle, toSurfacePx } from '@liveworkspace/workbench/lib/ui-scale';
import { HoverCard, lucideGlyph } from '@livesite/ui';
import { HOME_ROUTE, isCollectionRoute, siteMap } from '@livesite/design/site';
import { toolbarTopClearancePx } from '@/lib/canvas-chrome';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor } from '../site-editor-store';
import { useSite } from '../useSite';
import { SiteChromeControls } from '../chrome/SiteChromeControls';
import { SiteMapList } from './SiteMapList';
import { AddPageForm } from './AddPageForm';
import { usePageActions } from './usePageActions';

/** The sidebar's own width below the first window step, px at the panels' UI scale. */
export const SITE_PAGES_WIDTH = 248;
export const SITE_PAGES_WIDTH_KEY = 'livesite:pages-sidebar-width';
/** The rail's width, px at the panels' UI scale. */
export const SITE_PAGES_RAIL_WIDTH = 52;

const Collapse = lucideGlyph(lucidePanelLeftClose, 16);
const Expand = lucideGlyph(lucidePanelLeftOpen, 16);
const Plus = lucideGlyph(lucidePlus, 16);
const House = lucideGlyph(lucideHouse, 16);
const PageIcon = lucideGlyph(lucideFileText, 16);
const Collection = lucideGlyph(lucideDatabase, 16);

const HEAD_BUTTON =
  'touch-target relative flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 outline-none transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white dark:active:bg-slate-700';

export function useSitePagesWidth() {
  return useSidebarWidth(SITE_PAGES_WIDTH_KEY, SITE_PAGES_WIDTH);
}

function setCollapsed(collapsed: boolean) {
  setSiteEditor({ pagesCollapsed: collapsed });
  track('UI', 'Changed', collapsed ? 'SitePagesCollapsed' : 'SitePagesExpanded');
}

export function SitePagesSidebar() {
  const { site, canEdit, commit } = useSite();
  const actions = usePageActions();
  const adding = useSiteEditor((s) => s.addingPage);
  const toolbarScale = useUiScale('toolbar');
  const scale = useUiScale('panels');
  const sized = useSitePagesWidth();
  if (!site) return null;
  return (
    <DockedSidebar
      side="left"
      label="Pages"
      top={toolbarTopClearancePx(toolbarScale)}
      width={sized.width}
      scale={scale}
      joined
      data={{ 'data-site-pages-sidebar': '', 'data-floating-panel': '', 'data-tour-id': 'pages' }}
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
      <div className="flex h-11 shrink-0 items-center gap-0.5 pl-3 pr-2">
        <h2 className="flex min-w-0 flex-1 items-baseline gap-1.5 truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
          Pages
          <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
            {site.pages.length}
          </span>
        </h2>
        {canEdit ? (
          <HoverCard
            title="Add Page"
            description={
              actions.full
                ? 'A site holds 60 pages at most.'
                : 'A new page at the top level. More on a page adds one inside it.'
            }
          >
            <button
              type="button"
              aria-label="Add Page"
              className={HEAD_BUTTON}
              disabled={actions.full}
              onClick={() => setSiteEditor({ addingPage: { parentId: null } })}
            >
              <Plus />
            </button>
          </HoverCard>
        ) : null}
        <HoverCard
          title="Collapse Pages"
          description="Fold the site map to a slim rail, for more room."
        >
          <button
            type="button"
            aria-label="Collapse Pages"
            className={HEAD_BUTTON}
            onClick={() => setCollapsed(true)}
          >
            <Collapse />
          </button>
        </HoverCard>
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        onWheel={(e) => e.stopPropagation()}
      >
        <SiteMapList site={site} canEdit={canEdit} actions={actions} commit={commit} />
        {canEdit ? (
          <div className="px-1.5 pb-3">
            {adding && adding.parentId === null ? (
              <AddPageForm
                site={site}
                parentId={null}
                onDone={(title) => {
                  setSiteEditor({ addingPage: null });
                  if (title) actions.add(title);
                }}
              />
            ) : (
              // A quiet row like the pages', its plus in their glyphs' column.
              <button
                type="button"
                disabled={actions.full}
                onClick={() => setSiteEditor({ addingPage: { parentId: null } })}
                className="flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-lg pl-[22px] pr-2 text-left text-[13px] font-medium text-slate-500 outline-none transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:min-h-11 motion-reduce:transition-none dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white dark:active:bg-slate-800"
              >
                <span aria-hidden className="flex size-4 items-center justify-center">
                  <Plus />
                </span>
                Add Page
              </button>
            )}
          </div>
        ) : null}
      </div>
      <SiteChromeControls />
    </DockedSidebar>
  );
}

/** The sidebar folded: a slim card under the menu box, Expand, then a button per page in the site map's order. */
export function SitePagesRail() {
  const { site } = useSite();
  const actions = usePageActions();
  const current = useSiteEditor((s) => s.pageId) ?? site?.pages[0]?.id;
  const toolbarScale = useUiScale('toolbar');
  const scale = useUiScale('panels');
  if (!site) return null;
  const rows = siteMap(site.pages);
  return (
    <nav
      aria-label="Pages"
      data-site-pages-rail=""
      data-floating-panel=""
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        ...uiScaleStyle(scale),
        top: toSurfacePx(toolbarTopClearancePx(toolbarScale), scale),
        width: SITE_PAGES_RAIL_WIDTH,
      }}
      className="pointer-events-auto absolute bottom-3 left-3 z-[var(--z-panel)] flex flex-col items-center gap-1 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-md shadow-slate-900/5 motion-safe:transition-[opacity,translate] motion-safe:duration-200 motion-safe:starting:-translate-x-2 motion-safe:starting:opacity-0 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/40"
    >
      <HoverCard title="Expand Pages" description="Show the site map.">
        <button
          type="button"
          aria-label="Expand Pages"
          className={HEAD_BUTTON}
          onClick={() => setCollapsed(false)}
        >
          <Expand />
        </button>
      </HoverCard>
      <span aria-hidden className="my-0.5 h-px w-6 bg-slate-200 dark:bg-slate-700" />
      <ol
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
              <HoverCard title={page.title || 'Untitled Page'} description={page.route}>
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
      <SiteChromeControls publishLine={false} vertical />
    </nav>
  );
}
