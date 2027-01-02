'use client';

// A small form's head and foot, in the person's colours.
import { HeroDialogHeader, type HeroArt } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { createContext, useId, type ReactNode } from 'react';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import type { HelpArticleKey } from '@/lib/help-articles';
import { IconBox, Press, type Tint } from './bits';
import { FieldError, told, WRONG_LINE, WrongWords, type Problems, type Told } from './field-errors';

export const Field = ({
  label,
  wrong,
  note,
  children,
}: {
  label: string;
  /** What is wrong with it, in words. It stands where the note does. */
  wrong?: string | undefined;
  note?: ReactNode;
  /** The control itself, which takes `told` where it can be wrong. */
  children: (id: string, told: Told) => ReactNode;
}) => {
  const id = useId();
  return (
    <div data-field="" className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {children(id, told(id, wrong))}
      {wrong ? <FieldError id={id}>{wrong}</FieldError> : note}
    </div>
  );
};

/** What went wrong that belongs to no field. */
export const Wrong = ({ children }: { children: ReactNode }) => (
  <p role="alert" className={WRONG_LINE}>
    <WrongWords>{children}</WrongWords>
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
    <div
      role="group"
      aria-label={label}
      // Four that don't fit in a row are two and two, never three and one.
      className={`flex flex-wrap gap-2 ${options.length === 4 ? 'max-[389px]:grid max-[389px]:grid-cols-2' : ''} ${className}`}
    >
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
  aside,
  save,
  disabled = false,
  problems,
  onSave,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  art: HeroArt;
  help: HelpArticleKey;
  size?: 'md' | 'lg' | '3xl';
  aside?: ReactNode;
  save: string | null;
  /** Busy, or waiting on an answer. What is missing is `problems`, and never greys it out. */
  disabled?: boolean;
  /** What keeps it from being saved, each said on its field. */
  problems?: Pick<Problems<never, HTMLFormElement>, 'root' | 'stop'>;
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
      // Nearly the whole screen on a phone.
      phoneSheet="tall"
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
        ref={problems?.root}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          if (save && !disabled && !problems?.stop()) onSave();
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
