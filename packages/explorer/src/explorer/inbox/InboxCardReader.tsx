'use client';

// The reading pane for a Plan card's row (liveworkspace/docs/specs/004-index/inbox-reading.md "A Plan card's row: the
// whole card, in place"): a 56 px strip across the top (why you're here and where, 1 of N with Previous and Next,
// Snooze, Done and Open in liveplanner), and under it the card itself, the host's own view of it (`InboxHost.itemView`),
// filling the pane. The Inbox draws no copy of the card and no copy of its thread.
//
// States: loading (a quiet skeleton over the card until its view says it is drawn, the strip live meanwhile), View Only
// (a chip in the strip), a thread resolved in the card (the strip says Resolved), and gone (deleted, no access, or
// couldn't be reached: a calm card in place with what the row holds, Done and Open, and Try Again when it failed).
//
// On a phone and in the editor's panel (`onBack`) the strip is a row of its own (Back, 1 of N, Snooze, Done, Open)
// with the reason and place under it, every target 44 px on a phone.

import {
  forwardRef,
  useCallback,
  useId,
  useImperativeHandle,
  useInsertionEffect,
  useRef,
  useState,
} from 'react';
import { cardNumber } from '@liveworkspace/index-client';
import { actionDueWords } from '@liveworkspace/index-client/action-due';
import { Tooltip } from '@liveworkspace/ui';
import type {
  InboxFocus,
  InboxItemGone,
  InboxItemKey,
  InboxItemRole,
  InboxItemVerb,
  InboxItemView,
  InboxItemViewEvents,
  InboxTarget,
} from '../../types';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ClockIcon,
  EyeIcon,
  OpenIcon,
} from '../../ui/icons';
import { relativeSince, useNow } from '../../time';
import { siteOf, kindOfApp } from '../../words';
import { CardStatusChip } from '../badges';
import { useExplorer } from '../context';
import { AiChip, CardGlyph, entryFacts, reasonIcon, reasonTone } from './InboxRows';
import { bylineSentence } from './InboxReaderBody';
import { entryPlace } from './inbox-entry-place';
import { openInPlace } from './open-in-place';
import { rowCardId } from './inbox-item-focus';
import type { ReaderHandle } from './InboxReader';
import { firstName, movedNames, type InboxEntry } from './sections';
import { ItemMark } from '../../files/FileSign';

// R from the list, fired on a framed card (the workbench's card frame hears it and tells its page).
const INBOX_CARD_REPLY_EVENT = 'inbox-card:reply';

// The strip's buttons: 32 px on a desktop, 44 px on a phone (inbox-reading.md "On a phone").
const STRIP_BUTTON =
  'inline-flex min-h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors duration-micro motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 disabled:cursor-not-allowed disabled:opacity-50 max-md:min-h-11';
const QUIET = `${STRIP_BUTTON} border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800`;
const ICON_ONLY = 'w-8 max-md:w-11';
// Done: the strip's one filled button.
const FILLED = `${STRIP_BUTTON} border border-slate-700 bg-slate-700 px-3 text-white hover:bg-slate-800 dark:border-slate-600 dark:bg-slate-600 dark:hover:bg-slate-500`;
const STRIP_KBD =
  'ml-0.5 inline-flex min-w-4 justify-center rounded border border-current/60 px-1 text-[10px] leading-[14px] opacity-80 [@media(pointer:coarse)]:hidden';

type Props = {
  entry: InboxEntry;
  target: InboxTarget;
  focus: InboxFocus;
  itemView: InboxItemView;
  /** The row's place in the list as it is filtered now. */
  index: number;
  total: number;
  /** Previous (K) and Next (J). */
  onMove: (delta: -1 | 1) => void;
  onDone: (entry: InboxEntry) => void;
  onSnooze: (entry: InboxEntry) => void;
  /** An Inbox key pressed inside the card while none of its fields had the keyboard. */
  onKey: (key: InboxItemKey) => void;
  /** A reply or a resolve in the card: the row reads as read. */
  onActed?: (entry: InboxEntry) => void;
  /** On a phone or in the panel: the card stands in for the list, with Back. */
  onBack?: () => void;
};

type Said<T> = { cardId: string; value: T } | null;

export const InboxCardReader = forwardRef<ReaderHandle, Props>(function InboxCardReader(
  {
    entry,
    target,
    focus,
    itemView,
    index,
    total,
    onMove,
    onDone,
    onSnooze,
    onKey,
    onActed,
    onBack,
  },
  ref,
) {
  const { Link, itemHref, inboxHost, viewerId } = useExplorer();
  const f = entryFacts(entry, viewerId);
  const now = useNow();
  const cardId = rowCardId(entry) ?? target.elementId;
  const site = siteOf(entry.row.app);
  const href = itemHref(
    { id: entry.row.itemId, app: entry.row.app, kind: kindOfApp(entry.row.app), sharedVia: null },
    entryPlace(entry),
  );
  const titleId = useId();
  const titleRef = useRef<HTMLParagraphElement>(null);
  const openRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // What the card's view said, each for the card it said it of: a row of another card starts again.
  const [ready, setReady] = useState<Said<InboxItemRole>>(null);
  const [gone, setGone] = useState<Said<InboxItemGone>>(null);
  const [resolved, setResolved] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const role = ready?.cardId === cardId ? ready.value : null;
  const goneWhy = gone?.cardId === cardId ? gone.value : null;

  // The view's events read the row on show now: they are called from its own listeners, after any render.
  const latest = useRef({ entry, cardId, onKey, onActed });
  useInsertionEffect(() => {
    latest.current = { entry, cardId, onKey, onActed };
  });
  // One set of events for the reader's life, so the card's view never sees them change.
  const [on] = useState<InboxItemViewEvents>(() => ({
    onReady: (value) => {
      setReady({ cardId: latest.current.cardId, value });
      setGone(null);
    },
    onGone: (value) => setGone({ cardId: latest.current.cardId, value }),
    onActed: (verb: InboxItemVerb) => {
      const { entry: shown, cardId: card } = latest.current;
      if (verb === 'resolve') setResolved(card);
      if (verb === 'reply' || verb === 'resolve') latest.current.onActed?.(shown);
    },
    onKey: (key) => latest.current.onKey(key),
  }));
  const view = itemView(target, focus, on);

  const open = useCallback(() => openRef.current?.closest('a')?.click(), []);
  useImperativeHandle(
    ref,
    () => ({
      // R: the card's own reply box (in place, the page's composer; in a frame, the frame, whose page aims it).
      reply: () => {
        const box = cardRef.current?.querySelector<HTMLElement>('[data-card-composer] textarea');
        if (box) {
          box.focus();
          return true;
        }
        const frame = cardRef.current?.querySelector('iframe');
        if (!frame) return false;
        // The frame's page puts the caret in its reply box once told (the host's frame posts it on).
        frame.dispatchEvent(new Event(INBOX_CARD_REPLY_EVENT));
        frame.focus();
        return true;
      },
      // E is Done, kept by the pane.
      primary: () => false,
      open,
      focusTitle: () => titleRef.current?.focus(),
    }),
    [open],
  );

  // A card coming due says when; a moved card who moved it where; any other row as its byline does.
  const due =
    focus.kind === 'due' && now && entry.kind === 'Card'
      ? actionDueWords(entry.row.card?.due, now)
      : null;
  // A move says where to by name ("Ben moved this to Doing"); a notice from before names, only that it moved.
  const movedTo = entry.kind === 'CardNotice' ? movedNames(entry.row).to : null;
  const mover = f.person?.name ? (firstName(f.who) ?? f.who) : f.who;
  const sentence =
    focus.kind === 'status'
      ? movedTo
        ? `${mover} moved this to ${movedTo}`
        : `${mover} moved this card`
      : due
        ? due.text
        : bylineSentence(entry, f);
  const when = now ? relativeSince(entry.at, now) : '';
  // The board the card sits on (inbox-reading.md "The strip"), Board when no board's tab shows it.
  const rowCard = 'card' in entry.row ? entry.row.card : null;
  const board = rowCard?.board?.title || 'Board';
  const narrow = Boolean(onBack);
  const isResolved = resolved === cardId;

  const why = (
    <span className="flex min-w-0 items-center gap-2 text-[13px] text-slate-700 dark:text-slate-200">
      {f.reason ? (
        <span aria-hidden className={`inline-flex ${reasonTone(f.reason.kind)}`}>
          {reasonIcon(f.reason.kind, 14)}
        </span>
      ) : null}
      <span
        data-inbox-strip-why=""
        className="min-w-0 truncate font-semibold text-slate-900 dark:text-slate-50"
      >
        {sentence}
      </span>
      {f.ai ? <AiChip forYou={f.ai.forYou} /> : null}
      {isResolved ? (
        <span
          data-inbox-strip-resolved=""
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 text-[11px] font-medium leading-[18px] text-emerald-800 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-500/30"
        >
          <CheckIcon size={11} />
          <span className="text-optical-line">Resolved</span>
        </span>
      ) : null}
      {when ? (
        <span className="shrink-0 whitespace-nowrap text-slate-500 dark:text-slate-400">
          · {when}
        </span>
      ) : null}
    </span>
  );
  const where = (
    <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
      <ItemMark item={{ app: entry.row.app, title: entry.row.itemTitle }} size={13} />
      <span className="min-w-0 truncate font-medium text-slate-700 dark:text-slate-200">
        {f.item}
      </span>
      <span aria-hidden>›</span>
      <span className="min-w-0 truncate">{board}</span>
      {role === 'view' ? (
        <span
          data-inbox-view-only=""
          className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 text-[11px] font-medium leading-[18px] text-slate-700 ring-1 ring-inset ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700"
        >
          <EyeIcon size={11} />
          <span className="text-optical-line">View Only</span>
        </span>
      ) : null}
    </span>
  );
  const position = (
    <span
      data-inbox-position=""
      className="shrink-0 whitespace-nowrap text-xs tabular-nums text-slate-500 dark:text-slate-400"
    >
      {index + 1} of {total}
    </span>
  );
  const done = (
    <Tooltip label="Done (E)">
      <button
        type="button"
        className={FILLED}
        aria-keyshortcuts="e"
        data-inbox-strip-done=""
        onClick={() => onDone(entry)}
      >
        <CheckIcon size={15} />
        Done
        <kbd className={STRIP_KBD} aria-hidden>
          E
        </kbd>
      </button>
    </Tooltip>
  );
  const snooze = narrow ? (
    <Tooltip label="Snooze until 9:00 tomorrow (H)">
      <button
        type="button"
        className={`${QUIET} ${ICON_ONLY}`}
        aria-label="Snooze"
        aria-keyshortcuts="h"
        data-inbox-strip-snooze=""
        onClick={() => onSnooze(entry)}
      >
        <ClockIcon size={15} />
      </button>
    </Tooltip>
  ) : (
    <Tooltip label="Snooze until 9:00 tomorrow (H)">
      <button
        type="button"
        className={`${QUIET} px-3`}
        aria-keyshortcuts="h"
        data-inbox-strip-snooze=""
        onClick={() => onSnooze(entry)}
      >
        <ClockIcon size={15} />
        Snooze
        <kbd className={STRIP_KBD} aria-hidden>
          H
        </kbd>
      </button>
    </Tooltip>
  );
  const openLink = (
    <Tooltip label={`Open in ${site.name} (↵)`}>
      <Link
        href={href}
        aria-label={`Open in ${site.name}`}
        onClick={(e) => {
          inboxHost?.onTelemetry?.('Selected', entry.kind === 'CardNotice' ? 'Card' : entry.kind);
          openInPlace(e, href);
        }}
        className={`${QUIET} ${ICON_ONLY}`}
      >
        <span ref={openRef} data-inbox-open="" className="inline-flex">
          <OpenIcon size={15} />
        </span>
      </Link>
    </Tooltip>
  );

  const strip = narrow ? (
    <div
      data-inbox-strip="narrow"
      className="flex shrink-0 flex-col gap-1 border-b border-slate-200 bg-white px-3 pb-2 pt-1 dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex min-h-11 items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className={`${STRIP_BUTTON} -ml-1 px-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800`}
        >
          <ChevronLeftIcon size={16} />
          Inbox
        </button>
        <span className="flex-1" />
        {position}
        {snooze}
        {done}
        {openLink}
      </div>
      <p
        ref={titleRef}
        id={titleId}
        tabIndex={-1}
        className="flex min-w-0 flex-col gap-0.5 outline-none"
      >
        {why}
        {where}
      </p>
    </div>
  ) : (
    <div
      data-inbox-strip="wide"
      className="flex h-14 shrink-0 items-center gap-2.5 border-b border-slate-200 bg-white pl-5 pr-4 dark:border-slate-700 dark:bg-slate-900"
    >
      <p
        ref={titleRef}
        id={titleId}
        tabIndex={-1}
        className="flex min-w-0 flex-1 flex-col gap-0.5 outline-none"
      >
        {why}
        {where}
      </p>
      {position}
      <Tooltip label="Previous (K)">
        <button
          type="button"
          aria-label="Previous"
          aria-keyshortcuts="k"
          className={`${QUIET} ${ICON_ONLY}`}
          disabled={index <= 0}
          onClick={() => onMove(-1)}
        >
          <span className="inline-flex rotate-180">
            <ChevronDownIcon size={15} />
          </span>
        </button>
      </Tooltip>
      <Tooltip label="Next (J)">
        <button
          type="button"
          aria-label="Next"
          aria-keyshortcuts="j"
          className={`${QUIET} ${ICON_ONLY}`}
          disabled={index >= total - 1}
          onClick={() => onMove(1)}
        >
          <ChevronDownIcon size={15} />
        </button>
      </Tooltip>
      <span aria-hidden className="h-6 w-px shrink-0 bg-slate-200 dark:bg-slate-700" />
      {snooze}
      {done}
      {openLink}
    </div>
  );

  return (
    <section
      aria-labelledby={titleId}
      data-inbox-reader="card"
      data-inbox-card-state={goneWhy ? 'gone' : role ? 'ready' : 'loading'}
      className="flex h-full min-h-0 min-w-0 flex-col"
    >
      {strip}
      <div ref={cardRef} className="relative flex min-h-0 flex-1 flex-col">
        {goneWhy ? (
          <GoneCard
            entry={entry}
            why={goneWhy}
            onDone={() => onDone(entry)}
            onRetry={() => {
              setGone(null);
              setAttempt((n) => n + 1);
            }}
            open={open}
            openName={site.name}
          />
        ) : null}
        <div
          key={attempt}
          className={`flex min-h-0 flex-1 flex-col ${goneWhy ? 'hidden' : ''}`}
          data-inbox-card-view=""
        >
          {view}
        </div>
        {/* Kept mounted, so the card fades in through it rather than snapping in place of it. */}
        {goneWhy ? null : <CardSkeleton shown={!role} />}
      </div>
    </section>
  );
});

/** A quiet skeleton of the card, over its view until the view says it is drawn, so nothing moves when it is. It
 *  fades out as the card is drawn (and back in when the next card loads), never snapping away. */
function CardSkeleton({ shown }: { shown: boolean }) {
  const bar = 'animate-pulse rounded bg-slate-200 motion-reduce:animate-none dark:bg-slate-700';
  return (
    <div
      role={shown ? 'status' : undefined}
      aria-label={shown ? 'Loading the card' : undefined}
      aria-hidden={shown ? undefined : true}
      data-inbox-card-skeleton={shown ? 'shown' : 'hidden'}
      className={`absolute inset-0 flex flex-col gap-4 overflow-hidden bg-white px-6 py-5 transition-opacity duration-short ease-out motion-reduce:transition-none dark:bg-slate-900 ${shown ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      <span className="flex items-center gap-2">
        <span className={`${bar} h-6 w-24`} />
        <span className={`${bar} h-4 w-16`} />
        <span className={`${bar} ml-auto h-6 w-28 rounded-full`} />
      </span>
      <span className={`${bar} h-6 w-3/4`} />
      <span className={`${bar} h-3 w-1/2`} />
      <span className="flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`${bar} h-7 flex-1`} />
        ))}
      </span>
      <span className={`${bar} h-24 w-full`} />
      <span className={`${bar} h-16 w-full`} />
    </div>
  );
}

const GONE_WORDS: Record<
  InboxItemGone,
  { title: string; body: (card: string, plan: string) => string }
> = {
  deleted: {
    title: 'This card was deleted',
    body: (card, plan) =>
      `${card} is in ${plan}’s Trash, or the plan is. What the Inbox kept of it is below.`,
  },
  'no-access': {
    title: 'You no longer have access to this plan',
    body: (card, plan) =>
      `${card} moved to a plan you can’t open, or your access to ${plan} was taken away. What the Inbox kept of it is below.`,
  },
  failed: {
    title: 'Couldn’t load this card',
    body: () => 'Check your connection and try again. What the Inbox kept of it is below.',
  },
};

/** The card can't be drawn: says why, keeps what the row holds, and offers Done and Open (Try Again on a failure). */
function GoneCard({
  entry,
  why,
  onDone,
  onRetry,
  open,
  openName,
}: {
  entry: InboxEntry;
  why: InboxItemGone;
  onDone: () => void;
  onRetry: () => void;
  open: () => void;
  openName: string;
}) {
  const { viewerId } = useExplorer();
  const f = entryFacts(entry, viewerId);
  const card = 'card' in entry.row ? entry.row.card : null;
  const number = card ? cardNumber(card) : null;
  const words = GONE_WORDS[why];
  const latest =
    entry.kind === 'CardThread' ? entry.row.latestText.replace(/\s+/g, ' ').trim() : '';
  return (
    <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto px-6 py-10">
      <div
        data-inbox-card-gone={why}
        className="flex w-full max-w-xl flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-700 dark:bg-slate-800/60"
      >
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            {words.title}
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {words.body(number ?? 'This card', f.item)}
          </p>
        </div>
        <div className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            {f.cardType ? (
              <span className="inline-flex items-center gap-1 [&_svg]:size-3">
                <span aria-hidden className="inline-flex">
                  <CardGlyph type={f.cardType.type} />
                </span>
                {f.cardType.label}
              </span>
            ) : null}
            {number ? <span className="tabular-nums">· {number}</span> : null}
            <CardStatusChip column={f.column} />
          </span>
          <span className="text-sm font-medium text-slate-900 dark:text-slate-50">
            {card?.title || f.title}
          </span>
          {latest ? (
            <span className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">
              “{latest}”
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {why === 'failed' ? (
            <button type="button" className={`${QUIET} px-3`} onClick={onRetry}>
              Try Again
            </button>
          ) : null}
          <button type="button" className={FILLED} onClick={onDone} aria-keyshortcuts="e">
            <CheckIcon size={15} />
            Done
            <kbd className={STRIP_KBD} aria-hidden>
              E
            </kbd>
          </button>
          <button type="button" className={`${QUIET} px-3`} onClick={open}>
            <OpenIcon size={14} />
            Open in {openName}
          </button>
        </div>
      </div>
    </div>
  );
}
