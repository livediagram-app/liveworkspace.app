'use client';

// Needs Attention's containers (docs/specs/030-knowledgebase/insights.md "A topic's page", Work Tracker 1703): the work
// waiting for someone, a card a kind in urgency order (attention-kinds.ts): pages that disagree, pages waiting for
// approval, edits agents suggested, open comment threads, questions nobody could answer. Each card keeps every row and
// action the one list had, 3 before Show All; a kind with none folds to one line in its place. The address's `show`
// brings the page to that kind's container, as the figure tiles and the phone's strip do.
import { useEffect, type ReactNode } from 'react';
import type {
  KnowledgeLikelySource,
  KnowledgeOpenThread,
  KnowledgeOverviewResponse,
  KnowledgeQuestion,
  KnowledgeSuggestion,
} from '@liveknowledge/api-schema';
import { prefersReducedMotion } from '@liveknowledge/ui';
import type { SuggestionRefusal } from '@/lib/knowledge-ask/suggestions-api';
import { AI_CREDIT_COSTS, aiCreditsWords } from '@liveworkspace/subscription';
import {
  attentionItems,
  type AttentionFilter,
  type AttentionItem,
} from '@/lib/knowledge-ask/dashboard-figures';
import {
  ATTENTION_KINDS,
  attentionKindOf,
  attentionKindTotal,
  type AttentionKind,
} from '@/lib/knowledge-ask/attention-kinds';
import {
  ApprovalIcon,
  CommentIcon,
  ConflictIcon,
  QuestionIcon,
  SuggestionIcon,
} from './insights-icons';
import { INSIGHTS_MUTED } from './InsightsSection';
import { AttentionKindCard, attentionSectionId } from './AttentionKinds';
import { ApprovalRow } from './ApprovalRow';
import { CommentRow } from './CommentRow';
import { ConflictKeyNote, ConflictRow } from './ConflictRow';
import { QuestionRow } from './QuestionRow';
import { SuggestionRow } from './SuggestionRow';
import { useShowAll } from './useShowAll';
import { useOpenKnowledgeTier } from '@/lib/use-knowledge-tier';

/** Rows each container shows before Show All (insights.md "A topic's page"). */
export const ATTENTION_KIND_CAP = 3;

const ICON: Record<AttentionKind, ReactNode> = {
  conflicts: <ConflictIcon />,
  approvals: <ApprovalIcon />,
  suggestions: <SuggestionIcon />,
  comments: <CommentIcon />,
  questions: <QuestionIcon />,
};

/** Bring a kind's container into view and focus it, once it is drawn. */
export function scrollToAttentionKind(kind: AttentionKind): void {
  const card = document.querySelector<HTMLElement>(
    `[data-ai-section="${attentionSectionId(kind)}"]`,
  );
  if (!card) return;
  card.scrollIntoView?.({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  card.focus({ preventScroll: true });
}

/** Go to a kind: the address says it (a replace), and the page is brought to its container. */
export function goToAttentionKind(
  kind: AttentionKind,
  onShow: (show: AttentionFilter) => void,
): void {
  onShow(kind);
  scrollToAttentionKind(kind);
}

export type NeedsAttentionProps = {
  overview: Pick<
    KnowledgeOverviewResponse,
    'conflicts' | 'suggestions' | 'questions' | 'hasAi' | 'hasKey' | 'openComments' | 'approvals'
  >;
  // The address's kind: the page is brought to its container on a change (none, All, starts at the top).
  show: AttentionFilter;
  // Going to a kind replaces the address's `show`.
  onShow: (show: AttentionFilter) => void;
  canResolve: boolean;
  // Accept or dismiss a suggested edit: an Editor's alone; absent reads as `canResolve` (a test's).
  canAcceptSuggestions?: boolean;
  canDraft: boolean;
  canManageAi: boolean;
  canAskOwners: boolean;
  busy: ReadonlySet<string>;
  /** A suggestion's refused Accept or Dismiss, by its id, said on its row (Work Tracker 2022). */
  refused?: ReadonlyMap<string, SuggestionRefusal> | undefined;
  drafting: string | null;
  now: number;
  onOpenPage: (tab: string, block?: string) => void;
  onDismissConflict: (id: string) => void;
  onAskOwners: (id: string) => void;
  onDraft: (question: KnowledgeQuestion) => void;
  onDismissQuestion: (key: string) => void;
  /** Connect an unanswered question's likely item (insights.md "Likely answered elsewhere"): an Editor's. */
  onConnectLikely?: ((likely: KnowledgeLikelySource) => void) | undefined;
  connectingLikely?: string | null;
  onAccept: (suggestion: KnowledgeSuggestion) => void;
  onDismissSuggestion: (suggestion: KnowledgeSuggestion) => void;
  onOpenAiSettings: () => void;
  /** Open the Comment: the page with the thread in view; absent, the page alone. */
  onOpenComment?: ((thread: KnowledgeOpenThread) => void) | undefined;
  /** Open the Approval: the page with its approval open; absent, the page alone. */
  onOpenApproval?: ((tab: string) => void) | undefined;
};

/** What a conflict check costs, said where its findings are: "Each check after an edit uses 1 AI credit." */
export const conflictCostSentence = (): string =>
  `Each check after an edit uses ${aiCreditsWords(AI_CREDIT_COSTS.knowledgeConflictCheck)}.`;

export function NeedsAttention(props: NeedsAttentionProps) {
  const { overview, show } = props;
  const tier = useOpenKnowledgeTier();
  // The address at a kind (a link, a reload, the dashboard's counts, Review All): the page goes to its container.
  useEffect(() => {
    const kind = attentionKindOf(show);
    if (kind) scrollToAttentionKind(kind);
  }, [show]);
  const conflictNote = !overview.hasAi ? (
    <ConflictKeyNote canManageAi={props.canManageAi} onOpenAiSettings={props.onOpenAiSettings} />
  ) : !overview.hasKey && tier ? (
    // The check starts itself after an edit, so its cost is said where its findings are (tiers.md).
    <p role="note" data-conflict-cost="" className={`mb-3 text-xs leading-5 ${INSIGHTS_MUTED}`}>
      {conflictCostSentence()}
    </p>
  ) : null;
  return (
    <div data-attention-kinds="" className="flex flex-col gap-4 sm:gap-5">
      {ATTENTION_KINDS.map((words) => (
        <KindCard
          key={words.kind}
          {...props}
          kind={words.kind}
          words={words}
          note={words.kind === 'conflicts' ? conflictNote : null}
        />
      ))}
    </div>
  );
}

function KindCard(
  props: NeedsAttentionProps & {
    kind: AttentionKind;
    words: (typeof ATTENTION_KINDS)[number];
    note: ReactNode;
  },
) {
  const { overview, kind, words } = props;
  const items = attentionItems(overview, kind);
  const { shown, toggle } = useShowAll(items, ATTENTION_KIND_CAP, 'link');
  return (
    <AttentionKindCard
      words={words}
      icon={ICON[kind]}
      count={attentionKindTotal(overview, kind)}
      note={props.note}
    >
      {items.length === 0 ? null : (
        <>
          <ul
            className="-my-1 divide-y divide-slate-100 dark:divide-slate-800"
            data-attention-list=""
          >
            {shown.map((item) => (
              <li
                key={item.id}
                data-attention-item={item.kind}
                className="py-4 first:pt-1 last:pb-1"
              >
                <AttentionRow item={item} {...props} />
              </li>
            ))}
          </ul>
          {toggle}
        </>
      )}
    </AttentionKindCard>
  );
}

function AttentionRow({ item, ...props }: NeedsAttentionProps & { item: AttentionItem }) {
  const { busy, now } = props;
  if (item.kind === 'conflict')
    return (
      <ConflictRow
        conflict={item.conflict}
        canResolve={props.canResolve}
        canAskOwners={props.canAskOwners}
        busy={busy}
        now={now}
        onOpenPage={props.onOpenPage}
        onDismiss={props.onDismissConflict}
        onAskOwners={props.onAskOwners}
      />
    );
  if (item.kind === 'approval')
    return (
      <ApprovalRow
        approval={item.approval}
        now={now}
        onOpen={() => (props.onOpenApproval ?? props.onOpenPage)(item.approval.tab)}
      />
    );
  if (item.kind === 'comment')
    return (
      <CommentRow
        thread={item.thread}
        now={now}
        onOpen={() =>
          props.onOpenComment ? props.onOpenComment(item.thread) : props.onOpenPage(item.thread.tab)
        }
      />
    );
  if (item.kind === 'suggestion')
    return (
      <SuggestionRow
        suggestion={item.suggestion}
        now={now}
        canResolve={props.canAcceptSuggestions ?? props.canResolve}
        accepting={busy.has(`accept:${item.suggestion.id}`)}
        dismissing={busy.has(`dismiss:${item.suggestion.id}`)}
        refusal={props.refused?.get(item.suggestion.id) ?? null}
        onAccept={() => props.onAccept(item.suggestion)}
        onOpenPage={() => props.onOpenPage(item.suggestion.tab)}
        onDismiss={() => props.onDismissSuggestion(item.suggestion)}
      />
    );
  return (
    <QuestionRow
      question={item.question}
      canDraft={props.canDraft}
      canDismiss={props.canResolve}
      drafting={props.drafting}
      busy={busy}
      onDraft={props.onDraft}
      onDismiss={props.onDismissQuestion}
      connecting={props.connectingLikely ?? null}
      onConnect={props.onConnectLikely}
    />
  );
}
