'use client';

// Card Story (docs/specs/026-plan/plan-board.md "The card layouts"): the card's path through the board as a bar of
// time in each status across the top, what it waits on first, its history told as one timeline with its comments
// and pull requests' news, and a Story / Work switch to the type's tabs where everything is edited. Details, progress
// and files sit in a column on the left; on a phone the bar folds to thin segments and Details is a tab of Work.
import { useId, useMemo, useState } from 'react';
import {
  itemStatusSince,
  itemTitle,
  pullRequestText,
  statusLabel,
  threadsInField,
  typeIn,
  type ItemHistoryChange,
  type ItemHistoryEntry,
  type StatusPhase,
} from '@liveplanner/items';
import { useCardHistory } from '@/hooks/plan/useCardHistory';
import { cardRefIn } from '../card-ref';
import { ItemTypeBand } from '../ItemPanelLayout';
import { usePlan } from '../PlanContext';
import { useCardPullRequests } from '../pull-request-store';
import { statusDotColour } from '../status-options';
import { PHASE_COLOURS } from '@liveplanner/plan-art';
import { useCardThreadsContext } from '../threads/CardThreadsContext';
import { changeLine, lineText, type ActivityContext } from '../threads/activity-words';
import { dayOfValue, stintColours, timeByStatus, waitsOnOf } from './card-layout-data';
import { feedOf } from './card-feed';
import { CardFeed } from './CardFeed';
import { ProgressCards } from './ProgressParts';
import { InboxMoved, movedMark } from './StatusTrack';
import { TimeBar, WaitsOn } from './TimeParts';
import { useInboxFocus } from '../inbox-focus';
import type { CardParts } from './card-parts';

const NO_PHASES: ReadonlyMap<string, StatusPhase> = new Map();
const NO_MAP = new Map();
const NO_BOARDS: readonly { colours?: ReadonlyMap<string, string> }[] = [];

export default function CardStory({ parts }: { parts: CardParts }) {
  const { item, type, mobile, maximised } = parts;
  const plan = usePlan();
  const ctx = useCardThreadsContext();
  const id = useId();
  const [view, setView] = useState<'story' | 'work'>('story');
  const history = useCardHistory({
    scope: ctx?.threads.scope ?? null,
    itemId: item.id,
    rev: item.rev,
    enabled: !parts.practice && !!ctx?.threads.scope,
  });
  const phases = plan?.statusPhases ?? NO_MAP;
  const boards = plan?.statusBoards ?? NO_BOARDS;
  const spans = timeByStatus(history.entries, item, itemStatusSince(item), parts.now);
  const allThreads = ctx ? ctx.threads.threadsOf(item.id) : [];
  const threads = parts.commentsField ? threadsInField(allThreads, type, parts.commentsField) : [];
  const reasons = waitsOnOf({
    item,
    type,
    items: plan?.items ?? NO_MAP,
    phases,
    threads: allThreads,
    refOf: cardRefIn(plan?.types ?? [type]),
    titleOf: (c) => itemTitle(c) || 'Untitled',
    now: parts.now,
  });
  const prs = useCardPullRequests(item, type).filter((p) => !p.field && p.status);
  const words = useMemo<ActivityContext>(
    () => ({
      statusNames: plan?.statusNames ?? parts.statusNames,
      statusPhases: phases,
      types: plan?.types ?? [type],
      type: plan ? typeIn(plan.types, item.type) : type,
      items: plan?.items ?? NO_MAP,
    }),
    [plan, parts.statusNames, phases, type, item.type],
  );
  const entries = feedOf({
    threads,
    history: history.entries,
    prs: prs.map((p) => ({ name: pullRequestText(p.ref), status: p.status! })),
    story: true,
    words: (change: ItemHistoryChange, entry: ItemHistoryEntry) =>
      change.kind === 'created' ? 'made the card' : lineText(changeLine(words, change, entry)),
  });
  const due = dayOfValue(item.fields['due']);
  // Each stint in its column's colour, or its stage's shaded apart (card-layout-data.ts `stintColours`).
  const phasesOf: ReadonlyMap<string, StatusPhase> = plan?.statusPhases ?? NO_PHASES;
  const stints = stintColours(
    spans.map((sp) => sp.status),
    (st) => boards.find((b) => b.colours?.get(st))?.colours?.get(st),
    (st) => phasesOf.get(st) ?? 'todo',
    (ph) => PHASE_COLOURS[ph],
  );
  const question = (threadId: string) => {
    const t = allThreads.find((x) => x.id === threadId);
    if (t) parts.setReplyTo({ threadId, title: t.title || 'Thread' });
    setView('story');
  };
  // The Inbox's status move, marked on the time bar where Card Story shows the card's states.
  const inboxFocus = useInboxFocus();
  const moved = movedMark(
    inboxFocus,
    spans.map((sp) => ({ status: sp.status, name: statusLabel(sp.status, words.statusNames) })),
    parts.now,
    (st) => words.statusNames.get(st),
  );
  const bar = parts.practice ? null : (
    <div className={`flex items-end gap-3 px-4 sm:px-6 ${mobile ? 'pb-2' : 'pb-4 pt-1'}`}>
      <div className="min-w-0 flex-1">
        <TimeBar
          spans={spans}
          names={words.statusNames}
          colourOf={(s) => stints.get(s) ?? statusDotColour(s, boards, phases)}
          compact={mobile}
          mark={moved}
        />
      </div>
      {due !== null ? (
        <span className="shrink-0 rounded-full border border-dashed border-slate-300 px-2.5 py-1 text-[12px] font-medium text-slate-600 dark:border-slate-600 dark:text-slate-300">
          <span className="text-optical-line">
            Due {new Date(due).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
          </span>
        </span>
      ) : null}
    </div>
  );
  const journey =
    bar && moved ? (
      <InboxMoved text={moved.text} className={`px-4 sm:px-6 ${mobile ? 'pb-2' : 'pb-4'}`}>
        {bar}
      </InboxMoved>
    ) : (
      bar
    );
  const switcher = (
    <div
      role="tablist"
      aria-label="Show"
      className="mb-4 inline-flex gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
    >
      {(['story', 'work'] as const).map((v) => (
        <button
          key={v}
          type="button"
          role="tab"
          id={`${id}-${v}`}
          aria-selected={view === v}
          aria-controls={`${id}-panel`}
          onClick={() => setView(v)}
          className={`h-7 cursor-pointer rounded-md px-3 text-[12px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:h-9 ${view === v ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-50' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50'}`}
        >
          {v === 'story' ? 'Story' : 'Work'}
        </button>
      ))}
    </div>
  );
  const story = (
    <CardFeed
      entries={entries}
      names={words.statusNames}
      now={parts.now}
      variant="story"
      onReply={parts.setReplyTo}
      // Idle only waits for a read when one will come: a sample or practice card, with no plan to read from, shows
      // its feed (or its empty line) at once rather than a skeleton that never ends.
      loading={
        history.status === 'loading' ||
        (history.status === 'idle' && !parts.practice && !!ctx?.threads.scope)
      }
      empty={parts.practice ? 'A practice card keeps no story.' : 'Its story starts here.'}
    />
  );
  const main = (
    <>
      {parts.banner}
      {parts.title(maximised ? 'xl' : 'lg')}
      {switcher}
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${view}`}>
        {view === 'story' ? (
          story
        ) : (
          <>
            {parts.tabBar}
            {parts.tabPanel}
          </>
        )}
      </div>
    </>
  );
  return (
    <>
      <ItemTypeBand colour={parts.colour} />
      {parts.trailRow}
      {parts.header}
      {journey}
      <div data-card-layout="card-story" className="flex min-h-0 flex-1">
        {mobile ? null : (
          <aside
            aria-label={parts.detailsLabel}
            style={parts.detailsInset ? { marginBottom: parts.detailsInset } : undefined}
            className={`m-3 mr-0 flex shrink-0 flex-col gap-3 overflow-y-auto ${maximised ? 'w-[400px]' : 'w-[340px]'}`}
          >
            <WaitsOn
              reasons={reasons}
              onOpen={parts.onOpen}
              onQuestion={question}
              compact={false}
            />
            <ProgressCards progress={parts.progress} />
            <div className="flex flex-col rounded-xl bg-slate-50 px-4 py-4 ring-1 ring-slate-200/70 dark:bg-slate-800/40 dark:ring-slate-700/60">
              {parts.detailsHeading}
              {parts.detailsBody}
            </div>
          </aside>
        )}
        <div className="min-w-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-8">
          {mobile ? (
            <div className="mb-3">
              <WaitsOn reasons={reasons} onOpen={parts.onOpen} onQuestion={question} compact />
            </div>
          ) : null}
          {mobile ? <ProgressCards progress={parts.progress} aboveTabs={view === 'work'} /> : null}
          {main}
        </div>
      </div>
      {parts.composer('Add to the story: a comment, or ask AI')}
      {parts.repeatDialog}
    </>
  );
}
