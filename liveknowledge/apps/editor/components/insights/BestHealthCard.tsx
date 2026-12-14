'use client';

// Pages With the Best Health (docs/specs/030-knowledgebase/insights.md "Knowledge Health", Work Tracker 1705): beside
// Knowledge Health on Page Health's page, the pages to copy or celebrate. Highest score first, never a page Pages With
// Low Health already names; each row its title, its owner and its score chip, opening the page. 5 show before Show
// All. Every role sees it; it changes nothing.
import type { KnowledgeBestHealthPage } from '@liveknowledge/api-schema';
import { CompactEmptyState } from '@liveknowledge/ui';
import { HEALTH_HEALTHY_MIN } from '@liveknowledge/knowledge';
import { HealthChip } from '@/components/knowledge/HealthChip';
import { BestHealthIcon } from './insights-icons';
import { INSIGHTS_MUTED, InsightsSection } from './InsightsSection';
import { useShowAll } from './useShowAll';

/** How many rows show before Show All. */
const BEST_HEALTH_CAP = 5;

const ROW =
  'group flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-micro hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 dark:hover:bg-slate-800/60';

export function BestHealthCard({
  pages,
  total,
  onOpenPage,
}: {
  pages: readonly KnowledgeBestHealthPage[];
  /** Every page of the knowledgebase: none at all is its own empty state. */
  total: number;
  onOpenPage: (tab: string) => void;
}) {
  const { shown, toggle } = useShowAll(pages, BEST_HEALTH_CAP);
  return (
    <InsightsSection
      id="ai-best-health"
      title="Pages With the Best Health"
      icon={<BestHealthIcon />}
      about="The pages people and agents can lean on most: worth copying when writing the rest."
      count={pages.length}
    >
      {pages.length === 0 ? (
        <CompactEmptyState
          icon={<BestHealthIcon />}
          title={total === 0 ? 'No Pages Yet' : 'No Healthy Pages Yet'}
          description={
            total === 0
              ? 'Once there are pages, the healthiest show here.'
              : `Every page is among those with low health. A page scoring ${HEALTH_HEALTHY_MIN} or more shows here.`
          }
        />
      ) : (
        <>
          <ol className="-mx-2 flex flex-col">
            {shown.map((page) => (
              <li key={page.tab} data-best-health-page={page.tab}>
                <button type="button" onClick={() => onOpenPage(page.tab)} className={ROW}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900 underline-offset-2 group-hover:underline dark:text-slate-100">
                      {page.title || 'Untitled Page'}
                    </span>
                    <span className={`block truncate text-xs ${INSIGHTS_MUTED}`}>
                      {page.owner ? `Owned by ${page.owner.name}` : 'No owner'}
                    </span>
                  </span>
                  <HealthChip score={page.score} label={page.label} />
                </button>
              </li>
            ))}
          </ol>
          {toggle}
        </>
      )}
    </InsightsSection>
  );
}
