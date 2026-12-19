'use client';

// The tool's answer (docs/specs/026-plan/forecast.md "The answers", "Not enough history", "Where it lives"): every
// state in words, the answer with its likelihood chart for When, and the footnote. Keeps its shape while it loads.
import { Button, CompactEmptyState, lucideGlyph } from '@liveworkspace/ui';
import { lucideChartLine } from '@liveworkspace/icons/lucide';
import { dayNumber } from '@liveplanner/items';
import { plural } from '@liveplanner/project';
import type { ForecastState } from './useForecast';
import { ForecastChart } from './ForecastChart';
import {
  forecastDayLabel,
  historyNote,
  howManyWords,
  thinWords,
  whenWords,
} from './forecast-words';

const Glyph = lucideGlyph(lucideChartLine, 18);
const CHART_H = 132;
const PULSE = 'animate-pulse rounded bg-slate-200/80 dark:bg-slate-700/60';

// What the forecast says in a line, for a state that has no answer to give (the tool and the widget say the same).
export function forecastStateWords(
  state: ForecastState,
  windowDays: number,
  // No history picker beside it (a plan with no finished card yet): its thin note leaves out picking a longer one.
  noPicker = false,
): { title: string; line?: string } | null {
  switch (state.status) {
    case 'none':
      return { title: 'Open the plan to see the forecast.' };
    case 'offline':
      return {
        title: 'Forecast Needs a Cloud Plan',
        line: "Forecast reads the plan's history, which plans kept Offline don't keep.",
      };
    case 'error':
      return { title: 'Couldn’t Load History', line: 'Check your connection and try again.' };
    case 'missing':
      return {
        title:
          state.what === 'board' ? 'This forecast’s board is gone' : 'This forecast’s card is gone',
      };
    case 'done':
      return { title: 'Nothing left to forecast', line: 'No card here is still open.' };
    case 'thin': {
      const w = thinWords(windowDays, state.had);
      return {
        title: w.title,
        line: `${w.line} ${noPicker ? 'Finish cards by moving them into a done column.' : w.help}`,
      };
    }
    case 'too-soon':
      return { title: 'Pick a date at least a week away.' };
    default:
      return null;
  }
}

export function ForecastAnswerBody({
  state,
  nothing,
  windowDays,
  by,
  width,
  alone = false,
}: {
  state: ForecastState;
  // Shown with no controls around it: nothing can be answered here yet.
  alone?: boolean;
  // No board and no card with children in the plan.
  nothing: boolean;
  windowDays: number;
  by: string;
  width: number;
}) {
  if (nothing)
    return (
      <CompactEmptyState
        icon={<Glyph />}
        title="Nothing to forecast yet"
        description="Add a board, or give a card some children, and Forecast says when they will likely be done."
      />
    );
  if (state.status === 'loading' || state.status === 'running')
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Working out the forecast"
        className="flex flex-col gap-2"
      >
        <span className={`h-3 w-28 ${PULSE}`} />
        <span className={`h-6 w-56 ${PULSE}`} />
        <span className={`h-4 w-40 ${PULSE}`} />
        <span className={`mt-1 w-full ${PULSE}`} style={{ height: CHART_H }} />
        <span className={`h-3 w-64 ${PULSE}`} />
      </div>
    );
  const words = forecastStateWords(state, windowDays, alone);
  if (words || state.status !== 'ready')
    return (
      <CompactEmptyState
        role="status"
        icon={<Glyph />}
        title={words?.title ?? ''}
        {...(words?.line ? { description: words.line } : {})}
        {...(state.status === 'error'
          ? {
              action: (
                <Button type="button" variant="secondary" size="xs" onClick={state.retry}>
                  Try Again
                </Button>
              ),
            }
          : {})}
      />
    );
  const { answer, open, history, todayDay } = state;
  const byDay = dayNumber(by);
  const said =
    answer.kind === 'when'
      ? whenWords(answer, todayDay)
      : howManyWords(answer, open, byDay === undefined ? by : forecastDayLabel(byDay, todayDay));
  return (
    <div className="flex flex-col gap-1" data-forecast-answer="">
      <p className="text-[12px] text-slate-600 dark:text-slate-300">
        Forecasting {plural(open, 'open card')}
        {answer.kind === 'how-many' && byDay !== undefined
          ? ` by ${forecastDayLabel(byDay, todayDay)}`
          : ''}
      </p>
      <p
        role="status"
        className="text-[20px] font-semibold leading-tight text-slate-900 dark:text-white"
      >
        {said.strong}
      </p>
      <p className="text-[13px] text-slate-600 dark:text-slate-300">{said.soft}</p>
      {answer.kind === 'when' && answer.likelihood.length ? (
        <div className="mt-2">
          <ForecastChart
            likelihood={answer.likelihood}
            p50={answer.p50}
            p85={answer.p85}
            todayDay={todayDay}
            width={width}
            height={CHART_H}
            summary={`${said.strong}. ${said.soft}.`}
          />
        </div>
      ) : null}
      <p className="mt-1 text-[11.5px] leading-snug text-slate-500 dark:text-slate-400">
        {historyNote(history.samples)}
      </p>
    </div>
  );
}
