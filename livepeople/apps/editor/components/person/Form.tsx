'use client';

// A small form's head and foot, in the person's colours.
import { HeroDialogHeader, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { createContext, useId, type ReactNode } from 'react';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import type { HelpArticleKey } from '@/lib/help-articles';
import { IconBox, Press, type Tint } from './bits';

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

/** What is wrong, under what it is about. */
export const Wrong = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="text-sm font-medium text-bad-ink">
    {children}
  </p>
);

/** One thing to decide, with its own mark. */
export const Part = ({
  icon,
  tint,
  title,
  aside,
  children,
}: {
  icon: ReactNode;
  tint: Tint;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) => (
  <section className="flex flex-col gap-3 rounded-2xl border border-edge p-4">
    <div className="flex items-center gap-2.5">
      <IconBox tint={tint}>{icon}</IconBox>
      <h3 className="min-w-0 flex-1 text-sm font-semibold text-ink">{title}</h3>
      {aside}
    </div>
    {children}
  </section>
);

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

/** Every dialog's head: the platform's illustrated band, with Help and the close in one pill. */
export const FormHead = ({
  titleId,
  title,
  subtitle,
  art,
  help,
  onClose,
}: {
  titleId: string;
  title: string;
  subtitle?: string;
  art: HeroArt;
  help: HelpArticleKey;
  onClose: () => void;
}) => (
  <HeroDialogHeader
    art={art}
    titleId={titleId}
    title={title}
    subtitle={subtitle}
    help={<HelpArticleLink article={help} />}
    onClose={onClose}
  />
);

/** Every dialog's foot. */
export const DialogFoot = ({
  aside,
  children,
}: {
  aside?: ReactNode;
  /** Its buttons. */
  children: ReactNode;
}) => (
  <footer className="flex flex-wrap items-center gap-2 border-t border-edge px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] max-sm:px-4">
    <div className="mr-auto">{aside}</div>
    {children}
  </footer>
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
  <DialogFoot aside={aside}>
    <Press look="plain" onClick={onClose}>
      {save ? 'Cancel' : 'Close'}
    </Press>
    {save ? (
      <Press look="own" type="submit" className="!min-h-11 !text-sm" disabled={disabled}>
        {save}
      </Press>
    ) : null}
  </DialogFoot>
);

/** Whether this is in a form whose words are only kept once it is saved. */
export const InForm = createContext(false);

/** A short form in a dialog: its head, its fields and its foot, saved with Enter or the button. */
export function FormDialog({
  title,
  subtitle,
  art,
  help,
  size = 'md',
  tall = false,
  aside,
  save,
  disabled = false,
  onSave,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  art: HeroArt;
  help: HelpArticleKey;
  size?: 'md' | 'lg' | '3xl';
  /** Nearly the whole screen on a phone, for a longer one. */
  tall?: boolean;
  aside?: ReactNode;
  save: string | null;
  disabled?: boolean;
  onSave: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size={size}
      {...(tall ? { phoneSheet: 'tall' as const } : {})}
    >
      <FormHead
        titleId={titleId}
        title={title}
        {...(subtitle ? { subtitle } : {})}
        art={art}
        help={help}
        onClose={onClose}
      />
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (save && !disabled) onSave();
        }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6 max-sm:p-4">
          <InForm value>{children}</InForm>
        </div>
        <FormFoot aside={aside} onClose={onClose} save={save} disabled={disabled} />
      </form>
    </Dialog>
  );
}
