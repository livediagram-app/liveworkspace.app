'use client';

// A board cell that takes an image dropped on its empty space for Add from Photo (use-cell-photo-drop.ts): the cell's
// own div, ringed in the brand colour and reading Drop to Add from Photo while an image is over it.
import type { HTMLAttributes } from 'react';
import { CameraIcon } from './photo-icons';
import { useCellPhotoDrop } from './use-cell-photo-drop';

export function CellPhotoDrop({
  enabled,
  onPhoto,
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement> & {
  enabled: boolean;
  onPhoto: (photo: { file: File; more: boolean }) => void;
} & Record<`data-${string}`, string | undefined>) {
  const drop = useCellPhotoDrop(enabled, onPhoto);
  return (
    <div
      {...rest}
      {...drop.handlers}
      data-cell-photo-over={drop.over ? '' : undefined}
      className={`${className}${drop.over ? ' relative ring-2 ring-brand-500 ring-offset-1' : ''}`}
    >
      {children}
      {drop.over ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center rounded-[inherit] bg-brand-50/85 text-[13px] font-semibold text-brand-800 dark:bg-brand-950/80 dark:text-brand-100"
        >
          <span className="flex items-center gap-2">
            <CameraIcon size={16} />
            Drop to Add from Photo
          </span>
        </div>
      ) : null}
    </div>
  );
}
