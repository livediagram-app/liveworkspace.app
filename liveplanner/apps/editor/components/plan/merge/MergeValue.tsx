'use client';

// One side's value in the merge view (docs/specs/026-plan/items.md "The merge view"), drawn as the card panel shows it:
// text, a status with its stage dot, a priority in its colour, people as discs and names, labels as chips, a
// checklist's rows, pictures by name, linked cards by number and title, any other value as the panel reads it.
import type { ReactNode } from 'react';
import {
  PRIORITY_LABELS,
  cardRefOrKey,
  customFieldText,
  isItemPerson,
  isPriority,
  itemTitle,
  type ItemFieldValue,
  type MergeRow,
} from '@liveplanner/items';
import { PRIORITY_COLOURS } from '@liveplanner/project';
import { lucideGlyph } from '@liveplanner/ui';
import { lucideImage, lucideSquare, lucideSquareCheck } from '@liveworkspace/icons/lucide';
import { PersonDisc } from '../PersonDisc';
import { ValueChip } from '../threads/timeline-parts';
import { valueText, type ActivityContext } from '../threads/activity-words';

const ImageIcon = lucideGlyph(lucideImage, 13);
const BoxIcon = lucideGlyph(lucideSquare, 13);
const TickIcon = lucideGlyph(lucideSquareCheck, 13);

// The most list entries drawn before "+N more": a cell stays a few lines tall.
const LIST_SHOWN = 6;

// A plain value as text: a string, number or yes/no as it is, anything else none.
const plainText = (v: ItemFieldValue): string =>
  typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : '';

const asList = (v: ItemFieldValue | undefined): ItemFieldValue[] =>
  v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];

function More({ n }: { n: number }) {
  return n > 0 ? (
    <span className="text-[12px] text-slate-500 dark:text-slate-400">+{n} more</span>
  ) : null;
}

function Chips({ texts }: { texts: string[] }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      {texts.slice(0, LIST_SHOWN * 2).map((x, i) => (
        <ValueChip key={`${x}:${i}`} text={x} />
      ))}
      <More n={texts.length - LIST_SHOWN * 2} />
    </span>
  );
}

function Rows({ children, extra }: { children: ReactNode; extra: number }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      {children}
      <More n={extra} />
    </span>
  );
}

export function MergeValue({
  row,
  value,
  ctx,
}: {
  row: MergeRow;
  value: ItemFieldValue | undefined;
  ctx: ActivityContext;
}) {
  if (value === undefined || value === null)
    return <span className="text-[13px] italic text-slate-500 dark:text-slate-400">Empty</span>;
  const def = ctx.type?.custom?.find((f) => f.id === row.field);
  switch (row.kind) {
    case 'text':
      return (
        <span className="line-clamp-2 text-[13px] text-slate-800 [overflow-wrap:anywhere] dark:text-slate-100">
          {plainText(value)}
        </span>
      );
    case 'longtext':
      return (
        <span className="line-clamp-5 whitespace-pre-line text-[13px] text-slate-700 [overflow-wrap:anywhere] dark:text-slate-200">
          {plainText(value)}
        </span>
      );
    case 'status': {
      const status = plainText(value);
      return (
        <ValueChip
          text={ctx.statusNames.get(status) ?? status}
          tone={{ phase: ctx.statusPhases.get(status) ?? 'todo' }}
        />
      );
    }
    case 'priority':
      return !def && isPriority(value) ? (
        <ValueChip text={PRIORITY_LABELS[value]} tone={{ colour: PRIORITY_COLOURS[value] }} />
      ) : (
        <ValueChip
          text={
            (def ? customFieldText(def, value, ctx.items) : null) ??
            valueText(ctx, 'priority', plainText(value))
          }
        />
      );
    case 'person':
    case 'people': {
      const people = asList(value).filter(isItemPerson);
      return (
        <Rows extra={people.length - LIST_SHOWN}>
          {people.slice(0, LIST_SHOWN).map((p) => (
            <span
              key={p.id}
              className="flex min-w-0 items-center gap-1.5 text-[13px] text-slate-800 dark:text-slate-100"
            >
              <PersonDisc person={p} />
              <span className="truncate">{p.name}</span>
            </span>
          ))}
        </Rows>
      );
    }
    case 'labels':
      return <Chips texts={asList(value).filter((x): x is string => typeof x === 'string')} />;
    case 'checklist': {
      const rows = asList(value).flatMap((r) =>
        r && typeof r === 'object' && !Array.isArray(r) && typeof r['text'] === 'string'
          ? [{ text: r['text'], done: r['done'] === true }]
          : [],
      );
      return (
        <Rows extra={rows.length - LIST_SHOWN}>
          {rows.slice(0, LIST_SHOWN).map((r, i) => (
            <span
              key={`${r.text}:${i}`}
              className="flex min-w-0 items-start gap-1.5 text-[13px] text-slate-700 dark:text-slate-200"
            >
              <span aria-hidden className="mt-0.5 shrink-0 text-slate-400">
                {r.done ? <TickIcon /> : <BoxIcon />}
              </span>
              <span
                className={`[overflow-wrap:anywhere] ${r.done ? 'line-through opacity-70' : ''}`}
              >
                {r.text}
              </span>
              <span className="sr-only">{r.done ? ', done' : ''}</span>
            </span>
          ))}
        </Rows>
      );
    }
    case 'attachments': {
      const files = asList(value).flatMap((a) =>
        a && typeof a === 'object' && !Array.isArray(a) && typeof a['name'] === 'string'
          ? [
              {
                id: typeof a['id'] === 'string' ? a['id'] : a['name'],
                name: a['name'],
                cover: a['cover'] === true,
              },
            ]
          : [],
      );
      return (
        <Rows extra={files.length - LIST_SHOWN}>
          {files.slice(0, LIST_SHOWN).map((f) => (
            <span
              key={f.id}
              className="flex min-w-0 items-center gap-1.5 text-[13px] text-slate-700 dark:text-slate-200"
            >
              <span aria-hidden className="shrink-0 text-slate-400">
                <ImageIcon />
              </span>
              <span className="truncate">{f.name}</span>
              {f.cover ? (
                <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Cover
                </span>
              ) : null}
            </span>
          ))}
        </Rows>
      );
    }
    case 'images': {
      const n = asList(value).length;
      return (
        <span className="flex items-center gap-1.5 text-[13px] text-slate-700 dark:text-slate-200">
          <span aria-hidden className="text-slate-400">
            <ImageIcon />
          </span>
          {n === 1 ? '1 picture' : `${n} pictures`}
        </span>
      );
    }
    case 'cards': {
      const ids = asList(value).filter((x): x is string => typeof x === 'string');
      return (
        <Rows extra={ids.length - LIST_SHOWN}>
          {ids.slice(0, LIST_SHOWN).map((id) => {
            const card = ctx.items.get(id);
            return (
              <span key={id} className="flex min-w-0 items-baseline gap-1.5 text-[13px]">
                <span className="shrink-0 whitespace-nowrap text-[12px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                  {card ? cardRefOrKey(card, ctx.types) : ''}
                </span>
                <span className="truncate text-slate-800 dark:text-slate-100">
                  {card ? itemTitle(card) || 'Untitled' : 'Missing card'}
                </span>
              </span>
            );
          })}
        </Rows>
      );
    }
    default:
      return (
        <span className="text-[13px] text-slate-800 [overflow-wrap:anywhere] dark:text-slate-100">
          {def
            ? (customFieldText(def, value, ctx.items) ?? '')
            : typeof value === 'object'
              ? ''
              : valueText(ctx, row.field, value)}
        </span>
      );
  }
}
