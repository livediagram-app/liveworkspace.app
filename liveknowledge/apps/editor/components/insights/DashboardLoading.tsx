// Insights while its read is out (docs/specs/030-knowledgebase/blueprints/insights-ui.md "States"): the
// dashboard's own shape, a tile a topic, in quiet placeholders, so nothing jumps when it lands. Needs Attention's page
// draws its own: the three 214px figure tiles (the five-count strip on a phone) over its first containers.
import type { InsightsTopic } from '@/lib/knowledge-ask/insights-topic';

const BLOCK =
  'rounded-2xl border border-slate-200 bg-white motion-safe:animate-pulse dark:border-slate-800 dark:bg-slate-900';
const BONE = 'block rounded-md bg-slate-100 dark:bg-slate-800';

function TilePlaceholder() {
  return (
    <div className={`flex min-h-[214px] flex-col gap-1.5 p-3.5 ${BLOCK}`}>
      <span className={`${BONE} h-2.5 w-[45%]`} />
      <span className={`${BONE} mt-2.5 h-[22px] w-[30%]`} />
      <span className="mt-auto flex flex-col gap-2.5 pt-3">
        {[0, 1, 2].map((at) => (
          <span key={at} className="flex items-center gap-2.5">
            <span className={`${BONE} h-2 w-[70%]`} />
            <span className={`${BONE} h-2 w-[18%]`} />
          </span>
        ))}
      </span>
    </div>
  );
}

export function DashboardLoading({ topic = null }: { topic?: InsightsTopic | null }) {
  if (topic === 'attention')
    return (
      <div
        role="status"
        aria-label="Loading Insights"
        data-loading-attention=""
        className="flex flex-col gap-4 sm:gap-5"
      >
        <div className="grid grid-cols-3 gap-2 sm:hidden">
          {[0, 1, 2, 3, 4].map((at) => (
            <div
              key={at}
              className="h-[58px] rounded-xl border border-slate-200 bg-slate-50 motion-safe:animate-pulse dark:border-slate-700 dark:bg-slate-800/60"
            />
          ))}
        </div>
        <div className="hidden grid-cols-3 gap-3 sm:grid">
          {[0, 1, 2].map((at) => (
            <TilePlaceholder key={at} />
          ))}
        </div>
        {[0, 1].map((at) => (
          <div key={at} className={`flex flex-col gap-3 p-4 sm:p-5 ${BLOCK}`}>
            <span className={`${BONE} h-8 w-48`} />
            <span className={`${BONE} h-3 w-[55%]`} />
            <span className={`${BONE} h-2.5 w-[85%]`} />
          </div>
        ))}
      </div>
    );
  return (
    <div role="status" aria-label="Loading Insights" className="grid gap-4 sm:gap-5 lg:grid-cols-2">
      {[0, 1, 2, 3].map((at) => (
        <div key={at} className={`h-72 ${BLOCK}`} />
      ))}
    </div>
  );
}
