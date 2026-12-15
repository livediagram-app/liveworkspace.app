'use client';

// Work and Conversation (docs/specs/026-plan/plan-board.md "The card layouts"): the work in the middle (title, status
// track, progress, the type's tabs), one chat on the right mixing comments, pull request news and moves, with an AI
// question's one-tap answers and the Comment / Ask AI composer at its foot; Details on the left when the panel is
// maximised on a wide screen, else folded above the work. On a phone: Work, Details and Chat tabs.
import { useId, useState } from 'react';
import { pullRequestText, threadsInField } from '@liveplanner/items';
import { useMediaQuery } from '@liveplanner/ui';
import { useCardHistory } from '@/hooks/plan/useCardHistory';
import { ItemTypeBand } from '../ItemPanelLayout';
import { usePlan } from '../PlanContext';
import { useCardPullRequests } from '../pull-request-store';
import { useCardThreadsContext } from '../threads/CardThreadsContext';
import { feedOf } from './card-feed';
import { CardFeed } from './CardFeed';
import { ProgressCards } from './ProgressParts';
import { StatusTrack } from './StatusTrack';
import { BlockedChips } from './DetailParts';
import type { CardParts } from './card-parts';

const PHONE_TABS = ['work', 'details', 'chat'] as const;
type PhoneTab = (typeof PHONE_TABS)[number];
const PHONE_TAB_NAMES: Record<PhoneTab, string> = {
  work: 'Work',
  details: 'Details',
  chat: 'Chat',
};

export default function WorkConversation({ parts }: { parts: CardParts }) {
  const { item, type, mobile, maximised } = parts;
  const wide = useMediaQuery('(min-width: 1200px)');
  const three = maximised && wide;
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('work');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const id = useId();
  const chat = <CardChat parts={parts} />;
  const track = parts.practice ? null : (
    <StatusTrack
      item={item}
      type={type}
      statuses={parts.statuses}
      canEdit={parts.canEdit}
      onSave={parts.onSave}
      onPatch={parts.onPatch}
      now={parts.now}
      compact={mobile}
      end={<BlockedChips blockers={parts.blockers} onOpen={parts.onOpen} />}
    />
  );
  const work = (
    <>
      {parts.banner}
      {parts.title(maximised ? 'xl' : 'lg')}
      <ProgressCards progress={parts.progress} aboveTabs />
      {parts.tabBar}
      {parts.tabPanel}
    </>
  );
  if (mobile)
    return (
      <>
        <ItemTypeBand colour={parts.colour} />
        {parts.trailRow}
        {parts.header}
        {track}
        <div
          role="tablist"
          aria-label="Card"
          className="flex shrink-0 gap-1 border-b border-slate-200 px-3 dark:border-slate-700"
        >
          {PHONE_TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`${id}-${t}`}
              aria-selected={phoneTab === t}
              aria-controls={`${id}-panel`}
              onClick={() => setPhoneTab(t)}
              className={`relative min-h-11 flex-1 cursor-pointer text-[13px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400 ${phoneTab === t ? 'text-brand-700 after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand-600 dark:text-brand-300 dark:after:bg-brand-400' : 'text-slate-600 dark:text-slate-300'}`}
            >
              {PHONE_TAB_NAMES[t]}
            </button>
          ))}
        </div>
        <div
          id={`${id}-panel`}
          role="tabpanel"
          aria-labelledby={`${id}-${phoneTab}`}
          data-card-layout="work-conversation"
          className={`flex min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-3 ${phoneTab === 'chat' ? 'flex-col-reverse' : 'flex-col'}`}
        >
          {phoneTab === 'work' ? (
            work
          ) : phoneTab === 'details' ? (
            <div className="flex flex-col">{parts.detailsBody}</div>
          ) : (
            // A chat opens at its newest: the reversed column starts scrolled to its end.
            <div>{chat}</div>
          )}
        </div>
        {phoneTab === 'chat' ? parts.composer('Write to the card…') : null}
        {parts.repeatDialog}
      </>
    );
  return (
    <>
      <ItemTypeBand colour={parts.colour} />
      {parts.trailRow}
      {parts.header}
      {track}
      <div data-card-layout="work-conversation" className="flex min-h-0 flex-1">
        {three ? (
          <aside
            aria-label={parts.detailsLabel}
            className="m-3 mr-0 flex w-[300px] shrink-0 flex-col overflow-y-auto rounded-xl bg-slate-50 px-4 py-4 ring-1 ring-slate-200/70 dark:bg-slate-800/40 dark:ring-slate-700/60"
          >
            {parts.detailsHeading}
            {parts.detailsBody}
          </aside>
        ) : null}
        <div className="min-w-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-6">
          {three ? null : (
            <div className="mb-4 rounded-xl bg-slate-50 ring-1 ring-slate-200/70 dark:bg-slate-800/40 dark:ring-slate-700/60">
              <button
                type="button"
                aria-expanded={detailsOpen}
                aria-controls={`${id}-details`}
                onClick={() => setDetailsOpen((o) => !o)}
                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-left transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-slate-800"
              >
                <span className="flex-1">{parts.detailsHeading}</span>
                <span
                  aria-hidden
                  className={`text-slate-500 transition-transform duration-200 motion-reduce:transition-none ${detailsOpen ? 'rotate-180' : ''}`}
                >
                  ▾
                </span>
              </button>
              {detailsOpen ? (
                <div id={`${id}-details`} className="flex flex-col px-4 pb-4">
                  {parts.detailsBody}
                </div>
              ) : null}
            </div>
          )}
          {work}
        </div>
        <section
          aria-label="Chat"
          className="flex w-[340px] shrink-0 flex-col border-l border-slate-200 xl:w-[380px] dark:border-slate-700"
        >
          {/* A chat opens at its newest: the reversed column starts scrolled to its end. */}
          <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-4 py-3">
            <div>{chat}</div>
          </div>
          {parts.composer('Write to the card…')}
        </section>
      </div>
      {parts.repeatDialog}
    </>
  );
}

// The chat: the card's threads, its moves (its history, read once the chat shows) and its pull requests' news.
function CardChat({ parts }: { parts: CardParts }) {
  const ctx = useCardThreadsContext();
  const plan = usePlan();
  const { item, type } = parts;
  const history = useCardHistory({
    scope: ctx?.threads.scope ?? null,
    itemId: item.id,
    rev: item.rev,
    enabled: !parts.practice && !!ctx?.threads.scope,
  });
  const prs = useCardPullRequests(item, type).filter((p) => !p.field && p.status);
  const threads =
    ctx && parts.commentsField
      ? threadsInField(ctx.threads.threadsOf(item.id), type, parts.commentsField)
      : [];
  const entries = feedOf({
    threads,
    history: history.entries,
    prs: prs.map((p) => ({ name: pullRequestText(p.ref), status: p.status! })),
    story: false,
    words: () => null,
  });
  return (
    <CardFeed
      entries={entries}
      names={plan?.statusNames ?? parts.statusNames}
      now={parts.now}
      variant="chat"
      onReply={parts.setReplyTo}
      // Idle only waits for a read when one will come: a sample or practice card, with no plan to read from, shows
      // its feed (or its empty line) at once rather than a skeleton that never ends.
      loading={
        history.status === 'loading' ||
        (history.status === 'idle' && !parts.practice && !!ctx?.threads.scope)
      }
      empty={chatEmptyLine(parts)}
    />
  );
}

// What an empty chat says: it points below only when the comment box is there; with no Comments field the chat holds
// only the card's moves and pull request events.
export function chatEmptyLine(
  parts: Pick<CardParts, 'practice' | 'hasComposer' | 'commentsField'>,
): string {
  if (parts.practice) return 'Comments are kept on real cards. This one is practice.';
  if (parts.hasComposer) return 'No conversation yet. Say something below.';
  if (parts.commentsField) return 'No conversation yet.';
  return 'Moves and pull request events show here.';
}
