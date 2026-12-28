'use client';

// The card's composer (docs/specs/026-plan/plan-board.md "The card layouts"): pinned to the panel's foot, a
// Comment / Ask AI switch above it. Comment starts a thread on the card in its first Comments field, or replies to
// the thread picked in the chat; Ask AI asks Plan AI about this card ("About WI-142: …"), its answer shown above
// the box. No composer for a Viewer, a practice card, or a type with no Comments field and no AI to ask.
import { lazy, Suspense, useId } from 'react';
import { COMMENTS_FIELD, commentsFieldsOf, type Item, type ItemTypeDef } from '@liveplanner/items';
import type { CommentMention } from '@liveplanner/project';
import { SparkleIcon, lucideGlyph } from '@liveplanner/ui';
import { lucideMessageSquare } from '@liveworkspace/icons/lucide';
import { CommentComposer } from '@/components/panels/comment-thread-parts';
import { useCardThreadsContext } from '../threads/CardThreadsContext';
import { startFieldKey, threadFieldKey } from '../threads/refused-thread-comments';

const CommentIcon = lucideGlyph(lucideMessageSquare, 13);
// Plan AI's run loads only once someone switches to Ask AI.
const CardAskAi = lazy(() => import('./CardAskAi'));

export type ComposerMode = 'comment' | 'ask';
export type ReplyTo = { threadId: string; title: string } | null;

export function CardComposer({
  item,
  type,
  cardRef,
  mode,
  onMode,
  canAsk,
  replyTo,
  onReplyDone,
  placeholder,
}: {
  item: Item;
  type: ItemTypeDef;
  cardRef: string;
  mode: ComposerMode;
  onMode: (mode: ComposerMode) => void;
  // Whether Plan AI can be asked here (a Board tab, AI on, signed in).
  canAsk: boolean;
  replyTo: ReplyTo;
  // The reply to this target is over (sent, or let go); one picked since stays.
  onReplyDone: (to: ReplyTo) => void;
  placeholder?: string;
}) {
  const ctx = useCardThreadsContext();
  const id = useId();
  const commentField = commentsFieldsOf(type)[0];
  const canComment = !!ctx?.canComment && !!commentField;
  if (!canComment && !canAsk) return null;
  const shown: ComposerMode = !canAsk ? 'comment' : !canComment ? 'ask' : mode;
  const tab = (m: ComposerMode, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      role="tab"
      id={`${id}-${m}`}
      aria-selected={shown === m}
      aria-controls={`${id}-panel`}
      tabIndex={shown === m ? 0 : -1}
      onClick={() => onMode(m)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const next = m === 'comment' ? 'ask' : 'comment';
          onMode(next);
          document.getElementById(`${id}-${next}`)?.focus();
        }
      }}
      className={`flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 pointer-coarse:h-9 ${shown === m ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-50' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-50'}`}
    >
      {icon}
      {label}
    </button>
  );
  const start = (text: string, mentions: CommentMention[]) => {
    if (!ctx || !commentField) return;
    const sending = ctx.threads.act(
      replyTo
        ? {
            kind: 'reply',
            threadId: replyTo.threadId,
            text,
            ...(mentions.length ? { mentions } : {}),
          }
        : {
            kind: 'start',
            itemId: item.id,
            text,
            ...(mentions.length ? { mentions } : {}),
            ...(commentField !== COMMENTS_FIELD ? { field: commentField } : {}),
          },
    );
    // Refused, the words come back to the field, still a reply to the same thread.
    return sending.then((ok) => {
      if (ok === false) return false;
      ctx.announce(replyTo ? 'Reply sent' : 'Comment added');
      onReplyDone(replyTo);
      return ok;
    });
  };
  return (
    <div
      data-card-composer=""
      className="shrink-0 border-t border-slate-200 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur sm:px-6 dark:border-slate-700 dark:bg-slate-900/95"
    >
      {canAsk && canComment ? (
        <div
          role="tablist"
          aria-label="Write"
          className="mb-2 inline-flex gap-0.5 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"
        >
          {tab('comment', 'Comment', <CommentIcon aria-hidden />)}
          {tab('ask', 'Ask AI', <SparkleIcon size={13} aria-hidden />)}
        </div>
      ) : null}
      <div
        id={`${id}-panel`}
        role={canAsk && canComment ? 'tabpanel' : undefined}
        aria-labelledby={canAsk && canComment ? `${id}-${shown}` : undefined}
      >
        {shown === 'ask' ? (
          <Suspense
            fallback={
              <div className="h-11 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-800" />
            }
          >
            <CardAskAi cardRef={cardRef} />
          </Suspense>
        ) : (
          <>
            {replyTo ? (
              <p className="mb-1 flex min-w-0 items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300">
                <span className="min-w-0 truncate">
                  Replying to{' '}
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {replyTo.title}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onReplyDone(replyTo)}
                  className="shrink-0 cursor-pointer rounded px-1 font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-brand-300 dark:hover:bg-brand-500/10"
                >
                  New Thread Instead
                </button>
              </p>
            ) : null}
            <CommentComposer
              density="comfortable"
              self={ctx?.self ?? null}
              placeholder={placeholder ?? (replyTo ? 'Reply…' : 'Add a comment…')}
              fieldLabel={replyTo ? `Reply to ${replyTo.title}` : 'Add a comment'}
              submitLabel={replyTo ? 'Reply' : 'Comment'}
              fieldKey={
                replyTo
                  ? threadFieldKey(replyTo.threadId)
                  : startFieldKey(item.id, commentField ?? COMMENTS_FIELD)
              }
              onAddComment={start}
              className="relative flex gap-2.5"
            />
          </>
        )}
      </div>
    </div>
  );
}
