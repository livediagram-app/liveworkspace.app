'use client';

// A row of a shortcut's menu (docs/specs/013-workspace/automations.md "Shortcuts"): an icon, what it does, and a line
// that says how it differs from the others.

import type { ReactNode } from 'react';
import { useMenuItemProps } from '@liveworkspace/workbench/components/primitives/menu-item-props';

export function MenuRow({
  icon,
  label,
  line,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  line: string;
  onClick: () => void;
}) {
  const { itemProps } = useMenuItemProps({ disabled: false });
  return (
    <button
      type="button"
      {...itemProps}
      onClick={onClick}
      className="flex min-h-12 w-full cursor-pointer items-start gap-3 px-3 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      <span aria-hidden className="mt-0.5 text-slate-500 dark:text-slate-400">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-slate-900 dark:text-slate-100">
          {label}
        </span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">{line}</span>
      </span>
    </button>
  );
}
