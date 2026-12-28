'use client';

// The merge view (docs/specs/026-plan/items.md "The merge view"): the two cards side by side, a row per property that
// differs, each side a choice (and Keep Both for a list), the matching fields folded away, what moves over without a
// choice (comment threads, links), and what a card of another type cannot carry. Merge Cards sends the one write.
import { useId, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  cardRefOrKey,
  customFieldOf,
  itemTitle,
  linkTypesOf,
  mergePatches,
  mergePickOf,
  mergePlanOf,
  typeIn,
  type Item,
  type ItemTypeDef,
  type MergeLink,
  type MergePick,
  type MergeRow,
} from '@liveplanner/items';
import { Button, Chip, Tooltip, lucideGlyph } from '@liveplanner/ui';
import {
  lucideArrowLeftRight,
  lucideCheck,
  lucideLink,
  lucideMessagesSquare,
  lucideTriangleAlert,
} from '@liveworkspace/icons/lucide';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { CardTypeTile } from '../CardTypeTile';
import type { PlanContextValue } from '../PlanContext';
import { useCardThreadsContext } from '../threads/CardThreadsContext';
import type { ActivityContext } from '../threads/activity-words';
import { mergeViewHeroArt } from './MergeHeroArt';
import { MergeValue } from './MergeValue';
import {
  differencesText,
  linksLines,
  mergeSubtitle,
  mergeTitle,
  notCarriedLine,
  refParts,
  threadsLine,
} from './merge-words';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';

const SwapIcon = lucideGlyph(lucideArrowLeftRight, 14);
const CheckIcon = lucideGlyph(lucideCheck, 12);
const ThreadsIcon = lucideGlyph(lucideMessagesSquare, 14);
const LinkIcon = lucideGlyph(lucideLink, 14);
const WarnIcon = lucideGlyph(lucideTriangleAlert, 14);

// The label column beside the two sides, from sm up; on a phone the label sits on its own line above them.
// A sentence with its card numbers kept whole: "US-15" never breaks at its hyphen.
export function NoBreakRefs({ text }: { text: string }) {
  return (
    <>
      {refParts(text).map((part, i) =>
        i % 2 ? (
          <span key={i} className="whitespace-nowrap">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

const GRID = 'grid grid-cols-2 gap-2 sm:grid-cols-[9.5rem_minmax(0,1fr)_minmax(0,1fr)]';

function CardHead({
  item,
  type,
  refText,
  tag,
  kept,
}: {
  item: Item;
  type: ItemTypeDef;
  refText: string;
  tag: string;
  kept: boolean;
}) {
  const title = itemTitle(item) || 'Untitled';
  return (
    <div
      data-merge-head={kept ? 'keep' : 'from'}
      className={`flex min-w-0 flex-col gap-1 rounded-xl border px-2.5 py-2 ${
        kept
          ? 'border-brand-300 bg-brand-50/60 dark:border-brand-500/50 dark:bg-brand-500/10'
          : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
      }`}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="shrink-0 max-sm:hidden">
          <CardTypeTile color={type.color} glyph={type.glyph} size={18} />
        </span>
        <span className="shrink-0 whitespace-nowrap text-[12px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
          {refText}
        </span>
        <Chip
          className={`ml-auto whitespace-nowrap px-2 py-0.5 text-[11px] font-semibold ${
            kept
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/25 dark:text-brand-200'
              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {tag}
        </Chip>
      </div>
      <Tooltip label={title}>
        <span className="block min-w-0 truncate text-[13px] font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </span>
      </Tooltip>
    </div>
  );
}

// One side of a row: a radio drawn as the value in a bordered cell, the picked side ringed and checked.
function SideOption({
  row,
  side,
  picked,
  disabled,
  why,
  refText,
  ctx,
  onPick,
}: {
  row: MergeRow;
  side: 'from' | 'keep';
  picked: boolean;
  disabled: boolean;
  why: string | undefined;
  refText: string;
  ctx: ActivityContext;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={picked}
      aria-disabled={disabled || undefined}
      tabIndex={picked ? 0 : -1}
      data-merge-option={side}
      onClick={() => !disabled && onPick()}
      className={`relative flex min-h-10 min-w-0 cursor-pointer flex-col items-start gap-1 rounded-xl border px-3 py-2 pr-9 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 motion-reduce:transition-none dark:focus-visible:ring-offset-slate-900 ${
        picked
          ? 'border-brand-500 bg-brand-50/70 ring-1 ring-inset ring-brand-500 dark:border-brand-400 dark:bg-brand-500/10 dark:ring-brand-400'
          : disabled
            ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-60 dark:border-slate-800 dark:bg-slate-900'
            : 'border-slate-200 bg-white opacity-75 hover:border-slate-300 hover:opacity-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600'
      }`}
    >
      <span className="max-w-full truncate whitespace-nowrap text-[11px] font-medium tabular-nums text-slate-500 sm:hidden dark:text-slate-400">
        {refText}
      </span>
      <MergeValue row={row} value={side === 'from' ? row.from : row.keep} ctx={ctx} />
      {why ? (
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          <NoBreakRefs text={why} />
        </span>
      ) : null}
      <span
        aria-hidden
        className={`absolute right-2.5 top-2.5 flex size-[18px] items-center justify-center rounded-full border-[1.5px] ${
          picked
            ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600 dark:text-white'
            : 'border-slate-300 dark:border-slate-600'
        }`}
      >
        {picked ? <CheckIcon /> : null}
      </span>
    </button>
  );
}

function MergeRowView({
  row,
  pick,
  fromRef,
  keepRef,
  ctx,
  onPick,
}: {
  row: MergeRow;
  pick: MergePick;
  fromRef: string;
  keepRef: string;
  ctx: ActivityContext;
  onPick: (pick: MergePick) => void;
}) {
  const labelId = useId();
  const offId = useId();
  // The choices in the order the arrow keys walk them, skipping any turned off.
  const order: MergePick[] = [
    ...(row.fromOff ? [] : (['from'] as const)),
    'keep',
    ...(row.list && !row.bothOff ? (['both'] as const) : []),
  ];
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!step) return;
    e.preventDefault();
    const at = Math.max(0, order.indexOf(pick));
    const next = order[(at + step + order.length) % order.length]!;
    onPick(next);
    const el = e.currentTarget.querySelector<HTMLElement>(
      next === 'both' ? '[data-merge-both]' : `[data-merge-option="${next}"]`,
    );
    el?.focus();
  };
  const both = pick === 'both';
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelId}
      onKeyDown={onKeyDown}
      data-merge-row={row.field}
      className={`${GRID} border-b border-slate-100 py-2 last:border-b-0 dark:border-slate-800`}
    >
      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:flex-nowrap sm:flex-col sm:items-start sm:gap-1.5 sm:py-2">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-1.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400"
          />
          <span
            id={labelId}
            className="text-[13px] font-semibold text-slate-800 dark:text-slate-100"
          >
            {row.label}
            <span className="sr-only">, differs</span>
          </span>
        </span>
        {row.list ? (
          <button
            type="button"
            role="radio"
            aria-checked={both}
            aria-disabled={row.bothOff ? true : undefined}
            tabIndex={both ? 0 : -1}
            data-merge-both=""
            aria-describedby={row.bothOff ? offId : undefined}
            onClick={() => !row.bothOff && onPick('both')}
            className={`ml-auto inline-flex h-7 shrink-0 items-center whitespace-nowrap gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none pointer-coarse:h-11 sm:ml-0 ${
              both
                ? 'border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-200'
                : row.bothOff
                  ? 'cursor-not-allowed border-slate-200 text-slate-500 opacity-70 dark:border-slate-700 dark:text-slate-400'
                  : 'cursor-pointer border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-800 dark:border-slate-700 dark:text-slate-300 dark:hover:text-slate-100'
            }`}
          >
            {both ? <CheckIcon /> : <span aria-hidden>+</span>}
            <span className="text-optical-line">Keep Both</span>
          </button>
        ) : null}
        {row.list && row.bothOff ? (
          <span
            id={offId}
            className="basis-full text-[11px] text-slate-500 dark:text-slate-400 sm:basis-auto"
          >
            <NoBreakRefs text={row.bothOff} />
          </span>
        ) : null}
      </div>
      <SideOption
        row={row}
        side="from"
        picked={pick === 'from' || both}
        disabled={!!row.fromOff}
        why={row.fromOff}
        refText={fromRef}
        ctx={ctx}
        onPick={() => onPick('from')}
      />
      <SideOption
        row={row}
        side="keep"
        picked={pick === 'keep' || both}
        disabled={false}
        why={undefined}
        refText={keepRef}
        ctx={ctx}
        onPick={() => onPick('keep')}
      />
    </div>
  );
}

function Note({
  icon,
  tone = 'quiet',
  children,
}: {
  icon: ReactNode;
  tone?: 'quiet' | 'warn';
  children: ReactNode;
}) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-[13px] ${
        tone === 'warn'
          ? 'bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-100'
          : 'bg-slate-50 text-slate-700 dark:bg-slate-800/60 dark:text-slate-200'
      }`}
    >
      <span
        aria-hidden
        className={`mt-0.5 shrink-0 ${tone === 'warn' ? 'text-amber-600 dark:text-amber-300' : 'text-slate-500 dark:text-slate-400'}`}
      >
        {icon}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function MergeCardsDialog({
  plan,
  keep,
  from,
  onSwap,
  onClose,
}: {
  plan: PlanContextValue;
  keep: Item;
  from: Item;
  onSwap: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const threads = useCardThreadsContext()?.threads;
  const { types, items } = plan;
  const merge = useMemo(
    () => mergePlanOf(keep, from, types, items.values()),
    [keep, from, types, items],
  );
  // Only the rows the person has picked a side of: the rest start where the cards as they are now put them, so a value
  // a teammate adds while this is open is not left behind.
  const [picks, setPicks] = useState<Record<string, MergePick>>({});
  const [showMatches, setShowMatches] = useState(false);
  const [busy, setBusy] = useState(false);
  const keepType = typeIn(types, keep.type);
  const fromType = typeIn(types, from.type);
  const keepRef = cardRefOrKey(keep, types);
  const fromRef = cardRefOrKey(from, types);
  const ctx: ActivityContext = {
    statusNames: plan.statusNames,
    statusPhases: plan.statusPhases,
    types,
    type: keepType,
    items,
  };
  const keepThreads = threads?.threadsOf(keep.id) ?? [];
  const onKeep = new Set(keepThreads.map((t) => t.id));
  const fromOnly = (threads?.threadsOf(from.id) ?? []).filter((t) => !onKeep.has(t.id)).length;
  const refOf = (id: string) => {
    const card = items.get(id);
    return card ? cardRefOrKey(card, types) : '#?';
  };
  // "Projects", "Projects or Goals": the types a Card field takes, named as plurals.
  const linkTypeWords = (link: MergeLink) => {
    const def = customFieldOf(typeIn(types, link.card.type), link.field);
    return (def ? linkTypesOf(def) : []).map((id) => `${typeIn(types, id).label}s`).join(' or ');
  };
  const links = linksLines(merge.links, refOf, fromRef, keepRef, linkTypeWords);
  const lost = notCarriedLine(merge.notCarried, fromType.label, keepType.label, fromRef);

  const doMerge = async () => {
    if (busy || !plan.mergeItems) return;
    setBusy(true);
    const patches = mergePatches(keep, from, merge, picks, types, items.values());
    const ok = await plan.mergeItems({ keep: keep.id, from: from.id }, patches);
    setBusy(false);
    if (!ok) return;
    plan.announce(`Merged ${fromRef} into ${keepRef}`);
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size="3xl"
      phoneSheet="tall"
      // A steady height: picking a side or opening the matches never moves the window; the body scrolls.
      className="sm:h-[min(46rem,88vh)]"
    >
      <HeroDialogHeader
        art={mergeViewHeroArt}
        titleId={titleId}
        title={mergeTitle(fromRef, keepRef)}
        subtitle={mergeSubtitle(keepRef)}
        help={<HelpArticleLink article="planMergeCards" variant="header" />}
        onClose={onClose}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:px-6">
        <div className="sticky top-0 z-10 -mx-1 bg-white px-1 pb-2 pt-3 dark:bg-slate-900">
          <div className={GRID}>
            <span aria-hidden className="max-sm:hidden" />
            <CardHead
              item={from}
              type={fromType}
              refText={fromRef}
              tag="To the Trash"
              kept={false}
            />
            <CardHead item={keep} type={keepType} refText={keepRef} tag="Kept" kept />
          </div>
          <div className={`${GRID} mt-1.5`}>
            <span aria-hidden className="max-sm:hidden" />
            <div className="col-span-2 flex justify-center">
              <button
                type="button"
                onClick={onSwap}
                aria-label={`Swap Sides: keep ${fromRef} instead`}
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 text-[12px] font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 motion-reduce:transition-none pointer-coarse:h-11 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
              >
                <SwapIcon aria-hidden />
                <span className="text-optical-line">Swap Sides</span>
              </button>
            </div>
          </div>
        </div>
        {merge.rows.length ? (
          <div data-merge-rows="">
            {merge.rows.map((row) => (
              <MergeRowView
                key={row.field}
                row={row}
                pick={mergePickOf(row, picks)}
                fromRef={fromRef}
                keepRef={keepRef}
                ctx={ctx}
                onPick={(p) => setPicks((prev) => ({ ...prev, [row.field]: p }))}
              />
            ))}
          </div>
        ) : (
          <div className="py-8 text-center">
            <p className="text-[14px] font-semibold text-slate-800 dark:text-slate-100">
              These cards match field for field
            </p>
            <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
              Merging only moves <span className="whitespace-nowrap">{fromRef}’s</span> comments and
              links over.
            </p>
          </div>
        )}
        {merge.matching.length ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
            <button
              type="button"
              aria-expanded={showMatches}
              onClick={() => setShowMatches((v) => !v)}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <span
                aria-hidden
                className={`text-slate-400 transition-transform motion-reduce:transition-none ${showMatches ? 'rotate-90' : ''}`}
              >
                ▸
              </span>
              <span className="shrink-0 font-semibold text-slate-800 dark:text-slate-100">
                {merge.matching.length === 1
                  ? '1 field matches'
                  : `${merge.matching.length} fields match`}
              </span>
              <span className="min-w-0 truncate text-slate-500 dark:text-slate-400">
                {merge.matching.map((m) => m.label).join(', ')}
              </span>
            </button>
            {showMatches ? (
              <dl className="grid grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)] gap-x-3 gap-y-2 border-t border-dashed border-slate-200 px-3 py-2.5 dark:border-slate-700">
                {merge.matching.map((m) => (
                  <div key={m.field} className="contents">
                    <dt className="text-[12px] font-medium text-slate-500 dark:text-slate-400">
                      {m.label}
                    </dt>
                    <dd className="min-w-0">
                      <MergeValue
                        row={{
                          field: m.field,
                          label: m.label,
                          kind: m.kind,
                          keep: m.value,
                          from: m.value,
                          list: false,
                          initial: 'keep',
                        }}
                        value={m.value}
                        ctx={ctx}
                      />
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        ) : null}
        <h3 className="mb-2 mt-5 text-[13px] font-semibold text-slate-700 dark:text-slate-200">
          Moves Over
        </h3>
        <div className="flex flex-col gap-2">
          <Note icon={<ThreadsIcon />}>
            <NoBreakRefs text={threadsLine(fromOnly, keepThreads.length, fromRef, keepRef)} />
          </Note>
          <Note icon={<LinkIcon />}>
            {links.map((line) => (
              <p key={line}>
                <NoBreakRefs text={line} />
              </p>
            ))}
          </Note>
          {lost ? (
            <Note icon={<WarnIcon />} tone="warn">
              <span className="font-semibold">Not carried over. </span>
              <NoBreakRefs text={lost} />
            </Note>
          ) : null}
        </div>
      </div>
      {/* Cancel at the left, the count beside it, Merge Cards at the right; on a phone the count takes its own line
          above the two buttons, so nothing crowds or clips. */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-100 px-4 py-3 sm:flex-nowrap sm:px-6 sm:py-4 dark:border-slate-800">
        <span className="min-w-0 basis-full truncate whitespace-nowrap text-[12px] text-slate-500 sm:order-2 sm:flex-1 sm:basis-auto dark:text-slate-400">
          {differencesText(merge.rows.length)} · Undo puts it all back
        </span>
        <Button variant="secondary" onClick={onClose} className="whitespace-nowrap sm:order-1">
          Cancel
        </Button>
        <Button
          onClick={() => void doMerge()}
          disabled={busy}
          aria-busy={busy || undefined}
          className="ml-auto whitespace-nowrap sm:order-3"
        >
          {busy ? 'Merging…' : 'Merge Cards'}
        </Button>
      </div>
    </Dialog>
  );
}
