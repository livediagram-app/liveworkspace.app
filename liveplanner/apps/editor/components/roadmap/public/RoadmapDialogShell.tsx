'use client';

// The public roadmap's dialogs' shell (docs/specs/026-plan/public-roadmap.md "The idea view", "Suggest an Idea on
// the page", "Your Ideas"): the shared Dialog (centred, a bottom sheet on a phone), its contents in the roadmap's look,
// and a header band washed in the roadmap's accent, so a visitor never leaves the team's brand for a generic panel.
import type { ReactNode } from 'react';
import type { FormLook } from '@liveplanner/project';
import { Dialog, HeaderCloseWell, type DialogProps } from '@liveworkspace/ui';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import { LookScope } from './roadmap-ui';

export function RoadmapDialogShell({
  look,
  open,
  onClose,
  titleId,
  size = 'lg',
  children,
}: {
  look: FormLook;
  open: boolean;
  onClose: () => void;
  titleId: string;
  size?: DialogProps['size'];
  children: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      size={size}
      className="max-h-[min(90dvh,48rem)] overflow-hidden"
    >
      <LookScope look={look} className="flex min-h-0 flex-1 flex-col">
        {children}
      </LookScope>
    </Dialog>
  );
}

/** A band in the accent's wash: the dialog's mark, title and one line, and its Help and close. */
export function RoadmapDialogHeader({
  titleId,
  icon,
  title,
  line,
  onClose,
}: {
  titleId: string;
  icon: ReactNode;
  title: string;
  line?: string;
  onClose: () => void;
}) {
  return (
    <div className="relative flex shrink-0 items-start gap-3 border-b border-slate-200/80 bg-[color-mix(in_srgb,var(--form-accent)_9%,white)] px-5 py-4 dark:border-slate-700/70 dark:bg-[color-mix(in_srgb,var(--form-accent)_16%,#0f172a)]">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--form-accent)] text-[var(--form-on-accent)] shadow-sm"
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <h2
          id={titleId}
          className="text-[18px] font-semibold leading-tight text-slate-900 dark:text-slate-50"
        >
          {title}
        </h2>
        {line ? (
          <p className="mt-0.5 text-[13px] text-slate-600 dark:text-slate-300">{line}</p>
        ) : null}
      </div>
      <HeaderCloseWell
        help={<HelpArticleLink article="planPublicRoadmap" variant="header" />}
        onClose={onClose}
      />
    </div>
  );
}
