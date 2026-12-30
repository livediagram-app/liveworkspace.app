'use client';

// An open comment thread, as a row of Needs Attention (docs/specs/030-knowledgebase/insights.md "The cards", Work
// Tracker 1701): its page, its first comment's first line, who wrote it, when, and its replies. Open the Comment opens
// the page with the thread brought into view; replying and resolving stay on the page. Every role sees it. The words
// are other people's: drawn as text, their web addresses as links.
import type { KnowledgeOpenThread } from '@liveknowledge/api-schema';
import { Button } from '@liveknowledge/ui';
import { AiChip } from '@liveworkspace/ui/ai-comment-marks';
import { LinkedText } from '@liveworkspace/ui/linked-text';
import { openedText, repliesText, threadWriter } from '@/lib/knowledge-ask/attention-words';
import { INSIGHTS_MUTED } from './InsightsSection';

export function CommentRow({
  thread,
  now,
  onOpen,
}: {
  thread: KnowledgeOpenThread;
  now: number;
  onOpen: () => void;
}) {
  return (
    <div data-open-comment={thread.id}>
      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
        {thread.title || 'Untitled Page'}
      </p>
      {thread.line ? (
        <blockquote className="mt-1.5 line-clamp-2 break-words border-l-2 border-slate-200 pl-3 text-[13px] leading-5 text-slate-700 dark:border-slate-700 dark:text-slate-200">
          <LinkedText text={thread.line} />
        </blockquote>
      ) : null}
      <p
        className={`mt-1.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs ${INSIGHTS_MUTED}`}
      >
        <span className="min-w-0 truncate font-medium text-slate-700 dark:text-slate-200">
          {threadWriter(thread)}
        </span>
        {thread.ai ? <AiChip /> : null}
        <span aria-hidden>·</span>
        <span>{openedText(thread.createdAt, now)}</span>
        <span aria-hidden>·</span>
        <span>{repliesText(thread.replies)}</span>
      </p>
      <div className="mt-3">
        <Button variant="secondary" size="xs" onClick={onOpen} className="phone:min-h-11">
          Open the Comment
        </Button>
      </div>
    </div>
  );
}
