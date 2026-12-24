'use client';

// Forecast inside Tools (docs/specs/026-plan/forecast.md; blueprint forecast.md F3): what to forecast (a board's open
// cards, its filter's, or a card's children), the history window, When or How Many, the answer in words with its
// likelihood chart, the footnote, and for an Editor Add to Dashboard at the foot. Everyone who can see the plan uses
// it: it only reads, and nothing is saved but a widget added.
import { useEffect, useMemo, useState } from 'react';
import { DateInput, SegmentedToggle, Select } from '@liveworkspace/ui';
import {
  FORECAST_WINDOWS,
  forecastProjects,
  itemStatus,
  itemTitle,
  todayNumber,
  type ForecastQuestion,
  type ForecastScopeKind,
  type ForecastSettings,
  type ForecastWindow,
} from '@liveplanner/items';
import { useEditorContext } from '@/app/project/[id]/EditorContext';
import { usePlan } from '@/components/plan/PlanContext';
import { track } from '@/lib/telemetry';
import { useForecast, useForecastBoards } from './useForecast';
import { ForecastAnswerBody } from './ForecastAnswerBody';
import { AddForecastToDashboard } from './AddForecastToDashboard';
import { dayIso, defaultByDay } from './forecast-words';

const LABEL = 'text-[12px] font-medium text-slate-600 dark:text-slate-300';

export function ForecastToolView() {
  const ctx = useEditorContext();
  const plan = usePlan();
  const boards = useForecastBoards(ctx.tabs, ctx.activeTab?.id);
  const items = plan?.items;
  const types = plan?.types;
  const projects = useMemo(
    () => (items && types ? forecastProjects(items, types) : []),
    [items, types],
  );
  const [boardId, setBoardId] = useState<string | undefined>(boards[0]?.elementId);
  const [projectId, setProjectId] = useState<string | undefined>(projects[0]?.id);
  const [picked, setPicked] = useState<ForecastScopeKind>(boards.length ? 'board' : 'project');
  const [windowDays, setWindowDays] = useState<ForecastWindow>(90);
  const [question, setQuestion] = useState<ForecastQuestion>('when');
  const [by, setBy] = useState(() => dayIso(defaultByDay(todayNumber(new Date()))));

  useEffect(() => {
    track('UI', 'Opened', 'Forecast');
  }, []);

  // A board or card that has gone falls back to the first left.
  const board = boards.find((b) => b.elementId === boardId) ?? boards[0];
  const project = projects.find((p) => p.id === projectId) ?? projects[0];
  const hasFilter = !!board?.setup.filter;
  // Filter only while the board has one; Board or Project only while there is one.
  const scope: ForecastScopeKind =
    picked === 'filter' && !hasFilter
      ? 'board'
      : picked === 'project' && !project
        ? 'board'
        : picked;
  const settings = useMemo<ForecastSettings>(
    () =>
      scope === 'project'
        ? {
            scope,
            project: project?.id ?? '',
            question,
            ...(question === 'how-many' ? { by } : {}),
          }
        : {
            scope,
            board: board?.elementId ?? '',
            question,
            ...(question === 'how-many' ? { by } : {}),
          },
    [scope, project?.id, board?.elementId, question, by],
  );
  const state = useForecast({ plan, boards, settings, windowDays });
  const nothing = boards.length === 0 && projects.length === 0;
  // Any card in a done status: with none, no history window or scope could answer, so a thin note stands alone.
  const phases = plan?.statusPhases;
  const anyDone = useMemo(() => {
    if (!items || !phases) return false;
    for (const it of items.values()) {
      const status = itemStatus(it);
      if (status !== undefined && phases.get(status) === 'done') return true;
    }
    return false;
  }, [items, phases]);
  // Nothing can be answered (an Offline plan, a plan with no finished card): the message alone, no controls
  // (Work Tracker 1931 browser check).
  const alone = nothing || state.status === 'offline' || (state.status === 'thin' && !anyDone);

  const scopeOptions = [
    ...(boards.length
      ? [{ value: 'board' as const, label: 'Board', description: 'The open cards on a board.' }]
      : []),
    ...(hasFilter
      ? [
          {
            value: 'filter' as const,
            label: 'Filter',
            description: 'The open cards the board’s filter shows.',
          },
        ]
      : []),
    ...(projects.length
      ? [
          {
            value: 'project' as const,
            label: 'Project',
            description: 'The open children of a card.',
          },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-forecast-tool="">
      <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
        {alone ? null : (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex min-w-0 flex-col gap-1">
                <span className={LABEL}>Forecast</span>
                <SegmentedToggle
                  label="What to forecast"
                  value={scope}
                  onChange={setPicked}
                  options={scopeOptions}
                />
              </div>
              <label className="ml-auto flex flex-col gap-1">
                <span className={LABEL}>History</span>
                <Select
                  value={String(windowDays)}
                  onChange={(e) => setWindowDays(Number(e.target.value) as ForecastWindow)}
                  aria-label="History window"
                >
                  {FORECAST_WINDOWS.map((d) => (
                    <option key={d} value={d}>
                      Last {d} Days
                    </option>
                  ))}
                </Select>
              </label>
            </div>
            {scope === 'project' ? (
              <Select
                className="w-full"
                selectClassName="w-full"
                value={project?.id ?? ''}
                onChange={(e) => setProjectId(e.target.value)}
                aria-label="Card whose children to forecast"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {itemTitle(p) || 'Untitled card'} (#{p.key})
                  </option>
                ))}
              </Select>
            ) : (
              <Select
                className="w-full"
                selectClassName="w-full"
                value={board?.elementId ?? ''}
                onChange={(e) => setBoardId(e.target.value)}
                aria-label="Board to forecast"
              >
                {boards.map((b) => (
                  <option key={b.elementId} value={b.elementId}>
                    {b.setup.title.trim() || 'Board'}
                  </option>
                ))}
              </Select>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedToggle
                label="Question"
                value={question}
                onChange={setQuestion}
                options={[
                  {
                    value: 'when',
                    label: 'When',
                    description: 'When the open cards will likely be done.',
                  },
                  {
                    value: 'how-many',
                    label: 'How Many',
                    description: 'How many cards will likely be done by a date.',
                  },
                ]}
              />
              {question === 'how-many' ? (
                // Not a label: the date box's line saying why it can't be empty sits under it.
                <div className="ml-auto flex items-center gap-2">
                  <span className={LABEL}>By</span>
                  <DateInput
                    value={by}
                    onCommit={(day) => {
                      if (day) setBy(day);
                    }}
                    aria-label="Forecast up to"
                    clearable={false}
                    requiredReason="How Many counts the cards done by a day, so it needs one. Pick another day."
                    compact
                  />
                </div>
              ) : null}
            </div>
          </>
        )}
        <ForecastAnswerBody
          state={state}
          nothing={nothing}
          alone={alone}
          windowDays={windowDays}
          by={by}
          width={392}
        />
      </div>
      {plan?.canEdit && !alone ? (
        <AddForecastToDashboard settings={settings} windowDays={windowDays} />
      ) : null}
    </div>
  );
}
