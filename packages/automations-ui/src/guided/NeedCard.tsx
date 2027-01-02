'use client';

// What a template needs that isn't there, and the way to it (liveworkspace/docs/specs/018-automations/automations.md "A
// gallery that suggests"): what is missing, that it takes a minute, and one thing to press. For a channel, the two
// other ways too: the other app, or an email. Someone the index doesn't let add a connection is told who can.

import { lucideGlyph, Button, ButtonContent, buttonClassName } from '@liveworkspace/ui';
import { lucidePlug } from '@liveworkspace/icons/lucide';
import type { NeedView } from './types';

const PlugIcon = lucideGlyph(lucidePlug, 18);

const SMALL = 'text-[12px] text-pretty text-slate-600 dark:text-slate-300';

export function NeedCard({
  view,
  onAction,
  others,
}: {
  view: NeedView;
  /** The action's press; none for one that is a link of its own. */
  onAction?: (() => void) | undefined;
  /** Other ways to the same end, under the action: a line, and a quiet button for each. */
  others?: { line: string; ways: readonly { label: string; onSelect: () => void }[] } | undefined;
}) {
  const { title, line, action } = view;
  return (
    <section
      aria-label={title}
      data-template-need=""
      className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
        >
          <PlugIcon />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-50">{title}</p>
          <p className={SMALL}>{line}</p>
        </div>
      </div>
      {action.href ? (
        <a
          href={action.href}
          target="_blank"
          rel="noopener"
          className={buttonClassName({ size: 'sm', className: 'self-start max-sm:min-h-11' })}
        >
          <ButtonContent>{action.label}</ButtonContent>
        </a>
      ) : onAction ? (
        <Button size="sm" className="self-start max-sm:min-h-11" onClick={onAction}>
          {action.label}
        </Button>
      ) : null}
      {others ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className={`${SMALL} min-w-0 basis-full`}>{others.line}</p>
          {others.ways.map((w) => (
            <Button
              key={w.label}
              size="xs"
              variant="secondary"
              className="max-sm:min-h-11"
              onClick={w.onSelect}
            >
              {w.label}
            </Button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
