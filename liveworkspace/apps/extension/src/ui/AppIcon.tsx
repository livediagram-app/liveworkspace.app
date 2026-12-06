// An app's own mark, its Living Prism (@liveworkspace/brand), as every app's header draws it.
import { BrandMark, WorkspaceMark } from '@liveworkspace/brand';
import type { AppName } from '@liveworkspace/sites';

const SIZE: Record<number, string> = {
  14: 'size-3.5',
  16: 'size-4',
  18: 'size-[18px]',
  20: 'size-5',
  22: 'size-[22px]',
  24: 'size-6',
  28: 'size-7',
  32: 'size-8',
  36: 'size-9',
  48: 'size-12',
};

export function AppIcon({
  app,
  size = 20,
  className = '',
}: {
  app: AppName;
  size?: number;
  className?: string;
}) {
  return <BrandMark app={app} className={`${SIZE[size] ?? 'size-5'} shrink-0 ${className}`} />;
}

export function WorkspaceIcon({
  size = 24,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return <WorkspaceMark className={`${SIZE[size] ?? 'size-6'} shrink-0 ${className}`} />;
}

/** "liveworkspace" (or an app's name) set as the wordmarks are: "live" in the accent, the rest in ink. */
export function Wordmark({
  name = 'liveworkspace',
  className = '',
}: {
  name?: string;
  className?: string;
}) {
  return (
    <span className={`font-semibold tracking-tight ${className}`}>
      <span className="text-slate-500 dark:text-slate-400">live</span>
      <span className="text-slate-900 dark:text-slate-100">{name.slice('live'.length)}</span>
    </span>
  );
}
