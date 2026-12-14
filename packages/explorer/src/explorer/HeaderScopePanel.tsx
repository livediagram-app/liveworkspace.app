'use client';

// The Which Apps panel (one-explorer.md "Which Apps"): loaded the first time the picker opens (HeaderScope.tsx).

import { useId, type ReactNode } from 'react';
import { APPS, type App } from '@liveworkspace/index-client';
import { ResponsivePopover } from '@liveworkspace/ui';
import { siteOf } from '../words';
import { useExplorer } from './context';
import { LOGO_BOX } from '../ui/classes';

const ALL_APPS = 'All Apps';

export function HeaderScopePanel({
  open,
  onClose,
  anchor,
  chosen,
  onAll,
  onToggle,
}: {
  open: boolean;
  onClose: () => void;
  anchor: HTMLElement | null;
  chosen: readonly App[];
  onAll: () => void;
  onToggle: (app: App) => void;
}) {
  const { renderAppLogo } = useExplorer();
  const titleId = useId();
  return (
    <ResponsivePopover open={open} onClose={onClose} anchor={anchor} titleId={titleId} width={280}>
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
            onChange={onAll}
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
              onChange={() => onToggle(a)}
              logo={renderAppLogo?.(a)}
              name={siteOf(a).name}
            />
          </li>
        ))}
      </ul>
    </ResponsivePopover>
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
      <span className={`flex size-5 shrink-0 items-center justify-center ${LOGO_BOX}`} aria-hidden>
        {logo}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold">{name}</span>
        {line ? <span className="text-xs text-slate-500 dark:text-slate-400">{line}</span> : null}
      </span>
    </label>
  );
}
