# Forecast blueprint

Derived from [forecast.md](../forecast.md) and [plan-views.md "Forecast"](../plan-views.md#forecast).

## F1. Pure model (`packages/items/src/forecast.ts`, `forecast-scope.ts`, `forecast-runs.ts`)

- Constants (DEFAULTS D181 to D185): `FORECAST_WINDOWS = [30, 90, 180]`, `FORECAST_WINDOW_DEFAULT = 90`,
  `FORECAST_RUNS = 10_000`, `FORECAST_SLICE = 1_000` (runs per slice), `FORECAST_MIN_WEEKS = 3`,
  `FORECAST_WEEKS_MAX = 520`, `FORECAST_CHART_TOP = 0.95` (the chart's last bar).
- `forecastWindowOf(settings)`: the view's `rangeDays` when one of the windows, else 90.
- `forecastHistory(cards, phases, toDay, windowDays, types)`: `cycleTimesOf` over the window (`fromDay = toDay -
windowDays + 1`), then `throughputOf(…, 'week')`; the sample weeks are the `whole` periods' counts, oldest first.
  Answers `{ samples, weeks, weeksWithFinishes, enough }`, `enough` when `weeksWithFinishes >= FORECAST_MIN_WEEKS`.
- `forecastScope({ scope, boards, items, types, phases, quick, childIndex })` (`forecast-scope.ts`): answers
  `{ open, types, missing }`: the open cards (ids), the set of types the scope holds (done or not) and `missing:
'board' | 'project' | null` when the scope names a board or card no longer there.
  - `board` / `filter`: the board's cards as `projectBoard` scopes them (not trashed, not archived, of `boardAddTypes`
    when it names types, status one of its columns), open when its column is not a done column (`finishedStatuses`).
    `filter` keeps only `quickFilterMatches(quick)` and, with chips, `cardsMatchingFilters`.
  - `project`: `childrenOf(card, childIndexFor(items, types))`, live, open when its status phase is not `done`.
- `forecastSeed(parts: readonly number[])`: FNV-1a 32-bit over the numbers; `forecastRng(seed)`: mulberry32, answering
  floats in [0, 1). Same seed, same sequence.
- `forecastRuns` (`forecast-runs.ts`): a runner `{ step(count): boolean; result() }` made by `whenRunner(samples,
remaining, rng)` or `howManyRunner(samples, weeks, rng)`, so the editor slices the work and the result does not
  depend on the slicing.
  - When: each run adds `samples[floor(rng() * n)]` a week until the total reaches `remaining` or the week count
    reaches `FORECAST_WEEKS_MAX`; the run's weeks are counted in a histogram (`Uint32Array(FORECAST_WEEKS_MAX + 1)`).
    The result: `{ p50, p85, beyond, likelihood }`, `pN` the least week `w` whose cumulative share reaches N%
    (null when that share is only reached past the cap), `beyond` the share of runs that hit the cap, `likelihood`
    one entry per week from 1 to the week the cumulative share reaches `FORECAST_CHART_TOP` (or the cap), each
    `{ week, share }`.
  - How Many: each run sums `weeks` draws; totals sorted; `p85` the total at the 15th percentile, `p50` at the 50th
    (`percentileOf` nearest rank), each capped at `remaining`.
- `forecastWeeksTo(todayMs, byDay)`: whole weeks from today to a `YYYY-MM-DD` day (0 when under a week).

## F2. Settings and validation (`packages/items/src/plan-views.ts`, `packages/project/src/element-types.ts`)

- `'forecast'` joins `PLAN_VISUALISATIONS`, labelled **Forecast**; not in `PLAN_PALETTE_VISUALISATIONS` nor the slot
  picker's visualisations. `PlanViewRef.forecast?: ForecastSettings` (`{ scope: 'board' | 'filter' | 'project';
board?: string; project?: string; question?: 'when' | 'how-many'; by?: string }`), `rangeDays` reused.
- `isForecastSettings` refuses: an unknown key, a scope outside the three, `board` missing for board / filter or
  `project` missing for project (ids up to 64 characters), a question outside the two, `by` not `YYYY-MM-DD`.
  `isPlanViewSettings` checks it when present.

## F3. Editor

- `apps/editor/components/forecast/forecast-tools-item.tsx`: `ForecastToolsPublisher`, mounted beside `PlanAiToolsPublisher` in
  `CanvasChrome`, publishes `{ id: 'forecast', group: 'canvas', rank: 20, label: 'Forecast', view }` through
  `usePublishToolsItems('forecast', …)` while `usePlan()` holds a plan. The view loads lazily (`ToolSkeleton`).
- `ForecastToolView.tsx`: the scope picker (`SegmentedToggle` Board / Filter / Project, a `Select` of boards or
  cards), the History select, the When / How Many switch, `DateInput` for How Many, the answer, `ForecastChart`, the
  footnote and **Add to Dashboard** (`canEdit` only, `AddForecastToDashboard.tsx`, a `Select` of Dashboard tabs and a
  button). Telemetry `UI` · `Opened` · `Forecast` once per open.
- `useForecast.ts`: `useForecastBoards` (the boards of every tab, `boardSetupsOfTab`, the open tab's first) and
  `useForecast`, the tool's and the widget's one state: the scope (`forecastScope`) from `usePlan()`, the history from
  `usePlanFlow(itemsScope, window, flowVersionOf(items))`, then the run. `ForecastAnswerBody.tsx` draws every state.
- `useForecastRun.ts`: the answer for inputs, kept in a module cache keyed by the seed (32 entries, oldest dropped),
  worked in `FORECAST_SLICE` slices with a `setTimeout(0)` yield between, abandoned when the inputs change.
- `forecast-words.ts`: `forecastDayLabel(day, todayDay)` names every date Forecast writes through `dayLabel` from
  `@liveplanner/items` (the viewer's locale, one cached formatter per style): `short` this year, `medium` with the year
  otherwise. The answers, `likelihoodLabel`, the chart's foot and the widget's summary all go through it.
- `ForecastChart.tsx`: an svg of bars (hidden from a screen reader) inside a focusable group named by the answer, with
  arrow keys, a polite live region and an `sr-only` list of every week.
- `apps/editor/components/plan/views/ForecastView.tsx`: the widget, reading its settings, the same inputs, run and chart, in
  `ViewFrame`.
- `PlanTabActions.addViewToDashboard(planView, tabId | null, name)`: one commit adding a plan-view element and a new
  full-width row at the foot of the Dashboard tab `tabId` (refused when locked or at `DASHBOARD_ROWS_MAX`), or a new
  Dashboard tab after the open one; answers the tab id or null. Telemetry `Plan` · `Created` · `ForecastWidget`.

## F4. Tests

- `forecast.test.ts`: windows, whole weeks only, finished rule and types, `enough` at 3, seed stability, When and How
  Many percentiles on fixed samples, the cap and `beyond`, slicing gives the same result, a CPU budget for one slice and
  for 10,000 runs at the cap.
- `forecast-scope.test.ts`: board, filter, project, missing, done columns, types.
- `plan-views` validation of `forecast`.
- Editor: the tool's states (loading, Offline, not enough history, nothing left, an answer), the scope picker, Viewer
  sees no Add to Dashboard, the chart's keys, the widget, `addViewToDashboard`.
