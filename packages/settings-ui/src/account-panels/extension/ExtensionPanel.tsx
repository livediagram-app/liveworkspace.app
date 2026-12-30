'use client';

import { useEffect, useState } from 'react';
import { BrandMark, WorkspaceMark, type BrandApp } from '@liveworkspace/brand';
import { lucideCircleCheck, lucidePuzzle } from '@liveworkspace/icons/lucide';
import { EXTENSION_CATEGORY } from '@liveworkspace/settings/account';
import { EXTENSION_STORE_URL } from '@liveworkspace/sites/extension';
import { lucideGlyph } from '@liveworkspace/ui';
import { BUTTON } from '../account-ui';
import {
  browserKind,
  canAskExtension,
  changeExtensionSetting,
  detectExtension,
  readExtensionSettings,
  type BrowserKind,
  type ExtensionPresence,
} from './extension-detect';
import { extensionHelpUrl } from './extension-links';
import {
  ExtensionSettings,
  type ChangeExtensionSetting,
  type ReadExtensionSettings,
} from './ExtensionSettings';

const CheckGlyph = /* @__PURE__ */ lucideGlyph(lucideCircleCheck, 16);
const PuzzleGlyph = /* @__PURE__ */ lucideGlyph(lucidePuzzle, 14);

type Presence = 'checking' | ExtensionPresence;

// Settings › Browser Extension (liveworkspace/docs/specs/010-site/site.md "Settings", Browser Extension): what the
// extension does, then one of two states. Not installed: a drawing of a browser with its command bar and side panel,
// Add to Chrome (the Chrome Web Store listing, in a new tab) and Learn More. Installed (it answered the page's `hello`,
// extension-detect.ts): Connected, and how to find and pin it from Chrome's puzzle piece, drawn. While it asks (a few
// milliseconds when an extension is there; at once when none can be asked), the space below the words stays empty
// rather than flashing the wrong state. Installed at a version that says it can (`settings` in its hello), its
// Extension Settings follow (ExtensionSettings.tsx); an older copy shows none.
export function ExtensionPanel({
  store = EXTENSION_STORE_URL,
  detect = detectExtension,
  browser = browserKind(),
  readSettings = readExtensionSettings,
  changeSetting = changeExtensionSetting,
  reload = reloadPage,
}: {
  store?: string;
  detect?: () => Promise<ExtensionPresence>;
  browser?: BrowserKind;
  readSettings?: ReadExtensionSettings;
  changeSetting?: ChangeExtensionSetting;
  /** Reloads the page, after an install or update the page could not have heard of. */
  reload?: () => void;
}) {
  const [presence, setPresence] = useState<Presence>(() =>
    detect === detectExtension && !canAskExtension() ? { installed: false } : 'checking',
  );
  // Asked once, when the panel opens.
  const asking = presence === 'checking';
  useEffect(() => {
    if (!asking) return;
    let live = true;
    void detect().then((found) => {
      if (live) setPresence(found);
    });
    return () => {
      live = false;
    };
  }, [asking, detect]);

  return (
    <div className="flex flex-col gap-4">
      {presence === 'checking' ? (
        <div aria-busy className="h-[171px]" />
      ) : presence.installed ? (
        <FindItDrawing />
      ) : (
        <BrowserDrawing />
      )}
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          liveworkspace in your browser
        </p>
        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {EXTENSION_CATEGORY.description}
        </p>
      </div>
      <div aria-live="polite" className="flex flex-col gap-4">
        {presence === 'checking' ? null : presence.installed ? (
          <Connected />
        ) : (
          <Install store={store} browser={browser} reload={reload} />
        )}
      </div>
      {presence !== 'checking' && presence.installed && presence.settings ? (
        <ExtensionSettings read={readSettings} change={changeSetting} />
      ) : null}
    </div>
  );
}

function LearnMore() {
  return (
    <a
      href={extensionHelpUrl()}
      target="_blank"
      rel="noopener noreferrer"
      className={BUTTON.secondary}
    >
      Learn More
    </a>
  );
}

// Where the listing is, and what this browser needs to know about it.
const BROWSER_NOTE: Record<BrowserKind, string> = {
  chromium: 'Free from the Chrome Web Store, for Chrome, Brave and other Chromium browsers.',
  edge: 'Edge adds it from the Chrome Web Store: choose Allow extensions from other stores when it asks.',
  unsupported:
    'It runs in Chrome, Edge, Brave and other Chromium browsers on a computer. Open Settings in one of them to add it.',
};

const reloadPage = () => window.location.reload();

// A browser lets a page ask an extension only if it was installed, at a version that can answer, when the page loaded:
// after adding or updating it, this page keeps reading it as missing until it is reloaded.
function Install({
  store,
  browser,
  reload,
}: {
  store: string;
  browser: BrowserKind;
  reload: () => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <a href={store} target="_blank" rel="noopener noreferrer" className={BUTTON.primary}>
          Add to Chrome
        </a>
        <LearnMore />
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">{BROWSER_NOTE[browser]}</p>
      {browser === 'unsupported' ? null : (
        <p className="-mt-2 text-xs text-slate-500 dark:text-slate-400">
          Installed it already?{' '}
          <button
            type="button"
            onClick={reload}
            className="cursor-pointer font-semibold text-slate-700 underline underline-offset-2 hover:decoration-2 dark:text-slate-200"
          >
            Reload
          </button>{' '}
          this page.
        </p>
      )}
    </>
  );
}

function Connected() {
  return (
    <>
      <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
        <CheckGlyph aria-hidden className="shrink-0" />
        Connected: the extension is installed in this browser.
      </p>
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">Find it in Chrome</p>
        <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <li>
            Click the puzzle piece
            <PuzzleGlyph aria-hidden className="mx-1 inline-block align-[-2px]" />
            at the right of the toolbar.
          </li>
          <li>
            Click the pin beside liveworkspace, so its button stays in the toolbar. Press Alt L on
            any page for its command bar.
          </li>
        </ol>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <LearnMore />
      </div>
    </>
  );
}

// A step's number on the drawing, where the person clicks.
function Step({ n }: { n: number }) {
  return (
    <span className="flex size-4 items-center justify-center rounded-full bg-slate-900 text-[9px] leading-none font-bold text-white dark:bg-white dark:text-slate-900">
      <span className="text-optical-centre">{n}</span>
    </span>
  );
}

// Lucide's pin, drawn here since the vendored set has no pin.
function PinGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

// Chrome's toolbar with the extensions menu open: (1) the puzzle piece, (2) the pin beside liveworkspace, and the
// pinned button it leaves in the toolbar. Our own drawing, in the panel's illustration style, not Google's pixels.
function FindItDrawing() {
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
        <span className="flex size-5 items-center justify-center rounded-md border border-dashed border-slate-400 bg-slate-100 dark:border-slate-500 dark:bg-slate-800">
          <WorkspaceMark className="size-3.5" />
        </span>
        <span className="relative flex size-5 items-center justify-center rounded-md bg-slate-100 text-slate-700 ring-2 ring-slate-900/80 dark:bg-slate-800 dark:text-slate-200 dark:ring-white/80">
          <PuzzleGlyph />
          <span className="absolute -top-2 -left-2.5">
            <Step n={1} />
          </span>
        </span>
      </div>
      <div className="relative h-[132px]">
        <div className="flex flex-col gap-1.5 p-3">
          <span className="h-2 w-1/3 rounded-full bg-slate-300 dark:bg-slate-700" />
          <span className="h-1.5 w-1/2 rounded-full bg-slate-200 dark:bg-slate-800" />
          <span className="h-1.5 w-2/5 rounded-full bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="absolute top-1.5 right-2 w-[62%] max-w-[260px] rounded-lg border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-600 dark:bg-slate-800">
          <span className="mb-1.5 block h-1.5 w-1/3 rounded-full bg-slate-300 dark:bg-slate-500" />
          <div className="flex items-center gap-2 rounded-md bg-slate-100 px-1.5 py-1 dark:bg-slate-700">
            <WorkspaceMark className="size-4 shrink-0" />
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              liveworkspace
            </span>
            <span className="relative ml-auto flex size-5 items-center justify-center rounded-md text-slate-700 ring-2 ring-slate-900/80 dark:text-slate-100 dark:ring-white/80">
              <PinGlyph className="size-3.5" />
              <span className="absolute -top-2 -right-2.5">
                <Step n={2} />
              </span>
            </span>
          </div>
          {[0, 1].map((row) => (
            <div key={row} className="flex items-center gap-2 px-1.5 py-1">
              <span className="size-4 shrink-0 rounded bg-slate-200 dark:bg-slate-600" />
              <span className="h-1.5 w-2/5 rounded-full bg-slate-200 dark:bg-slate-600" />
              <PinGlyph className="ml-auto size-3.5 text-slate-300 dark:text-slate-500" />
            </div>
          ))}
        </div>
      </div>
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
