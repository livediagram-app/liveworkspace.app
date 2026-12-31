'use client';

// A small form's head and foot, in the person's colours.
import { DialogCloseButton, DialogHeader } from '@liveworkspace/ui';
import { useId, type ReactNode } from 'react';
import { Press } from './bits';

export const Field = ({
  label,
  children,
}: {
  label: string;
  children: (id: string) => ReactNode;
}) => {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children(id)}
    </div>
  );
};

/** One of a few, as buttons in a row. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap gap-2 ${className}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 flex-1 cursor-pointer rounded-xl px-3 text-sm font-semibold whitespace-nowrap text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink ${value === option.value ? 'bg-own-tint shadow-[inset_0_0_0_2px_var(--own-ink)]' : 'bg-card shadow-[inset_0_0_0_1px_var(--edge)] hover:bg-inner'}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export const FormHead = ({
  titleId,
  title,
  subtitle,
  onClose,
}: {
  titleId: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}) => (
  <DialogHeader subtitle={subtitle} title={<span id={titleId}>{title}</span>}>
    <DialogCloseButton onClick={onClose} />
  </DialogHeader>
);

export const FormFoot = ({
  aside,
  onClose,
  save,
  disabled = false,
}: {
  aside?: ReactNode;
  onClose: () => void;
  /** The button's words, or null where there is nothing to save. */
  save: string | null;
  disabled?: boolean;
}) => (
  <footer className="flex items-center gap-2 border-t border-edge px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] max-sm:px-4">
    <div className="mr-auto">{aside}</div>
    <Press look="plain" onClick={onClose}>
      {save ? 'Cancel' : 'Close'}
    </Press>
    {save ? (
      <Press look="own" type="submit" className="!min-h-11 !text-sm" disabled={disabled}>
        {save}
      </Press>
    ) : null}
  </footer>
);
