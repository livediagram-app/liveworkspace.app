'use client';

// Insights (docs/specs/030-knowledgebase/insights.md): the knowledgebase's third view, a dashboard
// (InsightsDashboard). What agents know, where they learned it and what they could not find, from one read of
// `GET knowledge` when the view opens and one after each action here. Everyone sees it; settling a conflict, drafting or dismissing a question, accepting or
// dismissing a suggestion and Always in Context are an Editor's.
import { useEffect, useRef, useState } from 'react';
import type {
  KnowledgeEmailResult,
  KnowledgeLikelySource,
  KnowledgeSuggestion,
} from '@liveknowledge/api-schema';
import { Button, EmptyState } from '@liveknowledge/ui';
import { backToInsightsDashboard, INSIGHTS_TOPICS } from '@/lib/knowledge-ask/insights-topic';
import { useInsightsTopic } from '@/lib/knowledge-ask/useInsightsTopic';
import { Callout } from '@liveworkspace/ui/callout';
import { useEditorChrome, useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { sameTabsForBar } from '@/app/document/[id]/editor-view-bars';
import { AiSettingsButton, openAiSettingsFrom } from '@/components/ask/AiSettingsButton';
import { InsightsViewIcon } from '@/components/ask/ask-icons';
import { AgentIcon } from './insights-icons';
import { KnowledgeViewHeader } from '@/components/ask/KnowledgeViewFrame';
import { openPassage } from '@/components/ask/open-passage';
import {
  APPROVAL_PILL_SELECTOR,
  pageThreadSelector,
  pressPagePart,
  showPagePart,
  whenPagePart,
} from '@/lib/knowledge/go-to-page-part';
import { PagePickerDialog } from '@/components/ask/PagePickerDialog';
import { useAskSession, type AskSession } from '@/components/ask/useAskSession';
import { useDraftPage } from '@/components/ask/useDraftPage';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { useToast } from '@/hooks/ui/useToast';
import {
  apiDismissKnowledgeConflict,
  apiDismissKnowledgeQuestion,
  apiSetPageKnowledge,
} from '@/lib/api/knowledge';
import { apiAskConflictOwners, apiRemindOwners } from '@/lib/api/knowledge-emails';
import {
  emailFailureText,
  emailResultText,
  type OwnersEmail,
} from '@/lib/knowledge-ask/email-words';
import {
  apiAcceptKnowledgeSuggestion,
  apiDismissKnowledgeSuggestion,
  overviewFailureText,
  suggestionRefusal,
  type SuggestionRefusal,
} from '@/lib/knowledge-ask/suggestions-api';
import { knowledgeFailureText } from '@/lib/knowledge/knowledge-words';
import { showKnowledgeView } from '@/lib/knowledge-ask/knowledge-view';
import { useRelativeNow } from '@/lib/relative-time';
import { track } from '@/lib/telemetry';
import { InsightsDashboard } from './InsightsDashboard';
import { DashboardLoading } from './DashboardLoading';
import { useKnowledgeOverview } from './useKnowledgeOverview';
import { useConnectLikely } from './useConnectLikely';

const INSIGHTS_ABOUT =
  'What agents know of this knowledgebase, where they learned it and what they could not find.';
const TO_DASHBOARD = {
  to: 'Insights',
  description: 'Returns to the dashboard, where you left it.',
  onBack: backToInsightsDashboard,
};

export function InsightsView() {
  const session = useAskSession();
  if (!session) return null;
  return <Insights session={session} />;
}

function Insights({ session }: { session: AskSession }) {
  const { who, documentId, rights } = session;
  const chrome = useEditorChromeStore();
  const toast = useToast();
  const now = useRelativeNow();
  const offline = rights.askOff === 'offline';
  const { topic } = useInsightsTopic();
  // Connect on an unanswered question's likely item (insights.md "Likely answered elsewhere"): an Editor's.
  const likely = useConnectLikely(rights.manageAi && !offline);
  const pages = useEditorChrome((s) => s.tabs, sameTabsForBar);
  const { state, busy, failure, refresh, setPeriod, run } = useKnowledgeOverview(
    who,
    documentId,
    !offline,
  );
  const overview = state.status === 'ready' ? state.overview : null;
  // No AI (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"): Draft a Page makes no AI call and no page; it
  // says AI is off and offers Write Page, as where no AI answers (Work Tracker 1884).
  const aiEnabled = useAiEnabled();
  const { drafting, draft } = useDraftPage(session, overview?.hasAi ?? false, aiEnabled, refresh);
  const [adding, setAdding] = useState(false);
  // A suggestion's refused Accept or Dismiss, by its id: said on its own row, where the press was (Work Tracker 2022).
  // Above the sections it was out of view in a list scrolled to Suggested Edits, so the button read as broken.
  const [refused, setRefused] = useState<ReadonlyMap<string, SuggestionRefusal>>(() => new Map());
  const noteRefused = (id: string, refusal: SuggestionRefusal | null) =>
    setRefused((held) => {
      if (!refusal && !held.has(id)) return held;
      const next = new Map(held);
      if (refusal) next.set(id, refusal);
      else next.delete(id);
      return next;
    });
  const decideSuggestion = (
    verb: 'accept' | 'dismiss',
    suggestion: KnowledgeSuggestion,
    call: () => Promise<unknown>,
  ) => {
    noteRefused(suggestion.id, null);
    void run(`${verb}:${suggestion.id}`, call, (err) => {
      noteRefused(suggestion.id, suggestionRefusal(err, `${verb}-suggestion`));
      return null;
    });
  };
  // Any other refusal is said above the sections: brought into view, since the press may be far down the list.
  const failureRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (failure) failureRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [failure]);
  // A topic's page names itself in the header, its way back to the dashboard before it (insights.md "A topic's page",
  // Work Tracker 1543); the dashboard keeps Insights and the way out of the view.
  const heading = topic ? INSIGHTS_TOPICS.find((t) => t.topic === topic)! : null;

  // The Connect view: the steps for each AI app, what a connection may do and the other ways in (mcp-connect.md).
  const connect = () => {
    track('UI', 'Opened', 'ConnectAgent');
    showKnowledgeView('connect');
  };
  // A page, at a passage's first block when one is named (a conflict's side): brought into view and lit, as a
  // search result's is (openPassage).
  const openPage = (tab: string, block = '') => {
    if (!openPassage(chrome, tab, block))
      toast.info('That page is no longer in this knowledgebase.');
  };
  // A page at a part of its own (Work Tracker 1701): an open comment's thread brought into view, a waiting approval's
  // popover opened, once the page shows.
  const openPagePart = (tab: string, selector: string, act: (el: HTMLElement) => void) => {
    if (!openPassage(chrome, tab)) {
      toast.info('That page is no longer in this knowledgebase.');
      return;
    }
    whenPagePart(selector, () => chrome.get().activeId === tab, act);
  };
  const setContext = (tab: string, context: boolean) =>
    run(
      `context:${tab}`,
      () => apiSetPageKnowledge(who, documentId, tab, { context }),
      // Over the budget, the route's own reason from its sizes.
      (err) => knowledgeFailureText(err, 'context'),
    );
  const inContext = new Set(overview?.context.pages.map((page) => page.tab));
  // Ask Both Owners and Remind the Owners: one request, then what happened in words (sent to two owners, already
  // reminded this week), and the overview read again for the date that takes the button's place.
  const canEmailOwners = rights.emailOwners && (overview?.reviewEmails.available ?? false);
  const emailOwners = (
    kind: OwnersEmail,
    id: string,
    send: () => Promise<KnowledgeEmailResult>,
  ) => {
    if (!canEmailOwners) return;
    track('UI', 'Used', kind === 'ask' ? 'OwnersAsked' : 'OwnersReminded');
    void run(
      id,
      async () => toast.info(emailResultText(await send(), kind, Date.now())),
      (err) => emailFailureText(err, kind),
    );
  };

  return (
    <>
      <KnowledgeViewHeader
        title={heading ? heading.label : 'Insights'}
        about={heading ? heading.about : INSIGHTS_ABOUT}
        back={heading ? TO_DASHBOARD : undefined}
      >
        {/* Icon only on a phone, as AI Settings beside it: the top row has no room for both labels and Share
            (sweep 2026-11-21: they overlapped). Not drawn where no agent can connect (signed out, Offline). */}
        {rights.askOff !== null ? null : (
          <Button
            variant="secondary"
            size="xs"
            onClick={connect}
            aria-label="Connect an Agent"
            className="cursor-pointer"
          >
            <AgentIcon />
            <span className="phone:sr-only">Connect an Agent</span>
          </Button>
        )}
        {offline || !aiEnabled ? null : <AiSettingsButton />}
      </KnowledgeViewHeader>
      <div className="min-h-0 flex-1 overflow-y-auto" data-insights="">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 sm:py-6">
          {offline ? (
            <EmptyState
              icon={<InsightsViewIcon />}
              title="No Insights in an Offline Knowledgebase"
              description="This knowledgebase is kept in this browser, where no agent can reach it and nothing is counted. Its pages and search work as they are."
            />
          ) : state.status === 'loading' ? (
            <DashboardLoading topic={topic} />
          ) : !overview ? (
            <Callout
              tone="error"
              size="md"
              role="alert"
              title="Insights Could Not Be Read"
              action={{ label: 'Try Again', onSelect: refresh }}
            >
              Check your connection.
            </Callout>
          ) : (
            <>
              {failure ? (
                <div ref={failureRef} className="scroll-mt-4">
                  <Callout tone="error" size="md" role="alert">
                    {failure}
                  </Callout>
                </div>
              ) : null}
              <InsightsDashboard
                overview={overview}
                documentId={documentId}
                rights={rights}
                busy={busy}
                refused={refused}
                drafting={drafting}
                canEmailOwners={canEmailOwners}
                now={now}
                connectingLikely={likely.connecting}
                actions={{
                  ...(likely.canConnect
                    ? {
                        connectLikely: (item: KnowledgeLikelySource) =>
                          void likely.connect(item).then(refresh),
                      }
                    : {}),
                  openPage,
                  openComment: (thread) =>
                    openPagePart(thread.tab, pageThreadSelector(thread.id), showPagePart),
                  openApproval: (tab) => openPagePart(tab, APPROVAL_PILL_SELECTOR, pressPagePart),
                  connect,
                  openAiSettings: openAiSettingsFrom,
                  setPeriod,
                  dismissConflict: (id) => {
                    if (!rights.resolve) return;
                    track('UI', 'Used', 'ConflictDismissed');
                    void run(
                      id,
                      () => apiDismissKnowledgeConflict(who, documentId, id),
                      (err) => overviewFailureText(err, 'dismiss-conflict'),
                    );
                  },
                  askOwners: (id) =>
                    emailOwners('ask', `ask:${id}`, () =>
                      apiAskConflictOwners(who, documentId, id),
                    ),
                  draft: (question) =>
                    void draft(question.question).then((made) => {
                      if (made) refresh();
                    }),
                  dismissQuestion: (key) => {
                    if (!rights.resolve) return;
                    track('UI', 'Used', 'QuestionDismissed');
                    void run(
                      key,
                      () => apiDismissKnowledgeQuestion(who, documentId, key),
                      (err) => overviewFailureText(err, 'dismiss-question'),
                    );
                  },
                  accept: (suggestion) => {
                    if (!rights.acceptSuggestions) return;
                    track('UI', 'Used', 'SuggestionAccepted');
                    decideSuggestion('accept', suggestion, () =>
                      apiAcceptKnowledgeSuggestion(who, documentId, suggestion.id),
                    );
                  },
                  dismissSuggestion: (suggestion) => {
                    if (!rights.acceptSuggestions) return;
                    track('UI', 'Used', 'SuggestionDismissed');
                    decideSuggestion('dismiss', suggestion, () =>
                      apiDismissKnowledgeSuggestion(who, documentId, suggestion.id),
                    );
                  },
                  remindOwners: () =>
                    emailOwners('remind', 'remind-owners', () => apiRemindOwners(who, documentId)),
                  addContext: () => setAdding(true),
                  removeContext: (tab) => {
                    if (!rights.context) return;
                    track('UI', 'Removed', 'ContextPage');
                    void setContext(tab, false);
                  },
                }}
              />
            </>
          )}
        </div>
      </div>
      {adding && rights.context ? (
        <PagePickerDialog
          title="Add a Page to Always in Context"
          about="Every agent is handed this page first. One over the budget is refused."
          confirmLabel="Add to Context"
          pages={pages}
          disabledReason={(page) => (inContext.has(page.id) ? 'Already In' : undefined)}
          help="aiContext"
          onClose={() => setAdding(false)}
          onPick={(tab) => {
            setAdding(false);
            track('UI', 'Added', 'ContextPage');
            void setContext(tab, true);
          }}
        />
      ) : null}
    </>
  );
}
