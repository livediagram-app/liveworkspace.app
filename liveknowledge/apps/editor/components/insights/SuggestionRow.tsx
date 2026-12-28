'use client';

// An edit suggested by an agent, as a row of Needs Attention (docs/specs/030-knowledgebase/insights.md "Edits
// suggested by agents"): an agent with Suggests Edits never changes a page; its edit waits here with its reason, as
// the lines it takes out and puts in. Accept applies it as one undo step in the acceptor's name and does not verify the page. The lines are text.
// A refused Accept or Dismiss is said here, under its lines (Work Tracker 2022); one the page has moved on from takes
// Accept away, leaving Open the Page and Dismiss.
import type { KnowledgeSuggestion } from '@liveknowledge/api-schema';
import { Button } from '@liveknowledge/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { SuggestionChange } from '@/components/knowledge/suggestions/SuggestionChange';
import { suggestionWaitText, waitedAWeek } from '@/lib/knowledge-ask/attention-words';
import type { SuggestionRefusal } from '@/lib/knowledge-ask/suggestions-api';
import { INSIGHTS_MUTED } from './InsightsSection';

// The wait's chip (Work Tracker 1703 Option 1): slate, amber from a week as on the Suggested Edits tile.
const WAIT_CHIP =
  'inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-full px-2 text-[11px] font-semibold tabular-nums';
const WAIT_TONE = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200';
const WAIT_OLD_TONE = 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300';

export function SuggestionRow({
  suggestion,
  now,
  canResolve,
  accepting,
  dismissing,
  refusal = null,
  onAccept,
  onOpenPage,
  onDismiss,
}: {
  suggestion: KnowledgeSuggestion;
  now: number;
  canResolve: boolean;
  accepting: boolean;
  dismissing: boolean;
  /** Its last Accept or Dismiss, refused: the words, and whether the page has moved on from it. */
  refusal?: SuggestionRefusal | null;
  onAccept: () => void;
  onOpenPage: () => void;
  onDismiss: () => void;
}) {
  return (
    <div data-suggestion={suggestion.id}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <p className="min-w-0 truncate text-sm font-semibold text-slate-900 dark:text-white">
          {suggestion.title || 'Untitled Page'}
        </p>
        <span className={`min-w-0 truncate text-xs ${INSIGHTS_MUTED}`}>
          from {suggestion.agent}
        </span>
        <span
          data-suggestion-wait=""
          className={`${WAIT_CHIP} ml-auto self-center ${waitedAWeek(suggestion.createdAt, now) ? WAIT_OLD_TONE : WAIT_TONE}`}
        >
          {suggestionWaitText(suggestion.createdAt, now)}
        </span>
      </div>
      <p className={`mt-1 break-words text-[13px] leading-5 ${INSIGHTS_MUTED}`}>
        {suggestion.summary || suggestion.reason}
      </p>
      {suggestion.kind === 'remove' ? (
        <p className={`mt-3 text-xs font-medium ${INSIGHTS_MUTED}`}>Removed from the Page</p>
      ) : null}
      <SuggestionChange
        suggestion={suggestion}
        className={suggestion.kind === 'remove' ? 'mt-1.5' : 'mt-3'}
      />
      {refusal ? (
        <div data-suggestion-refusal="" className="mt-3">
          <Callout as="p" tone={refusal.stale ? 'warning' : 'error'} size="md" role="alert">
            {refusal.text}
          </Callout>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {canResolve && !refusal?.stale ? (
          <Button
            variant="primary"
            size="xs"
            busy={accepting}
            disabled={dismissing}
            onClick={onAccept}
            className="phone:min-h-11"
          >
            Accept
          </Button>
        ) : null}
        <Button variant="secondary" size="xs" onClick={onOpenPage} className="phone:min-h-11">
          Open the Page
        </Button>
        {canResolve ? (
          <Button
            variant="ghost"
            size="xs"
            busy={dismissing}
            disabled={accepting}
            onClick={onDismiss}
            className="phone:min-h-11"
          >
            Dismiss
          </Button>
        ) : null}
      </div>
    </div>
  );
}
