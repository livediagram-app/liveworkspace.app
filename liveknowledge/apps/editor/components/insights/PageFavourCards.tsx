'use client';

// Most Liked and Most Followed (docs/specs/030-knowledgebase/insights.md "The cards", Work Tracker 1702): on
// Reading's page beside Most Read, the pages people value and keep up with, which reads alone do not say. Most Liked
// counts emoji reactions made in 30 days, with each page's most used emoji; Most Followed counts the people following
// a page, either scope. A row opens its page. Every role sees them; they change nothing.
import type { KnowledgeFollowedPage, KnowledgeLikedPage } from '@liveknowledge/api-schema';
import { CompactEmptyState } from '@liveknowledge/ui';
import { FollowedIcon, LikedIcon } from './insights-icons';
import { INSIGHTS_MUTED, InsightsSection } from './InsightsSection';

const ROW =
  'group flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-micro hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 dark:hover:bg-slate-800/60';
const TITLE =
  'min-w-0 flex-1 truncate text-sm font-medium text-slate-900 underline-offset-2 group-hover:underline dark:text-slate-100';
const FIGURE = `shrink-0 text-xs tabular-nums ${INSIGHTS_MUTED}`;

const count = (n: number) => n.toLocaleString('en');
const plural = (n: number, one: string, many: string) => `${count(n)} ${n === 1 ? one : many}`;

export function MostLikedCard({
  pages,
  onOpenPage,
}: {
  pages: readonly KnowledgeLikedPage[];
  onOpenPage: (tab: string) => void;
}) {
  return (
    <InsightsSection
      id="ai-liked"
      title="Most Liked"
      icon={<LikedIcon />}
      about="The pages with the most reactions in the last 30 days, and the reaction used most."
    >
      {pages.length === 0 ? (
        <CompactEmptyState
          icon={<LikedIcon />}
          title="No Reactions Yet"
          description="A reaction at the foot of a page counts here: it shows which pages people value."
        />
      ) : (
        <ol className="-mx-2 flex flex-col">
          {pages.map((page) => (
            <li key={page.tab} data-most-liked={page.tab}>
              <button type="button" onClick={() => onOpenPage(page.tab)} className={ROW}>
                <span className={TITLE}>{page.title || 'Untitled Page'}</span>
                {/* The top emoji and its count, then every reaction: one spoken line. */}
                <span
                  className="flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  aria-hidden
                >
                  <span className="text-optical-centre">{page.emoji}</span>
                  <span className="text-optical-centre">{count(page.emojiCount)}</span>
                </span>
                <span className={FIGURE}>
                  <span aria-hidden>{plural(page.reactions, 'reaction', 'reactions')}</span>
                  <span className="sr-only">
                    {plural(page.reactions, 'reaction', 'reactions')}, {count(page.emojiCount)} of
                    them {page.emoji}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </InsightsSection>
  );
}

export function MostFollowedCard({
  pages,
  onOpenPage,
}: {
  pages: readonly KnowledgeFollowedPage[];
  onOpenPage: (tab: string) => void;
}) {
  return (
    <InsightsSection
      id="ai-followed"
      title="Most Followed"
      icon={<FollowedIcon />}
      about="The pages the most people follow, alone or with their subpages."
    >
      {pages.length === 0 ? (
        <CompactEmptyState
          icon={<FollowedIcon />}
          title="No Followers Yet"
          description="Follow on a page counts here: it shows which pages people keep up with."
        />
      ) : (
        <ol className="-mx-2 flex flex-col">
          {pages.map((page) => (
            <li key={page.tab} data-most-followed={page.tab}>
              <button type="button" onClick={() => onOpenPage(page.tab)} className={ROW}>
                <span className={TITLE}>{page.title || 'Untitled Page'}</span>
                <span className={FIGURE}>{plural(page.followers, 'follower', 'followers')}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </InsightsSection>
  );
}
