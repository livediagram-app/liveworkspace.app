import { WorkspaceMark } from '@liveworkspace/brand';
import type { CSSProperties } from 'react';
import { AppMark } from '@/components/landing/AppLogo';
import { listedApps } from '@/lib/apps';

// The Web Extension page's picture (liveworkspace/docs/specs/010-site/site.md "Build with CLI and Web Extension"): the
// extension's popup. Drawn in the page, still, decorative: one accessible name on the frame, the parts hidden.

const ink = (deep: string, light: string) =>
  ({ '--lw-ink': deep, '--lw-ink-dark': light }) as CSSProperties;

export function PopupArt() {
  const apps = listedApps('elsewhere').slice(0, 6);
  return (
    <figure
      aria-label="The liveworkspace extension’s popup: search, your recent work with previews, and New File"
      className="relative w-full max-w-[28rem]"
    >
      <div
        aria-hidden
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_24px_60px_-24px_rgba(15,23,42,0.45)] dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <WorkspaceMark className="size-5" />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            liveworkspace
          </span>
          <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <span className="text-optical-centre">My Space</span>
          </span>
        </div>
        <div className="px-4 pt-3">
          <div className="flex h-9 items-center rounded-lg border-[1.5px] border-slate-800 px-3 text-xs text-slate-400 dark:border-slate-300">
            Search every app…
          </div>
          <div className="mt-3 flex gap-4 border-b border-slate-100 text-[11px] font-semibold text-slate-500 dark:border-slate-800">
            <span className="border-b-2 border-slate-900 pb-1.5 text-slate-900 dark:border-white dark:text-white">
              Jump Back In
            </span>
            <span>Pinned</span>
            <span>Inbox</span>
            <span>Shared</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 p-4">
          {apps.map((app, i) => (
            <div
              key={app.id}
              style={ink(app.deep, app.light)}
              className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <div className="relative h-12 bg-slate-50 dark:bg-slate-800">
                <span className="absolute top-2 left-2 h-1.5 w-8 rounded-full bg-[var(--lw-ink)] opacity-60 dark:bg-[var(--lw-ink-dark)]" />
                <span className="absolute top-5 left-2 h-1.5 w-12 rounded-full bg-slate-200 dark:bg-slate-700" />
                <span className="absolute top-8 left-2 h-1.5 w-6 rounded-full bg-slate-200 dark:bg-slate-700" />
                {i === 1 && (
                  <span className="absolute right-1.5 bottom-1.5 size-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-800" />
                )}
              </div>
              <div className="flex items-center gap-1.5 px-1.5 py-1.5">
                <AppMark app={app} className="size-3.5 shrink-0" />
                <span className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-700" />
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 border-t border-slate-100 px-4 py-2.5 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <span>Capture</span>
          <span>Open Side Panel</span>
          <span className="ml-auto rounded-lg bg-slate-900 px-2.5 py-1 text-white dark:bg-white dark:text-slate-900">
            New File
          </span>
        </div>
      </div>
    </figure>
  );
}
