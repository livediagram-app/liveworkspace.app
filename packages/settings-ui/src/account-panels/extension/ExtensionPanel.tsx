'use client';

import { BrandMark, WorkspaceMark, type BrandApp } from '@liveworkspace/brand';
import { EXTENSION_CATEGORY } from '@liveworkspace/settings/account';
import { BUTTON } from '../account-ui';
import { extensionHelpUrl, extensionInstallUrl, EXTENSION_STORE_URL } from './extension-links';

// Settings › Browser Extension (liveworkspace/docs/specs/010-site/site.md "Settings", Browser Extension): a drawing of
// a browser with the extension's command bar and side panel open, one line on what it does, Add to Chrome and Learn
// More. Add to Chrome opens the store listing, or the help article until the listing is published. Nothing to read:
// it draws at once, in its own chunk like the other account panels.
export function ExtensionPanel({ store = EXTENSION_STORE_URL }: { store?: string | null }) {
  const install = extensionInstallUrl(store);
  return (
    <div className="flex flex-col gap-4">
      <BrowserDrawing />
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          liveworkspace in your browser
        </p>
        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {EXTENSION_CATEGORY.description}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <a href={install} target="_blank" rel="noopener noreferrer" className={BUTTON.primary}>
          Add to Chrome
        </a>
        <a
          href={extensionHelpUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className={BUTTON.secondary}
        >
          Learn More
        </a>
      </div>
      {store ? null : (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Coming to the Chrome Web Store soon. Until then, the guide shows how to add it.
        </p>
      )}
    </div>
  );
}

// The apps the drawing's command bar and side panel list.
const BAR: readonly BrandApp[] = ['livediagram', 'liveplanner'];
const PANEL: readonly BrandApp[] = ['liveplanner', 'livedocuments', 'livedesign', 'liveknowledge'];

// A browser window: its tab strip and address bar with the extension pinned, a page, the side panel listing items
// beside it, and the command bar over the page with its shortcut.
function BrowserDrawing() {
  return (
    <div
      aria-hidden
      className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950"
    >
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900">
        <span className="flex gap-1">
          <span className="size-2 rounded-full bg-rose-400" />
          <span className="size-2 rounded-full bg-amber-400" />
          <span className="size-2 rounded-full bg-emerald-400" />
        </span>
        <span className="ml-1 h-4 flex-1 rounded-full bg-slate-100 dark:bg-slate-800" />
        <span className="flex size-5 items-center justify-center rounded-md bg-slate-100 ring-2 ring-slate-900/80 dark:bg-slate-800 dark:ring-white/80">
          <WorkspaceMark className="size-3.5" />
        </span>
      </div>
      <div className="relative flex h-[132px]">
        <div className="flex flex-1 flex-col gap-1.5 p-3">
          <span className="h-2 w-2/5 rounded-full bg-slate-300 dark:bg-slate-700" />
          <span className="h-1.5 w-4/5 rounded-full bg-slate-200 dark:bg-slate-800" />
          <span className="h-1.5 w-3/5 rounded-full bg-slate-200 dark:bg-slate-800" />
          <span className="h-1.5 w-2/3 rounded-full bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="absolute top-7 left-4 w-[52%] rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-600 dark:bg-slate-800">
          <div className="flex items-center gap-1.5 px-1 pb-1">
            <WorkspaceMark className="size-3" />
            <span className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-600" />
            <span className="rounded border border-slate-300 px-1 text-[8px] leading-3 font-semibold text-slate-500 dark:border-slate-500 dark:text-slate-300">
              Alt L
            </span>
          </div>
          {BAR.map((app, i) => (
            <div
              key={app}
              className={`flex items-center gap-1.5 rounded px-1 py-0.5 ${i === 0 ? 'bg-slate-100 dark:bg-slate-700' : ''}`}
            >
              <BrandMark app={app} className="size-3" />
              <span className="h-1.5 w-1/2 rounded-full bg-slate-300 dark:bg-slate-500" />
            </div>
          ))}
        </div>
        <div className="flex w-[34%] flex-col gap-1.5 border-l border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
          {PANEL.map((app) => (
            <div key={app} className="flex items-center gap-1.5">
              <BrandMark app={app} className="size-3.5 shrink-0" />
              <span className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
