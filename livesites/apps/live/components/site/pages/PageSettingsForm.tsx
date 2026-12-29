'use client';
// A page's settings, in a popover at its row's More button (PageSettingsPopover) (docs/specs/004-interface-design/site-editor.md "Pages sidebar"):
// title, address (checked as it is typed; the home page is always /) and search description. The verbs (Set as Home
// Page, Duplicate, Delete, the moves) are in the row's More menu.
import { isComposingKey } from '@liveworkspace/ui';
import { useState } from 'react';
import {
  HOME_ROUTE,
  ROUTE_PROBLEM_TEXT,
  SITE_LIMITS,
  checkRoute,
  tidyRoute,
  updatePage,
  type Site,
  type SitePage,
} from '@livesites/design/site';

export const PAGE_FIELD =
  'w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 dark:disabled:bg-slate-900 dark:disabled:text-slate-400';

export function PageSettingsForm({
  site,
  page,
  commit,
}: {
  site: Site;
  page: SitePage;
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
    <div data-page-settings="" className="space-y-3 px-3 pb-3 pt-1">
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Title
        </span>
        <input
          className={PAGE_FIELD}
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
          className={`${PAGE_FIELD} font-mono`}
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
              : 'Lowercase words joined by hyphens. A page inside another starts with its address.'}
        </span>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Search Description
        </span>
        <textarea
          className={`${PAGE_FIELD} min-h-[64px] resize-y`}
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
    </div>
  );
}
