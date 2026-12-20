'use client';
// The Pages panel (docs/specs/004-interface-design/site-editor.md "Pages"): the site's pages as routes. Each row shows
// the page's title and address, a house on the home page and an eye for whether it shows in the header's navigation;
// pressing a row brings its frames into view and opens its settings: title, address (checked as it is typed), search
// description, Make Home Page, Duplicate and Delete. Rows reorder by drag or by Move Up and Move Down, which is also
// the navigation's order. Add Page names a page and suggests its address.
import { isComposingKey } from '@liveworkspace/ui';
import { useState } from 'react';
import {
  useRowReorderDrag,
  rowDropIndex,
} from '@liveworkspace/workbench/hooks/ui/useRowReorderDrag';
import { DropCaret } from '@liveworkspace/workbench/components/primitives/DropCaret';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideCopy,
  lucideEye,
  lucideEyeOff,
  lucideGripVertical,
  lucideHouse,
  lucidePlus,
  lucideTrash2,
} from '@liveworkspace/icons/lucide';
import { Button, lucideGlyph } from '@livesite/ui';
import {
  HOME_ROUTE,
  ROUTE_PROBLEM_TEXT,
  SITE_LIMITS,
  addPage,
  checkRoute,
  deletePage,
  duplicatePage,
  makeHome,
  movePage,
  suggestRoute,
  tidyRoute,
  updatePage,
  type Site,
  type SitePage,
  siteId,
} from '@livesite/design/site';
import { track } from '@/lib/telemetry';
import { setSiteEditor, useSiteEditor } from './site-editor-store';
import { SitePanel } from './site-ui';
import { useSite } from './useSite';
import { useSiteView } from './site-view';

const House = lucideGlyph(lucideHouse, 14);
const Eye = lucideGlyph(lucideEye, 16);
const EyeOff = lucideGlyph(lucideEyeOff, 16);
const Grip = lucideGlyph(lucideGripVertical, 14);
const Plus = lucideGlyph(lucidePlus, 16);
const Up = lucideGlyph(lucideArrowUp, 14);
const Down = lucideGlyph(lucideArrowDown, 14);
const Copy = lucideGlyph(lucideCopy, 14);
const Bin = lucideGlyph(lucideTrash2, 14);

const FIELD =
  'w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
const ICON_BUTTON =
  'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

export function SitePagesPanel() {
  const { site, canEdit, commit } = useSite();
  const current = useSiteEditor((s) => s.pageId);
  const { focus } = useSiteView();
  const [adding, setAdding] = useState(false);
  // Rows reorder by drag as every editor's lists do (useRowReorderDrag): a caret shows where the row lands and the
  // move commits on release; a mouse or pen drags the row's head, a finger its grip, so the panel still scrolls.
  const reorder = useRowReorderDrag({
    slot: 'site-page-slot',
    count: site?.pages.length ?? 0,
    disabled: !canEdit,
    onDrop: (id, drop) => {
      if (!site) return;
      const to = rowDropIndex(
        site.pages.findIndex((p) => p.id === id),
        drop,
        site.pages.length,
      );
      if (to === null) return;
      commit((s) => movePage(s, id, to));
      track('Element', 'Reordered', 'SitePage');
    },
  });
  if (!site) return null;
  const currentId = current ?? site.pages[0]?.id;
  const go = (id: string) => {
    setSiteEditor({ pageId: id });
    requestAnimationFrame(() => focus(id));
  };
  return (
    <SitePanel
      name="Pages"
      title={`Pages · ${site.pages.length}`}
      side="left"
      width={300}
      onClose={() => setSiteEditor({ panel: null })}
      footer={
        canEdit ? (
          <div className="border-t border-slate-100 p-3 dark:border-slate-800">
            {adding ? (
              <AddPageForm
                site={site}
                onDone={(title) => {
                  setAdding(false);
                  if (!title) return;
                  // Named before the commit, so the new page is gone to without reading the updater's result.
                  const id = siteId('p');
                  const full = site.pages.length >= SITE_LIMITS.pages;
                  commit((s) => addPage(s, title, [], id).site);
                  track('Element', 'Added', 'SitePage');
                  if (!full) go(id);
                }}
              />
            ) : (
              <Button
                variant="secondary"
                className="w-full"
                disabled={site.pages.length >= SITE_LIMITS.pages}
                onClick={() => setAdding(true)}
              >
                <Plus />
                Add Page
              </Button>
            )}
          </div>
        ) : null
      }
    >
      <ol
        className="p-2"
        aria-label="Pages"
        onPointerMove={reorder.moveDrag}
        onPointerUp={reorder.endDrag}
        onPointerCancel={reorder.endDrag}
      >
        {site.pages.map((page, i) => (
          <li
            key={page.id}
            data-site-page-slot={i}
            className={reorder.moving && reorder.draggingId === page.id ? 'opacity-40' : ''}
          >
            {reorder.caretBefore(i) ? <DropCaret /> : null}
            <PageRow
              site={site}
              page={page}
              index={i}
              open={page.id === currentId}
              canEdit={canEdit}
              onOpen={(at) => {
                // The click a drag's release sends is the drag's, not a press of the row.
                if (!reorder.consumeDragClick(at)) go(page.id);
              }}
              onHeadPointerDown={(e) => {
                // Not from a field or a button's own press: those keep their clicks and their text selection.
                if (e.pointerType === 'touch') return;
                if ((e.target as Element).closest('input, textarea, select')) return;
                reorder.beginDrag(e, page.id);
              }}
              onGripPointerDown={(e) => {
                if (e.pointerType === 'touch') reorder.beginDrag(e, page.id);
              }}
              commit={commit}
            />
          </li>
        ))}
        {reorder.caretAfterLast ? <DropCaret /> : null}
      </ol>
    </SitePanel>
  );
}

function PageRow({
  site,
  page,
  index,
  open,
  canEdit,
  onOpen,
  onHeadPointerDown,
  onGripPointerDown,
  commit,
}: {
  site: Site;
  page: SitePage;
  index: number;
  open: boolean;
  canEdit: boolean;
  onOpen: (at: number) => void;
  onHeadPointerDown: (e: React.PointerEvent) => void;
  onGripPointerDown: (e: React.PointerEvent) => void;
  commit: (fn: (s: Site) => Site) => void;
}) {
  const home = page.route === HOME_ROUTE;
  const inNav = page.nav !== false;
  return (
    <div
      className={`rounded-lg ${open ? 'bg-slate-50 ring-1 ring-slate-200 dark:bg-slate-800/60 dark:ring-slate-700' : ''}`}
    >
      <div
        className={`flex items-center gap-1 pr-1 ${canEdit ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={canEdit ? onHeadPointerDown : undefined}
      >
        {canEdit ? (
          <span
            className="flex h-10 w-6 shrink-0 cursor-grab touch-none items-center justify-center text-slate-400"
            aria-hidden
            onPointerDown={onGripPointerDown}
          >
            <Grip />
          </span>
        ) : null}
        <button
          type="button"
          aria-current={open ? 'page' : undefined}
          onClick={(e) => onOpen(e.timeStamp)}
          className="flex min-w-0 flex-1 cursor-pointer flex-col items-start rounded-md px-1.5 py-2 text-left"
        >
          <span className="flex max-w-full items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
            {home ? (
              <span role="img" className="text-cyan-700 dark:text-cyan-300" aria-label="Home Page">
                <House />
              </span>
            ) : null}
            <span className="truncate">{page.title || 'Untitled Page'}</span>
          </span>
          <span className="max-w-full truncate font-mono text-xs text-slate-500 dark:text-slate-400">
            {page.route}
          </span>
        </button>
        {canEdit ? (
          <button
            type="button"
            className={ICON_BUTTON}
            aria-pressed={inNav}
            aria-label={
              inNav
                ? `Hide ${page.title} from the Navigation`
                : `Show ${page.title} in the Navigation`
            }
            onClick={() =>
              commit((s) => updatePage(s, page.id, { nav: inNav ? false : undefined }))
            }
          >
            {inNav ? <Eye /> : <EyeOff />}
          </button>
        ) : null}
      </div>
      {open && canEdit ? (
        <PageSettings site={site} page={page} index={index} commit={commit} key={page.id} />
      ) : null}
    </div>
  );
}

function PageSettings({
  site,
  page,
  index,
  commit,
}: {
  site: Site;
  page: SitePage;
  index: number;
  commit: (fn: (s: Site) => Site) => void;
}) {
  const home = page.route === HOME_ROUTE;
  const [route, setRoute] = useState(page.route);
  const tidy = tidyRoute(route);
  const problem = home ? null : checkRoute(tidy, site.pages, page.id);
  const saveRoute = () => {
    if (home || problem || tidy === page.route) return setRoute(page.route);
    commit((s) => updatePage(s, page.id, { route: tidy }));
    setRoute(tidy);
  };
  return (
    // The icon row's own 32 px targets hold 8 px under their icons, so the box keeps a smaller foot than its sides
    // (the gap under the row reads as the fields' gap).
    <div className="space-y-3 px-3 pb-2 pt-1">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Title
        </span>
        <input
          className={FIELD}
          defaultValue={page.title}
          maxLength={SITE_LIMITS.titleLength}
          onBlur={(e) => {
            const title = e.currentTarget.value.trim();
            if (title && title !== page.title) commit((s) => updatePage(s, page.id, { title }));
          }}
          onKeyDown={(e) => !isComposingKey(e) && e.key === 'Enter' && e.currentTarget.blur()}
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Address
        </span>
        <input
          className={`${FIELD} font-mono`}
          value={route}
          disabled={home}
          aria-invalid={!!problem}
          maxLength={SITE_LIMITS.routeLength}
          onChange={(e) => setRoute(e.currentTarget.value)}
          onBlur={saveRoute}
          onKeyDown={(e) => {
            if (isComposingKey(e)) return;
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') setRoute(page.route);
          }}
        />
        <span
          className={`mt-1 block text-xs ${problem ? 'text-rose-700 dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'}`}
          role={problem ? 'alert' : undefined}
        >
          {home
            ? 'The home page is always at /.'
            : problem
              ? ROUTE_PROBLEM_TEXT[problem]
              : 'Lowercase words joined by hyphens, like /our-menu.'}
        </span>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Search Description
        </span>
        <textarea
          className={`${FIELD} min-h-[64px] resize-y`}
          defaultValue={page.seo?.description ?? ''}
          maxLength={SITE_LIMITS.descriptionLength}
          placeholder="One or two sentences search engines and link previews show."
          onBlur={(e) => {
            const description = e.currentTarget.value.trim();
            if (description === (page.seo?.description ?? '')) return;
            const { description: _old, ...rest } = page.seo ?? {};
            commit((s) =>
              updatePage(s, page.id, { seo: description ? { ...rest, description } : rest }),
            );
          }}
        />
      </label>
      {home ? null : (
        // Its own line: beside the four icons it wrapped them onto a second, ragged row.
        <Button variant="secondary" size="xs" onClick={() => commit((s) => makeHome(s, page.id))}>
          <House />
          Make Home Page
        </Button>
      )}
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label="Move Up"
          disabled={index === 0}
          onClick={() => commit((s) => movePage(s, page.id, index - 1))}
        >
          <Up />
        </button>
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label="Move Down"
          disabled={index === site.pages.length - 1}
          onClick={() => commit((s) => movePage(s, page.id, index + 1))}
        >
          <Down />
        </button>
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label="Duplicate Page"
          disabled={site.pages.length >= SITE_LIMITS.pages}
          onClick={() => {
            commit((s) => duplicatePage(s, page.id).site);
            track('Element', 'Duplicated', 'SitePage');
          }}
        >
          <Copy />
        </button>
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label="Delete Page"
          disabled={site.pages.length <= 1}
          onClick={() => {
            commit((s) => deletePage(s, page.id));
            setSiteEditor({ pageId: null, selection: null });
            track('Element', 'Deleted', 'SitePage');
          }}
        >
          <Bin />
        </button>
      </div>
    </div>
  );
}

function AddPageForm({ site, onDone }: { site: Site; onDone: (title: string | null) => void }) {
  const [title, setTitle] = useState('');
  const route = title.trim() ? suggestRoute(title, site.pages) : '';
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        onDone(title.trim() || null);
      }}
    >
      <input
        autoFocus
        className={FIELD}
        placeholder="Page Name, like Menu"
        value={title}
        maxLength={SITE_LIMITS.titleLength}
        onChange={(e) => setTitle(e.currentTarget.value)}
        onKeyDown={(e) => !isComposingKey(e) && e.key === 'Escape' && onDone(null)}
      />
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-slate-500">{route}</span>
        <Button variant="ghost" size="xs" type="button" onClick={() => onDone(null)}>
          Cancel
        </Button>
        <Button size="xs" type="submit" disabled={!title.trim()}>
          Add Page
        </Button>
      </div>
    </form>
  );
}
