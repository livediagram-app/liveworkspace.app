'use client';
// The Publish sheet's list of connected sources changed since the last publish
// (docs/specs/050-connected-content/connected-content.md "Publishing"): each source's app logo, its name and which
// app it changed in, and Show, which closes the sheet and selects the section on the canvas. Publishing takes them.
import { BrandMark } from '@liveworkspace/brand';
import { closePublish } from '@/components/publish/publish-store';
import type { ChangedSource } from './connected-store';
import { setSiteEditor } from '../site-editor-store';
import { KIND_APP, updatedWords } from './connected-words';

export function ChangedSources({ sources }: { sources: readonly ChangedSource[] }) {
  if (sources.length === 0) return null;
  return (
    <section aria-labelledby="publish-changed-sources" className="flex flex-col gap-2">
      <h3
        id="publish-changed-sources"
        className="text-xs font-semibold text-slate-500 dark:text-slate-400"
      >
        Updated Since You Published
      </h3>
      <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
        {sources.map((c) => {
          const app = KIND_APP[c.source.kind];
          const first = c.sectionIds[0]!;
          return (
            <li key={c.key} className="flex min-h-12 items-center gap-3 py-2 pl-3 pr-1.5">
              <BrandMark app={app} className="size-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                  {c.source.name || app}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {updatedWords(c.source.kind)}
                  {c.sectionIds.length > 1 ? ` · ${c.sectionIds.length} sections` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  closePublish();
                  setSiteEditor({ pageId: c.pageIds[0] ?? null, selection: { sectionId: first } });
                }}
                aria-label={`Show ${c.source.name || app} on the canvas`}
                className="h-10 shrink-0 cursor-pointer rounded-lg px-3 text-sm font-medium text-cyan-700 hover:bg-cyan-50 dark:text-cyan-300 dark:hover:bg-cyan-950/50"
              >
                Show
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
