'use client';
// Add Page's fields (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): the page's Title, and its Address,
// which follows the title (inside the page it is added to, for Add Page Inside) until it is typed into, and is checked
// as it is typed with the reason when it cannot be used. Enter adds it, Escape cancels.
import { isComposingKey } from '@liveworkspace/ui';
import { useId, useState } from 'react';
import { Button } from '@livesites/ui';
import {
  ROUTE_PROBLEM_TEXT,
  SITE_LIMITS,
  checkRoute,
  childRouteBase,
  slugify,
  suggestRoute,
  tidyRoute,
  type Site,
} from '@livesites/design/site';
import { PAGE_FIELD } from './PageSettingsForm';

export type NewPage = { title: string; route: string };

export function AddPageForm({
  site,
  parentId,
  onDone,
  className = 'space-y-2',
}: {
  site: Site;
  parentId: string | null;
  onDone: (page: NewPage | null) => void;
  className?: string;
}) {
  const [title, setTitle] = useState('');
  // Null while the address follows the title.
  const [typed, setTyped] = useState<string | null>(null);
  const ids = useId();
  const parent = parentId ? site.pages.find((p) => p.id === parentId) : null;
  const suggested = !title.trim()
    ? ''
    : parent
      ? `${childRouteBase(site.pages, parent.id)}/${slugify(title) || 'page'}`
      : suggestRoute(title, site.pages);
  const route = typed ?? suggested;
  const tidy = tidyRoute(route);
  const problem = typed !== null && route ? checkRoute(tidy, site.pages) : null;
  const ready = !!title.trim() && !!route && !problem;
  const cancelKey = (e: React.KeyboardEvent) =>
    !isComposingKey(e) && e.key === 'Escape' && onDone(null);
  return (
    <form
      data-add-page=""
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onDone({ title: title.trim(), route: typed === null ? suggested : tidy });
      }}
    >
      {parent ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Inside{' '}
          <span className="font-medium text-slate-700 dark:text-slate-200">{parent.title}</span>
        </p>
      ) : null}
      <label className="block" htmlFor={`${ids}-title`}>
        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Title
        </span>
        <input
          id={`${ids}-title`}
          autoFocus
          className={PAGE_FIELD}
          placeholder="Like Menu or Contact"
          value={title}
          maxLength={SITE_LIMITS.titleLength}
          onChange={(e) => setTitle(e.currentTarget.value)}
          onKeyDown={cancelKey}
        />
      </label>
      <div>
        <label
          htmlFor={`${ids}-route`}
          className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
        >
          Address
        </label>
        <input
          id={`${ids}-route`}
          className={`${PAGE_FIELD} font-mono text-[13px]`}
          placeholder="/menu"
          value={route}
          aria-invalid={!!problem}
          aria-describedby={`${ids}-route-note`}
          maxLength={SITE_LIMITS.routeLength}
          onChange={(e) => setTyped(e.currentTarget.value)}
          onKeyDown={cancelKey}
        />
        <span
          id={`${ids}-route-note`}
          role={problem ? 'alert' : undefined}
          className={`mt-1 block text-xs ${problem ? 'text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}
        >
          {problem
            ? ROUTE_PROBLEM_TEXT[problem]
            : typed === null
              ? 'Follows the title until you change it.'
              : 'Lowercase words joined by hyphens.'}
        </span>
      </div>
      <div className="flex items-center justify-end gap-2 pt-1">
        <Button variant="ghost" size="xs" type="button" onClick={() => onDone(null)}>
          Cancel
        </Button>
        <Button size="xs" type="submit" disabled={!ready}>
          Add Page
        </Button>
      </div>
    </form>
  );
}
