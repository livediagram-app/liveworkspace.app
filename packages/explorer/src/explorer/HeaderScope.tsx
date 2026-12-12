'use client';

// The header's Which apps picker (liveworkspace/docs/specs/004-index/one-explorer.md "Which apps", owner 2026-12-12):
// one button beside the account menu showing the chosen apps' logos (liveworkspace's for All Apps), which opens a
// list of every app to tick, several at once, with All Apps at the top. The one place on the Explorer's pages the
// scope changes; the choice rides in the address (`?apps=`). Below `lg` the button is the logos alone.

import { useId, useState, type ReactNode } from 'react';
import { APPS, type App } from '@liveworkspace/index-client';
import { ResponsivePopover } from '@liveworkspace/ui';
import { siteOf } from '../words';
import { useExplorer } from './context';

const ALL_APPS = 'All Apps';

export function HeaderScope() {
  const { apps, setApps: setAppsNow, renderAppLogo, onWorkspace } = useExplorer();
  // Each choice reported by its shape (one, several, all), never which apps.
  const setApps = (next: readonly App[] | null) => {
    onWorkspace?.(next === null ? 'Apps.All' : next.length === 1 ? 'Apps.One' : 'Apps.Several');
    setAppsNow(next);
  };
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const titleId = useId();
  const chosen = apps ?? [];
  const label =
    chosen.length === 0
      ? ALL_APPS
      : chosen.length === 1
        ? siteOf(chosen[0]!).name
        : `${chosen.length} Apps`;
  const toggle = (app: App) => {
    const next = chosen.includes(app) ? chosen.filter((a) => a !== app) : [...chosen, app];
    // In APPS' order, so the address reads the same whichever was ticked first; none or every one is All Apps.
    const ordered = APPS.filter((a) => next.includes(a));
    setApps(ordered.length === 0 || ordered.length === APPS.length ? null : ordered);
  };
  const shown = chosen.length === 0 ? (['all'] as const) : chosen.slice(0, 3);
  const logoIcons = shown.map((a) => {
    const logoIcon = renderAppLogo?.(a);
    return (
      <span
        key={a}
        className="flex size-6 items-center justify-center rounded-full bg-white ring-2 ring-white dark:bg-slate-900 dark:ring-slate-900"
      >
        {logoIcon}
      </span>
    );
  });
  return (
    <div data-header-scope="" className="flex shrink-0 items-center">
      <button
        ref={setAnchor}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Which apps: ${label}`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white pr-3 pl-1.5 text-[13px] font-semibold text-slate-800 transition duration-micro hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <span className="flex items-center -space-x-1.5" aria-hidden>
          {logoIcons}
          {chosen.length > 3 ? (
            <span className="flex size-6 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600 ring-2 ring-white dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-900">
              <span className="text-optical-centre">+{chosen.length - 3}</span>
            </span>
          ) : null}
        </span>
        <span className="text-optical-centre hidden lg:inline">{label}</span>
        <svg viewBox="0 0 12 12" className="size-3 text-slate-400" aria-hidden fill="none">
          <path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
        </svg>
      </button>
      <ResponsivePopover
        open={open}
        onClose={() => setOpen(false)}
        anchor={anchor}
        titleId={titleId}
        width={280}
      >
        <p
          id={titleId}
          className="m-0 mb-2 text-[13px] font-semibold text-slate-900 dark:text-slate-100"
        >
          Which Apps
        </p>
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          <li>
            <ScopeRow
              checked={chosen.length === 0}
              onChange={() => setApps(null)}
              logo={renderAppLogo?.('all')}
              name={ALL_APPS}
              line="Every app’s files"
            />
          </li>
          <li role="separator" className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
          {APPS.map((a) => (
            <li key={a}>
              <ScopeRow
                checked={chosen.includes(a)}
                onChange={() => toggle(a)}
                logo={renderAppLogo?.(a)}
                name={siteOf(a).name}
              />
            </li>
          ))}
        </ul>
      </ResponsivePopover>
    </div>
  );
}

function ScopeRow({
  checked,
  onChange,
  logo,
  name,
  line,
}: {
  checked: boolean;
  onChange: () => void;
  logo: ReactNode;
  name: string;
  line?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-[13px] text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="size-4 shrink-0 accent-brand-600"
      />
      <span className="flex size-5 shrink-0 items-center justify-center" aria-hidden>
        {logo}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold">{name}</span>
        {line ? <span className="text-xs text-slate-500 dark:text-slate-400">{line}</span> : null}
      </span>
    </label>
  );
}
