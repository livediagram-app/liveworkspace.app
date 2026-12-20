'use client';
// The site editor's small shared parts (docs/specs/004-interface-design/site-editor.md "Chrome"): a toolbar button
// and the panel shell, built from the toolbar surface and the phone drawer every editor uses, so the site's panels
// look and behave as the other editors' do (a floating card on a desktop, a bottom sheet on a phone).
import type { ReactNode } from 'react';
import { CloseIcon, HoverCard } from '@livesite/ui';
import { PhoneDrawer } from '@liveworkspace/workbench/components/primitives/PhoneDrawer';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  TOOLBAR_CONTROL_PRESSED,
  TOOLBAR_CONTROL_REST,
} from '@liveworkspace/workbench/components/chrome/toolbar-surface';

export function ToolButton({
  label,
  description,
  icon,
  pressed = false,
  showLabel = false,
  onClick,
  disabled = false,
  testId,
}: {
  label: string;
  description: string;
  icon: ReactNode;
  pressed?: boolean;
  showLabel?: boolean;
  onClick: () => void;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <HoverCard title={label} description={description}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        disabled={disabled}
        data-testid={testId}
        onClick={onClick}
        className={`touch-target-packed relative flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors duration-micro disabled:cursor-not-allowed disabled:opacity-40 ${
          showLabel ? 'px-2.5' : 'w-9'
        } ${pressed ? TOOLBAR_CONTROL_PRESSED : TOOLBAR_CONTROL_REST}`}
      >
        {icon}
        {showLabel ? <span className="text-optical-line whitespace-nowrap">{label}</span> : null}
      </button>
    </HoverCard>
  );
}

/** A panel: a floating card at the canvas's left or right on a desktop, a bottom sheet on a phone. */
export function SitePanel({
  name,
  title,
  side,
  width = 320,
  onClose,
  actions,
  children,
  footer,
}: {
  name: string;
  title: string;
  side: 'left' | 'right';
  width?: number;
  onClose: () => void;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const phone = useIsMobileViewport();
  const header = (
    <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
      <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      {actions}
      <button
        type="button"
        aria-label={`Close ${title}`}
        onClick={onClose}
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        <CloseIcon size={16} />
      </button>
    </div>
  );
  if (phone) {
    return (
      <PhoneDrawer name={name} onClose={onClose}>
        <div className="flex max-h-[min(78dvh,640px)] min-h-0 flex-col">
          {header}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          {footer}
        </div>
      </PhoneDrawer>
    );
  }
  return (
    <section
      aria-label={name}
      data-floating-panel=""
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      style={{ width: `min(${width}px, calc(100vw - 24px))` }}
      className={`pointer-events-auto absolute bottom-28 top-16 z-[var(--z-panel)] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-slate-950/50 ${
        side === 'left' ? 'left-3' : 'right-3'
      }`}
    >
      {header}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      {footer}
    </section>
  );
}

/** A labelled group inside a panel. */
export function PanelSection({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="border-b border-slate-100 px-4 py-3.5 last:border-b-0 dark:border-slate-800">
      <div className="mb-2.5 flex items-center gap-2">
        <h3 className="flex-1 text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</h3>
        {aside}
      </div>
      {children}
    </div>
  );
}
