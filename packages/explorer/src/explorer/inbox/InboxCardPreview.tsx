'use client';

// The reading pane's picture of a Plan card (liveworkspace/docs/specs/004-index/inbox-reading.md "The picture", blueprint
// inbox.md "The card picture"): the card itself, as liveplanner draws a Detailed card, in place of its board's
// thumbnail. The type chip, number and priority signal; the title; the description's opening; the fields its face
// shows; its labels; its status and who has it. What the Inbox row holds (number, type, title, status) draws at once;
// the rest arrives with the card's read (`preview`), with quiet placeholder lines meanwhile. The frame is the
// reader's, of one fixed height, so nothing moves when the card lands.

import type { ReactNode } from 'react';
import type { CardColumn } from '@liveworkspace/index-client';
import { initialsOf } from '@liveworkspace/model-core/names';
import type { InboxCardPreview } from '../../types';
import { CheckIcon } from '../../ui/icons';

/** What the Inbox row already holds of the card. */
export type InboxCardBasics = {
  ref: string | null;
  title: string;
  typeLabel: string;
  column: CardColumn | null;
};

type Props = {
  basics: InboxCardBasics;
  /** The card's read: undefined while it reads, null when it can't be read (the row's alone then). */
  preview: InboxCardPreview | null | undefined;
  /** The type's glyph, the host's (`InboxHost.cardGlyph`). */
  glyph?: ReactNode;
  /** The editor's panel and a phone: a tighter card. */
  compact?: boolean;
};

/** Labels drawn before "+n". */
const LABELS_SHOWN = 4;
// A type's colour before its read lands, and for a status with none: the neutral slate.
const NEUTRAL = '#64748b';

// A chip tinted by its own colour (`--chip`): a 12% tint, inked with 70% of the colour mixed toward the page's ink,
// which reads at 4.5:1 on every Plan swatch; liveplanner's label chips' look (label-colour.ts TINT_CHIP).
const TINT =
  'bg-[color-mix(in_srgb,var(--chip)_12%,transparent)] text-[color-mix(in_srgb,var(--chip)_70%,#0f172a)] dark:bg-[color-mix(in_srgb,var(--chip)_22%,transparent)] dark:text-[color-mix(in_srgb,var(--chip)_55%,#ffffff)]';

const chip = (color: string) => ({ '--chip': color }) as React.CSSProperties;

// The priority as signal bars, as liveplanner's PrioritySignal: Low one, Medium two, High and Urgent three.
function Priority({ priority }: { priority: NonNullable<InboxCardPreview['priority']> }) {
  const lit = priority.level === 'low' ? 1 : priority.level === 'medium' ? 2 : 3;
  return (
    <span
      role="img"
      aria-label={`${priority.label} priority`}
      data-inbox-card-priority={priority.level}
      className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300"
    >
      <span aria-hidden className="inline-flex h-2.5 items-end gap-[2px]">
        {[4, 7, 10].map((h, i) => (
          <span
            key={h}
            className="w-[3px] rounded-[1px]"
            style={{
              height: h,
              backgroundColor: priority.color ?? NEUTRAL,
              opacity: i < lit ? 1 : 0.22,
            }}
          />
        ))}
      </span>
      <span aria-hidden>{priority.label}</span>
    </span>
  );
}

function Placeholder({ width }: { width: string }) {
  return (
    <span
      aria-hidden
      className="block h-2.5 rounded-full bg-slate-200 motion-safe:animate-pulse dark:bg-slate-700"
      style={{ width }}
    />
  );
}

export function InboxCardFace({ basics, preview, glyph, compact = false }: Props) {
  const pending = preview === undefined;
  const p = preview ?? null;
  const ref = p ? p.ref : (basics.ref ?? '');
  const title = p?.title ?? basics.title;
  const typeLabel = p?.type.label ?? basics.typeLabel;
  const accent = p?.type.color ?? NEUTRAL;
  const column = basics.column;
  const labels = p?.labels ?? [];
  return (
    <div
      data-inbox-card={pending ? 'pending' : p ? 'read' : 'row'}
      aria-busy={pending || undefined}
      aria-label={`Card ${[ref, title].filter(Boolean).join(' ')}`}
      role="group"
      className={`flex max-h-full w-full max-w-[26rem] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_-6px_rgba(15,23,42,0.18)] dark:border-slate-600 dark:bg-slate-900 dark:shadow-none ${compact ? 'gap-1.5 px-3 py-2.5' : 'gap-2 px-3.5 py-3'}`}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={`inline-flex h-5 min-w-0 shrink items-center gap-1 rounded-md px-1.5 text-[11px] font-semibold ${TINT}`}
          style={chip(accent)}
        >
          {glyph ? (
            <span aria-hidden className="inline-flex shrink-0 [&_svg]:size-3">
              {glyph}
            </span>
          ) : null}
          <span className="text-optical-line truncate">{typeLabel}</span>
        </span>
        {ref ? (
          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
            {ref}
          </span>
        ) : null}
        {p?.priority ? <Priority priority={p.priority} /> : null}
      </div>
      <p
        className={`line-clamp-2 font-semibold leading-snug text-slate-900 dark:text-slate-50 ${compact ? 'text-sm' : 'text-[15px]'}`}
      >
        {title}
      </p>
      {pending ? (
        <span data-inbox-card-pending="" className="flex flex-col gap-1.5 py-0.5">
          <Placeholder width="92%" />
          <Placeholder width="64%" />
          <Placeholder width="40%" />
        </span>
      ) : null}
      {p?.description ? (
        <p
          className={`text-xs leading-snug text-slate-600 dark:text-slate-300 ${compact ? 'line-clamp-1' : 'line-clamp-2'}`}
        >
          {p.description}
        </p>
      ) : null}
      {p?.fields.length ? (
        <dl
          data-inbox-card-fields=""
          className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5 overflow-hidden text-xs leading-4"
          style={{ maxHeight: compact ? '1rem' : '2.125rem' }}
        >
          {p.fields.map((f) => (
            <div key={f.label} className="flex min-w-0 max-w-full items-baseline gap-1">
              <dt className="shrink-0 text-slate-500 dark:text-slate-400">{f.label}</dt>
              <dd className="m-0 min-w-0 truncate font-medium text-slate-700 dark:text-slate-200">
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {labels.length ? (
        <ul aria-label="Labels" className="m-0 flex min-w-0 list-none flex-wrap gap-1 p-0">
          {labels.slice(0, LABELS_SHOWN).map((l) => (
            <li
              key={l.name}
              className={`inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-px text-[11px] font-medium ${TINT}`}
              style={chip(l.color ?? NEUTRAL)}
            >
              <span
                aria-hidden
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: l.color ?? NEUTRAL }}
              />
              <span className="text-optical-line truncate">{l.name}</span>
            </li>
          ))}
          {labels.length > LABELS_SHOWN ? (
            <li className="px-1 py-px text-[11px] font-medium text-slate-600 dark:text-slate-300">
              +{labels.length - LABELS_SHOWN}
            </li>
          ) : null}
        </ul>
      ) : null}
      {column || p?.assignee ? (
        <div className="mt-auto flex min-w-0 items-center gap-2 pt-0.5 text-xs">
          {column ? (
            <span
              data-inbox-card-status=""
              className="inline-flex min-w-0 items-center gap-1.5 text-slate-600 dark:text-slate-300"
            >
              {column.done ? (
                <span
                  aria-hidden
                  className="inline-flex shrink-0 text-emerald-600 dark:text-emerald-400"
                >
                  <CheckIcon size={12} />
                </span>
              ) : (
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: column.color ?? NEUTRAL }}
                />
              )}
              <span className="truncate">{column.name}</span>
            </span>
          ) : null}
          {p?.assignee ? (
            <span
              data-inbox-card-assignee=""
              className="ml-auto inline-flex min-w-0 items-center gap-1.5 text-slate-600 dark:text-slate-300"
            >
              <span
                aria-hidden
                className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white"
                style={{ backgroundColor: p.assignee.color ?? NEUTRAL }}
              >
                <span className="text-optical-centre">{initialsOf(p.assignee.name)}</span>
              </span>
              <span className="truncate">
                <span className="sr-only">Assigned to </span>
                {p.assignee.name}
              </span>
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
