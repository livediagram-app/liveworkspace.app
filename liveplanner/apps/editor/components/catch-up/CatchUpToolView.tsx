'use client';

// Catch Up inside Tools (docs/specs/026-plan/catch-up.md; blueprint catch-up.md C4): the Since picker, the summary line
// with Mark All Seen, the optional AI summary, then the cards others changed, grouped. Everyone who can see the plan
// uses it: it only reads, and the last visit lives on this device.
import { useEffect, useMemo, useState } from 'react';
import { Button, CompactEmptyState, SegmentedToggle, lucideGlyph } from '@liveworkspace/ui';
import { lucideCircleCheck, lucideCloudUpload } from '@liveworkspace/icons/lucide';
import type { ToolViewContext } from '@liveworkspace/workbench/components/chrome/ChromeToolsMenu';
import {
  boardSetupsOfTab,
  catchUpSince,
  type CatchUpSinceChoice,
  type StatusPhase,
} from '@liveplanner/items';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { usePlan } from '@/components/plan/PlanContext';
import type { ActivityContext } from '@/components/plan/threads/activity-words';
import { track } from '@/lib/telemetry';
import { markAllSeen, useLastVisit } from './catch-up-visit';
import { catchUpLine } from './catch-up-words';
import { CatchUpGroups } from './CatchUpGroups';
import { CatchUpAiSummary } from './CatchUpAiSummary';
import { useCatchUp } from './useCatchUp';

const DoneIcon = lucideGlyph(lucideCircleCheck, 18);
const OfflineIcon = lucideGlyph(lucideCloudUpload, 18);

const SINCE_OPTIONS: { value: CatchUpSinceChoice; label: string; description: string }[] = [
  {
    value: 'last-visit',
    label: 'Last Visit',
    description: 'Since you last closed this plan here.',
  },
  { value: 'yesterday', label: 'Yesterday', description: 'From the start of yesterday.' },
  { value: 'week', label: 'Last 7 Days', description: 'The last seven days.' },
];

export function CatchUpToolView({ tools }: { tools?: ToolViewContext }) {
  const ctx = useEditorContext();
  const plan = usePlan();
  const personId = plan?.self?.id ?? null;
  const planId = plan?.itemsScope?.projectId ?? null;
  const lastVisit = useLastVisit(personId, planId);
  const [choice, setChoice] = useState<CatchUpSinceChoice>('last-visit');
  const [now, setNow] = useState(() => Date.now());
  const [announce, setAnnounce] = useState('');

  useEffect(() => {
    track('UI', 'Opened', 'CatchUp');
  }, []);

  const range = catchUpSince(choice, lastVisit, Math.max(now, lastVisit ?? 0));
  const at = Math.max(now, lastVisit ?? 0);
  const state = useCatchUp({
    plan,
    tabs: ctx.tabs,
    threads: ctx.cardThreads?.threads,
    since: range.since,
    now: at,
  });

  // The words a row's note says a change in: every board's column names, the phases the plan views read.
  const tabs = ctx.tabs;
  const words = useMemo<ActivityContext | null>(() => {
    if (!plan) return null;
    const names = new Map<string, string>(plan.statusNames);
    for (const t of tabs ?? [])
      for (const b of boardSetupsOfTab(t.elements))
        for (const c of b.setup.columns) if (!names.has(c.status)) names.set(c.status, c.name);
    const phases: ReadonlyMap<string, StatusPhase> = plan.statusPhases;
    return {
      statusNames: names,
      statusPhases: phases,
      types: plan.types,
      type: undefined,
      items: plan.items,
    };
  }, [plan, tabs]);

  const pick = (next: CatchUpSinceChoice) => {
    setChoice(next);
    setNow(Date.now());
  };
  const seen = () => {
    if (!personId || !planId) return;
    markAllSeen(personId, planId);
    track('Plan', 'Used', 'CatchUpSeen');
    setChoice('last-visit');
    setNow(Date.now());
    setAnnounce('All caught up');
  };
  const open = (itemId: string) => {
    // On a phone the drawer covers the card's panel, so Tools closes first.
    if (tools?.sheet) tools.close();
    plan?.openItem(itemId);
  };

  if (state.status === 'offline')
    return (
      <div className="px-4 pb-5 pt-3" data-catch-up-tool="">
        <CompactEmptyState
          icon={<OfflineIcon />}
          title="Catch Up Needs a Cloud Plan"
          description="Catch Up reads the plan's history, which plans kept Offline don't keep."
        />
      </div>
    );

  const ready = state.status === 'ready' ? state : null;
  const nothing = !!ready && ready.catchUp.cards === 0 && ready.catchUp.counts.comments === 0;
  const line = ready
    ? catchUpLine({
        catchUp: ready.catchUp,
        since: range.since,
        now: at,
        week: choice === 'week',
        first: range.first,
        clamped: range.clamped,
      })
    : '';

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-catch-up-tool="">
      <div className="flex flex-col gap-3 px-4 pt-3">
        <SegmentedToggle label="Since" value={choice} onChange={pick} options={SINCE_OPTIONS} />
        <div
          className="flex min-h-[2.25rem] items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 dark:bg-white/[0.04]"
          aria-busy={!ready || undefined}
        >
          <p
            role="status"
            className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-slate-800 dark:text-slate-100"
          >
            {ready ? line : state.status === 'error' ? "Couldn't load the changes." : ''}
            {!ready && state.status !== 'error' ? (
              <span className="block h-3.5 w-3/4 animate-pulse rounded bg-slate-200 motion-reduce:animate-none dark:bg-slate-700" />
            ) : null}
          </p>
          {choice === 'last-visit' && ready && !nothing && personId ? (
            <Button variant="ghost" size="xs" onClick={seen} className="shrink-0">
              Mark All Seen
            </Button>
          ) : null}
          {state.status === 'error' ? (
            <Button variant="secondary" size="xs" onClick={state.retry} className="shrink-0">
              Try Again
            </Button>
          ) : null}
        </div>
        <span className="sr-only" aria-live="polite">
          {announce}
        </span>
        {ready?.truncated ? (
          <p className="text-[12px] text-slate-500 dark:text-slate-400">
            Showing the newest changes.
          </p>
        ) : null}
        {ready && !nothing && plan?.itemsScope ? (
          <CatchUpAiSummary
            scope={plan.itemsScope}
            catchUp={ready.catchUp}
            signedIn={!!ctx.accountUserId}
            key={range.since}
          />
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-3">
        {!ready ? (
          state.status === 'error' ? null : (
            <div aria-hidden className="flex flex-col gap-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-12 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none dark:bg-white/[0.05]"
                />
              ))}
            </div>
          )
        ) : nothing ? (
          <CompactEmptyState
            icon={<DoneIcon />}
            title="All Caught Up"
            description="Changes others make to this plan show here."
          />
        ) : words && plan ? (
          <CatchUpGroups
            catchUp={ready.catchUp}
            items={plan.items}
            types={plan.types}
            words={words}
            now={at}
            onOpen={open}
          />
        ) : null}
      </div>
    </div>
  );
}
