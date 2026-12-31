'use client';

// The card's feed drawn (docs/specs/026-plan/plan-board.md "The card layouts"): as a chat (Work and Conversation),
// comments as bubbles (yours on the right), moves and pull request news as quiet lines between them, an AI question
// with its one-tap answers; or as a story (Card Story), everything on one rail under day headings. Reply on a
// comment points the composer at its thread. The newest show first; Show Earlier brings the rest.
import { commentAgentOf } from '@liveworkspace/model-core/comment-ai';
import { useState } from 'react';
import { SparkleIcon, lucideGlyph, relativeSince } from '@liveplanner/ui';
import { lucideArrowRight, lucideGitPullRequest } from '@liveworkspace/icons/lucide';
import { LinkedText } from '@liveworkspace/ui/linked-text';
import { PersonDisc } from '../PersonDisc';
import { InboxTag, useInboxFocus } from '../inbox-focus';
import { useCardThreadsContext } from '../threads/CardThreadsContext';
import { dayHeading } from '../threads/activity-timeline';
import { choicesOf } from './card-layout-data';
import { prEventText, showsThreadTitle, type FeedEntry } from './card-feed';
import type { ReplyTo } from './CardComposer';

const MoveIcon = lucideGlyph(lucideArrowRight, 12);
const PrIcon = lucideGlyph(lucideGitPullRequest, 12);

// How many of the newest show before Show Earlier.
export const FEED_SHOWN = 40;

export function CardFeed({
  entries,
  names,
  now,
  variant,
  onReply,
  loading,
  empty,
}: {
  entries: readonly FeedEntry[];
  names: ReadonlyMap<string, string>;
  now: number;
  variant: 'chat' | 'story';
  onReply: (to: ReplyTo) => void;
  loading: boolean;
  empty: string;
}) {
  const ctx = useCardThreadsContext();
  // The thread an Inbox row is about (inbox-focus.tsx): its comments ringed, its newest tagged.
  const inbox = useInboxFocus();
  const markedThread = inbox?.kind === 'thread' ? inbox.threadId : null;
  const newestMarked = markedThread
    ? entries.findLast((e) => e.kind === 'comment' && e.thread.id === markedThread)?.key
    : undefined;
  const [all, setAll] = useState(false);
  const shown = all ? entries : entries.slice(-FEED_SHOWN);
  const earlier = entries.length - shown.length;
  if (entries.length === 0)
    return loading ? (
      <div aria-busy className="flex flex-col gap-3 py-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-10 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800"
          />
        ))}
      </div>
    ) : (
      <p className="py-6 text-center text-[13px] text-slate-500 dark:text-slate-400">{empty}</p>
    );
  const status = (s: string | null) => (s ? (names.get(s) ?? s) : 'No status');
  const answer = (threadId: string, text: string) => {
    if (!ctx) return;
    void ctx.threads.act({ kind: 'reply', threadId, text }).then((ok) => {
      if (ok !== false) ctx.announce('Answer sent');
    });
  };
  // Each entry's day heading, where a new day starts.
  const headings = shown.map((e, i) => {
    const day = dayHeading(e.at, now);
    return i === 0 || dayHeading(shown[i - 1]!.at, now) !== day ? day : null;
  });
  return (
    <div data-card-feed={variant} className="flex flex-col">
      {earlier > 0 ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mb-3 w-fit cursor-pointer self-center rounded-full px-3 py-1 text-[12px] font-medium text-brand-700 transition hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-brand-300 dark:hover:bg-brand-500/10"
        >
          <span className="text-optical-line">Show {earlier} Earlier</span>
        </button>
      ) : null}
      <ol
        className={
          variant === 'story'
            ? 'relative flex flex-col gap-3 pl-6 before:absolute before:bottom-2 before:left-[9px] before:top-2 before:w-px before:bg-slate-200 dark:before:bg-slate-700'
            : 'flex flex-col gap-3'
        }
      >
        {shown.map((e, i) => {
          const heading = headings[i];
          return (
            <li key={e.key} className="flex flex-col gap-3">
              {heading ? (
                <h4
                  className={`text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 ${variant === 'story' ? 'relative -ml-6 w-fit bg-white pr-2 dark:bg-slate-900' : 'self-center'}`}
                >
                  {heading}
                </h4>
              ) : null}
              {e.kind === 'comment' ? (
                <CommentEntry
                  entry={e}
                  now={now}
                  variant={variant}
                  mine={!!ctx && e.comment.authorId === ctx.selfId}
                  canAnswer={!!ctx?.canComment && !e.thread.resolved}
                  onAnswer={answer}
                  onReply={onReply}
                  marked={e.thread.id === markedThread}
                  tagged={e.key === newestMarked}
                />
              ) : (
                <EventLine
                  variant={variant}
                  icon={
                    e.kind === 'pr' ? (
                      <PrIcon aria-hidden />
                    ) : e.kind === 'moved' ? (
                      <MoveIcon aria-hidden />
                    ) : e.kind === 'change' && e.ai ? (
                      <SparkleIcon size={11} aria-hidden />
                    ) : null
                  }
                  at={e.at}
                  now={now}
                >
                  {e.kind === 'moved' ? (
                    <>
                      <span className="font-medium text-slate-700 dark:text-slate-200">{e.by}</span>{' '}
                      moved it {e.from ? <>from {status(e.from)} </> : null}to{' '}
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {status(e.to)}
                      </span>
                    </>
                  ) : e.kind === 'pr' ? (
                    prEventText(e.name, e.status)
                  ) : (
                    <>
                      <span className="font-medium text-slate-700 dark:text-slate-200">{e.by}</span>{' '}
                      {e.text}
                    </>
                  )}
                </EventLine>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function EventLine({
  variant,
  icon,
  at,
  now,
  children,
}: {
  variant: 'chat' | 'story';
  icon: React.ReactNode;
  at: number;
  now: number;
  children: React.ReactNode;
}) {
  if (variant === 'story')
    return (
      <div className="relative flex min-w-0 items-baseline gap-2 text-[12px] text-slate-600 dark:text-slate-300">
        <span
          aria-hidden
          className="absolute -left-[21px] top-0.5 flex size-[13px] items-center justify-center rounded-full bg-white text-slate-500 ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-600"
        >
          <span className="size-1.5 rounded-full bg-current" />
        </span>
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</span>
        <time
          dateTime={new Date(at).toISOString()}
          className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400"
        >
          {relativeSince(at, now)}
        </time>
      </div>
    );
  return (
    <div className="flex min-w-0 items-center justify-center gap-1.5 text-[12px] text-slate-500 dark:text-slate-400">
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span className="min-w-0 truncate">{children}</span>
      <span aria-hidden>·</span>
      <time dateTime={new Date(at).toISOString()} className="shrink-0">
        {relativeSince(at, now)}
      </time>
    </div>
  );
}

function CommentEntry({
  entry,
  now,
  variant,
  mine,
  canAnswer,
  onAnswer,
  onReply,
  marked = false,
  tagged = false,
}: {
  entry: Extract<FeedEntry, { kind: 'comment' }>;
  now: number;
  variant: 'chat' | 'story';
  mine: boolean;
  canAnswer: boolean;
  onAnswer: (threadId: string, text: string) => void;
  onReply: (to: ReplyTo) => void;
  // A comment of the thread an Inbox row is about, and that thread's newest (which carries the tag).
  marked?: boolean;
  tagged?: boolean;
}) {
  const { comment, thread } = entry;
  // An assistant signs its own comment, never the person whose token it used.
  const agent = commentAgentOf(comment);
  const signer = agent ?? comment.authorName;
  const asks =
    !!comment.needsResponse && thread.comments[thread.comments.length - 1]?.id === comment.id;
  const { lead, choices } = asks ? choicesOf(comment.text) : { lead: comment.text, choices: [] };
  const title = thread.title || 'Thread';
  const right = variant === 'chat' && mine;
  return (
    <article
      aria-label={`${signer}${comment.ai ? ', Generated by AI' : ''}`}
      data-thread={thread.id}
      data-inbox-focus={tagged ? 'thread' : undefined}
      className={`relative flex min-w-0 gap-2 ${right ? 'flex-row-reverse' : ''} ${marked ? '-mx-2 rounded-xl px-2 py-1.5 ring-2 ring-amber-400 dark:ring-amber-400' : ''}`}
    >
      {tagged ? (
        <span className={`absolute -top-3 ${right ? 'left-2' : 'right-2'}`}>
          <InboxTag>From your Inbox</InboxTag>
        </span>
      ) : null}
      {variant === 'story' ? (
        <span aria-hidden className="absolute -left-6 top-0.5">
          <PersonDisc
            person={{
              id: agent ?? comment.authorId ?? comment.authorName,
              name: signer,
              color: comment.authorColor,
            }}
          />
        </span>
      ) : (
        <span className="mt-0.5 shrink-0">
          <PersonDisc
            person={{
              id: agent ?? comment.authorId ?? comment.authorName,
              name: signer,
              color: comment.authorColor,
            }}
          />
        </span>
      )}
      <div
        className={`flex min-w-0 max-w-[85%] flex-col gap-1 ${right ? 'items-end' : ''} ${variant === 'story' ? 'max-w-full flex-1' : ''}`}
      >
        <div
          className={`flex min-w-0 items-baseline gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 ${right ? 'flex-row-reverse' : ''}`}
        >
          <span className="shrink-0 whitespace-nowrap font-semibold text-slate-700 dark:text-slate-200">
            {signer}
          </span>
          {comment.ai ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-violet-700 dark:text-violet-300">
              <SparkleIcon size={10} aria-hidden />
              AI
            </span>
          ) : null}
          <time
            dateTime={new Date(comment.createdAt).toISOString()}
            className="shrink-0 whitespace-nowrap"
          >
            {relativeSince(comment.createdAt, now)}
          </time>
          {entry.first && showsThreadTitle(thread.title, comment.text, signer) ? (
            <span className="min-w-0 truncate">· {title}</span>
          ) : null}
        </div>
        <div
          className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-[13px] leading-relaxed [overflow-wrap:anywhere] ${
            comment.ai
              ? 'bg-violet-50 text-slate-800 ring-1 ring-inset ring-violet-200 dark:bg-violet-500/10 dark:text-slate-100 dark:ring-violet-500/30'
              : right
                ? 'bg-brand-700 text-white dark:bg-brand-600'
                : 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
          } ${right ? 'rounded-tr-md' : 'rounded-tl-md'}`}
        >
          <LinkedText text={lead} linkClassName="text-inherit" />
        </div>
        {choices.length > 0 && canAnswer ? (
          <div role="group" aria-label="Answers" className="flex flex-wrap gap-1.5">
            {choices.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onAnswer(thread.id, c)}
                className="touch-target relative cursor-pointer rounded-full border border-violet-300 bg-white px-3 py-1 text-[12px] font-medium text-violet-800 transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 active:scale-[0.97] motion-reduce:active:scale-100 dark:border-violet-500/40 dark:bg-slate-900 dark:text-violet-200 dark:hover:bg-violet-500/10"
              >
                <span className="text-optical-line">{c}</span>
              </button>
            ))}
          </div>
        ) : choices.length > 0 ? (
          <ul className="list-inside list-disc text-[12px] text-slate-600 dark:text-slate-300">
            {choices.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        ) : null}
        {canAnswer ? (
          <button
            type="button"
            onClick={() => onReply({ threadId: thread.id, title })}
            className="w-fit cursor-pointer rounded px-1 text-[11px] font-medium text-slate-500 transition hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:py-1.5 dark:text-slate-400 dark:hover:text-brand-300"
          >
            Reply
          </button>
        ) : null}
      </div>
    </article>
  );
}
