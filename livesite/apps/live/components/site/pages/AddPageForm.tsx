'use client';
// Add Page's name field (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): a name, the address it will
// have shown as it is typed (inside the page it is added to, for Add Page Inside), Enter to add, Escape to cancel.
import { isComposingKey } from '@liveworkspace/ui';
import { useState } from 'react';
import { Button } from '@livesite/ui';
import {
  SITE_LIMITS,
  childRouteBase,
  slugify,
  suggestRoute,
  type Site,
} from '@livesite/design/site';
import { PAGE_FIELD } from './PageSettingsForm';

export function AddPageForm({
  site,
  parentId,
  onDone,
}: {
  site: Site;
  parentId: string | null;
  onDone: (title: string | null) => void;
}) {
  const [title, setTitle] = useState('');
  const parent = parentId ? site.pages.find((p) => p.id === parentId) : null;
  const route = !title.trim()
    ? ''
    : parent
      ? `${childRouteBase(site.pages, parent.id)}/${slugify(title) || 'page'}`
      : suggestRoute(title, site.pages);
  return (
    <form
      data-add-page=""
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        onDone(title.trim() || null);
      }}
    >
      {parent ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Inside{' '}
          <span className="font-medium text-slate-700 dark:text-slate-200">{parent.title}</span>
        </p>
      ) : null}
      <input
        autoFocus
        aria-label="Page Name"
        className={PAGE_FIELD}
        placeholder="Page Name, like Menu"
        value={title}
        maxLength={SITE_LIMITS.titleLength}
        onChange={(e) => setTitle(e.currentTarget.value)}
        onKeyDown={(e) => !isComposingKey(e) && e.key === 'Escape' && onDone(null)}
      />
      {/* The address it will get, on a line of its own so a child's whole address shows. */}
      <p className="truncate px-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
        {route}
      </p>
      <div className="flex items-center justify-end gap-2">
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
