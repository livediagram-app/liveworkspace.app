'use client';

// The pieces of the GitHub panel (docs/specs/027-repositories/github-diagrams.md "In the editor"): the file's and the pull
// request's cards, where the change stands, and what changed.
import type { ReactNode } from 'react';
import {
  lucideCheck,
  lucideExternalLink,
  lucideFileText,
  lucideMinus,
  lucidePlus,
} from '@liveworkspace/icons/lucide';
import { IconSlot, lucideGlyph } from '@liveworkspace/ui';
import { buttonClassName, ButtonContent } from '@liveworkspace/ui';
import { relativeSince } from '@liveworkspace/ui/relative-time';
import { useNow } from '@liveworkspace/workbench/hooks/ui/useNow';
import type { GithubKeepView, GithubTabChange } from '@livediagram/api-schema';
import { PencilIcon, PullIcon } from './github-glyphs';
import { changeLines, type ChangeLine } from './github-words';

export const ExternalIcon = /* @__PURE__ */ lucideGlyph(lucideExternalLink, 15);
const FileIcon = /* @__PURE__ */ lucideGlyph(lucideFileText, 18);
const CheckIcon = /* @__PURE__ */ lucideGlyph(lucideCheck, 12);
const PlusIcon = /* @__PURE__ */ lucideGlyph(lucidePlus, 13);
const MinusIcon = /* @__PURE__ */ lucideGlyph(lucideMinus, 13);

export const PANEL_TEXT = 'text-[13px] leading-5 text-slate-600 dark:text-slate-300';
const CARD =
  'group flex gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-800/60';
const OUT = { target: '_blank', rel: 'noreferrer noopener' } as const;
const OUT_ICON = 'flex shrink-0 text-brand-700 dark:text-brand-300';

/** A link drawn as one of the panel's full-width buttons. */
export function OutButton({
  href,
  variant = 'primary',
  children,
}: {
  href: string;
  variant?: 'primary' | 'secondary';
  children: ReactNode;
}) {
  return (
    <a {...OUT} href={href} className={buttonClassName({ variant, className: PANEL_BUTTON })}>
      <ExternalIcon />
      <ButtonContent>{children}</ButtonContent>
    </a>
  );
}

export const PANEL_BUTTON = 'min-h-[38px] w-full pointer-coarse:min-h-11';

/** The diagram's file: its name, its folder and branch, opening it on GitHub. */
export function FileCard({ view }: { view: GithubKeepView }) {
  const { file, branch } = view;
  if (!file)
    return (
      <p className={PANEL_TEXT}>
        Its repository is private, so only this diagram&apos;s editors see which one it is.
      </p>
    );
  const cut = file.path.lastIndexOf('/');
  return (
    <a {...OUT} href={file.url} className={`${CARD} items-center`}>
      <span aria-hidden className="flex shrink-0 text-slate-500 dark:text-slate-400">
        <FileIcon />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-xs font-medium leading-[18px] text-slate-900 dark:text-slate-50">
          {file.path.slice(cut + 1)}
        </span>
        <span className="block truncate text-xs leading-[17px] text-slate-600 dark:text-slate-400">
          {cut > 0 ? `${file.path.slice(0, cut)} on ` : 'On '}
          {branch}
        </span>
      </span>
      <span className={OUT_ICON}>
        <ExternalIcon />
        <span className="sr-only">Open the file on GitHub</span>
      </span>
    </a>
  );
}

/** The pull request waiting: its title, number, who opened it and when. */
export function PullCard({ pull }: { pull: NonNullable<GithubKeepView['pull']> }) {
  const now = useNow(false);
  return (
    <a {...OUT} href={pull.url} className={`${CARD} items-start`}>
      <span aria-hidden className="flex shrink-0 pt-px text-amber-700 dark:text-amber-300">
        <PullIcon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-semibold leading-[19px] text-slate-900 [overflow-wrap:anywhere] dark:text-slate-50">
          {pull.title}
        </span>
        <span className="block text-xs leading-[18px] text-slate-600 dark:text-slate-400">
          #{pull.number} opened by {pull.byYou ? 'you' : pull.by},{' '}
          {relativeSince(pull.openedAt, now)}
        </span>
      </span>
      <span className={`${OUT_ICON} pt-px`}>
        <ExternalIcon />
        <span className="sr-only">Open the pull request on GitHub</span>
      </span>
    </a>
  );
}

const STEPS = ['Locked', 'Editing', 'In Review', 'Merged'] as const;
export type StepTone = 'brand' | 'sky' | 'amber' | 'rose';
const STEP_ON: Record<StepTone, string> = {
  brand: 'bg-brand-700 dark:bg-brand-400',
  sky: 'bg-sky-700 dark:bg-sky-300',
  amber: 'bg-amber-700 dark:bg-amber-300',
  rose: 'bg-rose-700 dark:bg-rose-300',
};

/** Where the change stands, in words and shapes, never colour alone. */
export function Steps({ at, tone = 'brand' }: { at: 0 | 1 | 2; tone?: StepTone }) {
  return (
    <ol aria-label="Where this change is" className="grid grid-cols-4">
      {STEPS.map((step, i) => (
        <li
          key={step}
          aria-current={i === at ? 'step' : undefined}
          className={`relative flex flex-col items-center gap-1.5 text-xs leading-4 ${
            i === at
              ? 'font-semibold text-slate-900 dark:text-slate-50'
              : 'font-medium text-slate-600 dark:text-slate-400'
          }`}
        >
          {i > 0 ? (
            <span
              aria-hidden
              className={`absolute right-[calc(50%+13px)] top-[9px] h-0.5 w-[calc(100%-26px)] rounded-full ${
                i <= at ? 'bg-brand-700 dark:bg-brand-400' : 'bg-slate-200 dark:bg-slate-700'
              }`}
            />
          ) : null}
          <span
            aria-hidden
            className={`flex size-5 items-center justify-center rounded-full ${
              i === at
                ? STEP_ON[tone]
                : i < at
                  ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200'
                  : 'border-2 border-slate-300 dark:border-slate-600'
            }`}
          >
            {i < at ? (
              <CheckIcon />
            ) : i === at ? (
              <span className="size-1.5 rounded-full bg-white dark:bg-slate-900" />
            ) : null}
          </span>
          {step}
        </li>
      ))}
    </ol>
  );
}

const LINE_MARK: Record<ChangeLine['mark'], { tint: string; Icon: typeof PlusIcon }> = {
  added: {
    tint: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
    Icon: PlusIcon,
  },
  removed: {
    tint: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
    Icon: MinusIcon,
  },
  changed: {
    tint: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
    Icon: PencilIcon,
  },
};

/** What changed since main's version, a line each. */
export function ChangeList({ changes }: { changes: readonly GithubTabChange[] }) {
  const { lines, more } = changeLines(changes);
  if (lines.length === 0) return null;
  return (
    <ul
      aria-label="What changed"
      className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700 dark:bg-slate-800/60"
    >
      {lines.map((line, i) => {
        const { tint, Icon } = LINE_MARK[line.mark];
        return (
          // The list is worked out whole each time, and a name may repeat.
          <li
            key={i}
            className="flex items-center gap-2.5 text-[13px] leading-[19px] text-slate-700 dark:text-slate-200"
          >
            <IconSlot size={22} aria-hidden className={`rounded-md ring-1 ring-inset ${tint}`}>
              <Icon size={13} />
            </IconSlot>
            <span className="min-w-0 flex-1 truncate">
              <span className="font-semibold text-slate-900 dark:text-slate-50">{line.name}</span>{' '}
              {line.verb}
            </span>
            {line.tab ? (
              <span className="max-w-[45%] shrink-0 truncate text-xs text-slate-600 dark:text-slate-400">
                {line.tab}
              </span>
            ) : null}
          </li>
        );
      })}
      {more > 0 ? (
        <li className="text-xs text-slate-600 dark:text-slate-400">
          And {more} more {more === 1 ? 'change' : 'changes'}
        </li>
      ) : null}
    </ul>
  );
}
