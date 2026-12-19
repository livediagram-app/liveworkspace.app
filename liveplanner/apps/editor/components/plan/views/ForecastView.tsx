'use client';

// The Forecast widget (docs/specs/026-plan/plan-views.md "Forecast"; blueprint forecast.md F3): the Forecast tool's
// answer kept on a Dashboard tab, its scope, question and history window its own settings, worked out again whenever
// the cards move. Headed "Forecast · Last 90 Days", counting the open cards; the answer as its summary line, and the
// likelihood chart under it where there is room. Every state is the tool's.
import { Button, CompactEmptyState, lucideGlyph } from '@liveplanner/ui';
import { lucideChartLine } from '@liveworkspace/icons/lucide';
import {
  PLAN_VISUALISATION_LABELS,
  dayNumber,
  forecastWindowOf,
  type ForecastSettings,
} from '@liveplanner/items';
import { plural } from '@liveplanner/project';
import { PHASE_COLOURS } from '@liveplanner/plan-art';
import { useOptionalEditorContext } from '@/app/project/[id]/EditorContext';
import { useForecast, useForecastBoards } from '@/components/forecast/useForecast';
import { forecastStateWords } from '@/components/forecast/ForecastAnswerBody';
import { ForecastChart } from '@/components/forecast/ForecastChart';
import { forecastDayLabel, howManyWords, whenWords } from '@/components/forecast/forecast-words';
import { ViewFrame } from './view-frame';
import type { PlanViewProps } from './PlanViewView';

const Glyph = lucideGlyph(lucideChartLine, 18);
// The frame's header and border, and the summary line, taken from the element's size to leave the chart.
const HEADER_PX = 41;
const SUMMARY_PX = 30;
// Under this the summary line shows alone.
const CHART_MIN = { width: 200, height: 110 };
const NO_SETTINGS: ForecastSettings = { scope: 'board', board: '' };

export function ForecastView({
  plan,
  palette,
  fontFamily,
  width,
  height,
  settings,
}: PlanViewProps) {
  const ctx = useOptionalEditorContext();
  const boards = useForecastBoards(ctx?.tabs);
  const windowDays = forecastWindowOf(settings);
  const own = settings.forecast ?? NO_SETTINGS;
  const state = useForecast({ plan, boards, settings: own, windowDays });
  const ink = { text: palette.text, muted: palette.muted };
  const words = forecastStateWords(state, windowDays);
  const title = `${PLAN_VISUALISATION_LABELS.forecast} · Last ${windowDays} Days`;
  const open = 'open' in state ? state.open : undefined;
  const frameState =
    state.status === 'loading' || state.status === 'running'
      ? 'loading'
      : state.status === 'ready'
        ? 'ready'
        : 'empty';
  const empty =
    state.status === 'error' ? (
      <CompactEmptyState
        size="small"
        ink={ink}
        icon={<Glyph />}
        title={words!.title}
        description={words!.line}
        action={
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              state.retry();
            }}
          >
            Try Again
          </Button>
        }
      />
    ) : words ? (
      <CompactEmptyState
        size="small"
        ink={ink}
        icon={<Glyph />}
        title={words.title}
        {...(words.line ? { description: words.line } : {})}
      />
    ) : (
      ''
    );
  const bodyW = width - 2;
  const chartH = height - HEADER_PX - SUMMARY_PX - 24;
  let summary = '';
  let chart = null;
  if (state.status === 'ready') {
    const { answer, todayDay } = state;
    const byDay = own.by ? dayNumber(own.by) : undefined;
    const said =
      answer.kind === 'when'
        ? whenWords(answer, todayDay)
        : howManyWords(
            answer,
            state.open,
            byDay === undefined ? '' : forecastDayLabel(byDay, todayDay),
          );
    summary = said.short;
    if (
      answer.kind === 'when' &&
      answer.likelihood.length &&
      bodyW >= CHART_MIN.width &&
      chartH >= CHART_MIN.height
    )
      chart = (
        <ForecastChart
          likelihood={answer.likelihood}
          p50={answer.p50}
          p85={answer.p85}
          todayDay={todayDay}
          width={bodyW - 16}
          height={chartH}
          summary={`${said.strong}. ${said.soft}.`}
          colours={{
            bar: PHASE_COLOURS.doing,
            text: palette.text,
            muted: palette.muted,
            grid: palette.border,
          }}
        />
      );
  }
  return (
    <ViewFrame
      title={title}
      {...(open !== undefined ? { count: open, countLabel: plural(open, 'open card') } : {})}
      palette={palette}
      fontFamily={fontFamily}
      state={frameState}
      empty={empty}
      loadingText="Working out the forecast…"
    >
      <div className="absolute inset-0 flex flex-col">
        <div
          className={`flex shrink-0 items-center px-3 text-[12px] ${chart ? '' : 'flex-1 justify-center text-center'}`}
          style={{ height: chart ? SUMMARY_PX : undefined, color: palette.text }}
        >
          <strong className="min-w-0 truncate font-semibold" data-forecast-summary="">
            {summary}
          </strong>
        </div>
        {chart ? <div className="min-h-0 flex-1 px-2">{chart}</div> : null}
      </div>
    </ViewFrame>
  );
}
