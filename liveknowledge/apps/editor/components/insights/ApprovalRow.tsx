'use client';

// A page waiting for approval, as a row of Needs Attention (docs/specs/030-knowledgebase/insights.md "The cards",
// Work Tracker 1701): its page, who asked (an agent's request as "Claude for Thomas" with the AI sparkle) and how long
// it has waited. Open the Approval opens the page with its approval's popover open, where an Editor decides. Every
// role sees it.
import type { KnowledgeWaitingApproval } from '@liveknowledge/api-schema';
import { Button } from '@liveknowledge/ui';
import { AiWriterMark } from '@liveworkspace/ui/ai-writer-mark';
import { approvalAsker, waitingText } from '@/lib/knowledge-ask/attention-words';
import { INSIGHTS_MUTED } from './InsightsSection';

export function ApprovalRow({
  approval,
  now,
  onOpen,
}: {
  approval: KnowledgeWaitingApproval;
  now: number;
  onOpen: () => void;
}) {
  const old = now - approval.requestedAt >= 7 * 86_400_000;
  return (
    <div data-waiting-approval={approval.tab}>
      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
        {approval.title || 'Untitled Page'}
      </p>
      <p
        className={`mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-xs ${INSIGHTS_MUTED}`}
      >
        <span className="min-w-0 truncate">
          Asked by{' '}
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {approvalAsker(approval)}
          </span>
        </span>
        {approval.agent ? <AiWriterMark words="Asked by AI" /> : null}
        <span aria-hidden>·</span>
        {/* A week or more is amber, as a suggested edit's wait is on its tile. */}
        <span className={old ? 'font-medium text-amber-800 dark:text-amber-300' : undefined}>
          {waitingText(approval.requestedAt, now)}
        </span>
      </p>
      <div className="mt-3">
        <Button variant="secondary" size="xs" onClick={onOpen} className="phone:min-h-11">
          Open the Approval
        </Button>
      </div>
    </div>
  );
}
