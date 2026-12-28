'use client';

// A topic's page on Insights (docs/specs/030-knowledgebase/insights.md "A topic's page"): every card of the topic
// whole, with all its rows and actions. The page's name and its way back to the dashboard are the header's
// (InsightsView, Work Tracker 1543), so the cards start at the top. Needs Attention's page leads with its figure tiles,
// then a container a kind (Work Tracker 1703); the others lay their cards in two columns from a laptop's width.
import { NOT_READ_DAYS } from '@liveknowledge/knowledge';
import { forwardRef, type ReactNode } from 'react';
import type { KnowledgeAiEditing, KnowledgeOverviewResponse } from '@liveknowledge/api-schema';
import type { AskRights } from '@/lib/knowledge-ask/ask-rights';
import type { SuggestionRefusal } from '@/lib/knowledge-ask/suggestions-api';
import { dashboardFigures, type AttentionFilter } from '@/lib/knowledge-ask/dashboard-figures';
import { insightsTopicLabel, type InsightsTopic } from '@/lib/knowledge-ask/insights-topic';
import { agentSample } from '@/lib/knowledge-ask/overview-words';
import { AgentsSection } from './AgentsSection';
import { AttentionTiles } from './FigureTiles';
import { AgentSampleCard, ContextSection, HealthSection } from './HealthAndContext';
import { BestHealthCard } from './BestHealthCard';
import { MostFollowedCard, MostLikedCard } from './PageFavourCards';
import type { DashboardActions } from './InsightsDashboard';
import { MostReadCard } from './MostReadCard';
import { NeedsAttention } from './NeedsAttention';
import { NotReadCard } from './NotReadCard';
import { ReadsTrendCard } from './ReadsTrendCard';
import { EditsTrendCard } from './EditsTrendCard';
import { OneWriterCard, TopContributorsCard } from './WritersCards';
import { RequiredReadingCard } from './RequiredReadingCard';

// One column of cards: a stack of its own, so a card's height never moves a card in the other.
const COLUMN = 'flex min-w-0 flex-col gap-4 sm:gap-5';

function Columns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:gap-5 lg:grid lg:grid-cols-2 lg:items-start">
      <div className={COLUMN}>{left}</div>
      <div className={COLUMN}>{right}</div>
    </div>
  );
}

type TopicPageProps = {
  topic: InsightsTopic;
  show: AttentionFilter;
  onShow: (show: AttentionFilter) => void;
  overview: KnowledgeOverviewResponse;
  rights: AskRights;
  // The knowledgebase's AI Editing, live; the overview's agents are already read through it.
  level: KnowledgeAiEditing;
  busy: ReadonlySet<string>;
  refused?: ReadonlyMap<string, SuggestionRefusal> | undefined;
  drafting: string | null;
  canEmailOwners: boolean;
  now: number;
  actions: DashboardActions;
  connectingLikely: string | null;
};

export const InsightsTopicPage = forwardRef<HTMLDivElement, TopicPageProps>(
  function InsightsTopicPage(props, ref) {
    const label = insightsTopicLabel(props.topic);
    return (
      <div
        ref={ref}
        role="region"
        aria-label={`Insights, ${label}`}
        tabIndex={-1}
        data-insights-topic={props.topic}
        className="flex flex-col gap-4 outline-none sm:gap-5"
      >
        <TopicCards {...props} />
      </div>
    );
  },
);

function TopicCards({
  topic,
  show,
  onShow,
  overview,
  rights,
  level,
  busy,
  refused,
  drafting,
  canEmailOwners,
  now,
  actions,
  connectingLikely,
}: TopicPageProps) {
  if (topic === 'attention')
    return (
      <>
        <AttentionTiles overview={overview} onShow={onShow} />
        <NeedsAttention
          overview={overview}
          show={show}
          onShow={onShow}
          canResolve={rights.resolve}
          canAcceptSuggestions={rights.acceptSuggestions}
          canDraft={rights.makePages}
          canManageAi={rights.manageAi}
          canAskOwners={canEmailOwners}
          busy={busy}
          refused={refused}
          drafting={drafting}
          now={now}
          onOpenPage={actions.openPage}
          onDismissConflict={actions.dismissConflict}
          onAskOwners={actions.askOwners}
          onDraft={actions.draft}
          onDismissQuestion={actions.dismissQuestion}
          onConnectLikely={actions.connectLikely}
          connectingLikely={connectingLikely}
          onAccept={actions.accept}
          onDismissSuggestion={actions.dismissSuggestion}
          onOpenAiSettings={actions.openAiSettings}
          onOpenComment={actions.openComment}
          onOpenApproval={actions.openApproval}
        />
      </>
    );
  if (topic === 'health')
    return (
      <Columns
        left={
          <HealthSection
            health={overview.health}
            lowHealth={overview.lowHealth}
            onOpenPage={actions.openPage}
            canRemind={canEmailOwners}
            remindedAt={overview.reviewEmails.remindedAt}
            reminding={busy.has('remind-owners')}
            now={now}
            onRemind={actions.remindOwners}
            verificationOn={overview.reviewEvery !== 'never'}
          />
        }
        right={
          // Each absent from an older api: not drawn.
          <>
            {overview.bestHealth ? (
              <BestHealthCard
                pages={overview.bestHealth}
                total={overview.health.total}
                onOpenPage={actions.openPage}
              />
            ) : null}
            {overview.notRead ? (
              <NotReadCard
                pages={overview.notRead.pages}
                total={overview.notRead.total}
                days={overview.notRead.days ?? NOT_READ_DAYS}
                now={now}
                onOpenPage={actions.openPage}
              />
            ) : null}
          </>
        }
      />
    );
  if (topic === 'reads')
    return (
      <>
        <ReadsTrendCard days={overview.reads.days} week={dashboardFigures(overview).readsWeek} />
        {/* Writing (Work Tracker 1699, 1700): each absent from an older api, not drawn. */}
        {overview.edits ? <EditsTrendCard edits={overview.edits} /> : null}
        {overview.writers || overview.oneWriter ? (
          <Columns
            left={
              overview.writers ? <TopContributorsCard writers={overview.writers} now={now} /> : null
            }
            right={
              overview.oneWriter ? (
                <OneWriterCard
                  pages={overview.oneWriter.pages}
                  now={now}
                  onOpenPage={actions.openPage}
                />
              ) : null
            }
          />
        ) : null}
        <Columns
          left={
            <>
              <MostReadCard
                pages={overview.reads.mostRead}
                onOpenPage={actions.openPage}
                history={overview.history}
                onPeriod={actions.setPeriod}
              />
              {/* Each absent from an older api: not drawn. */}
              {overview.mostFollowed ? (
                <MostFollowedCard pages={overview.mostFollowed} onOpenPage={actions.openPage} />
              ) : null}
            </>
          }
          right={
            <>
              {overview.mostLiked ? (
                <MostLikedCard pages={overview.mostLiked} onOpenPage={actions.openPage} />
              ) : null}
              {overview.requiredReading ? (
                <RequiredReadingCard
                  pages={overview.requiredReading}
                  onOpenPage={actions.openPage}
                />
              ) : null}
            </>
          }
        />
      </>
    );
  return (
    <Columns
      left={
        <AgentsSection
          agents={overview.agents}
          level={level}
          canChangeAiEditing={rights.manageAgents}
          canConnect={rights.askOff === null}
          now={now}
          onConnect={actions.connect}
          onOpenPage={actions.openPage}
        />
      }
      right={
        <>
          <ContextSection
            context={overview.context}
            canEdit={rights.context}
            busy={busy}
            onOpenPage={actions.openPage}
            onAdd={actions.addContext}
            onRemove={actions.removeContext}
          />
          <AgentSampleCard sample={agentSample(overview, now)} />
        </>
      }
    />
  );
}
