# Forecast

liveplanner can say when work will be done from how the team really works, not from estimates. **Forecast** is a tool
in the footer's Tools, in **Organise** (liveworkspace's
[footer-tools-menu.md](../../../../liveworkspace/docs/specs/004-index/footer-tools-menu.md)), that runs a Monte Carlo
forecast from the plan's real weekly throughput: how many cards it finished each week, read from the same card
history the [flow charts](plan-views.md#flow-charts) read. Thomas, 2026-12-18 (Work Tracker 1931): built for his review,
to decide whether to keep it.

## Domain language

| Term               | Meaning                                                                                             | Not                  |
| ------------------ | --------------------------------------------------------------------------------------------------- | -------------------- |
| **forecast**       | The answer: when the cards in scope will likely be done, or how many will be by a date              | estimate, prediction |
| **scope**          | The cards a forecast covers: a board's open cards, the cards its filter shows, a card's children    | selection            |
| **history window** | The days of finished cards the forecast samples, ending today: 30, 90 (the default) or 180          | range                |
| **sample week**    | One whole Monday-started week of the window, and how many cards of the scope's types finished in it | sprint               |
| **run**            | One simulated future: sample weeks drawn at random, with replacement, until it ends                 | trial                |

## What it forecasts

- **Scope**, picked at the top of the tool:
  - **Board**: the open cards of a board, the ones in a column that does not count as done
    ([Done columns](plan-board.md#done-columns)), of the types the board shows, not archived or in the Trash. The board is
    picked from every board in the plan (All Cards and Archive boards left out), the open tab's first board first.
  - **Filter**: the open cards the board's filter shows ([The board's filter](board-widgets.md#the-boards-filter)): its
    words, field chips (label, type, assignee and any field), Only Mine and the widget presses, resolved for this viewer
    today. Offered only while the picked board has a filter.
  - **Project**: the open children of a card ([Children](item-types.md)), a card no board counts as done (not in a Done
    phase status). The cards offered are every live card with at least one child, Project cards first, then by number.
- **Remaining**: how many cards of the scope are open. None open: "Nothing left to forecast: no card here is still open." (a board with every card done, or with no cards yet)
- **The scope's types**: the card types of every card the scope holds, done or not (a board of Tasks and Bugs forecasts
  from Tasks and Bugs finished). Only finishes of those types count as throughput.

## The history

- **Finished** is exactly the flow charts' rule ([Flow charts](plan-views.md#flow-charts)): a move into a Done phase
  status from one outside it, each card counted once, at its last finish in the window, of the scope's types.
- **The window** is the last 30, 90 (the default) or 180 days ending today, picked in the tool's **History** select. It
  reads the plan's flow (`GET /projects/:id/flow`, the window as its range), as the flow charts do, so a Forecast beside
  them shares their read.
- **Sample weeks** are the window's whole Monday-started weeks: the week still running and a first week the window
  starts partway through are left out, so a short week never reads as a slow one.
- **Not enough history**: under **3 sample weeks with a finished card**, no forecast is shown. In its place a plain note:
  "Not enough finished work to forecast yet. Forecast needs at least 3 weeks with a finished card in the last 90 days;
  this plan has 1." with a line on what helps ("Finish cards by moving them into a done column, or pick a longer
  history."). Never a date from thin history.

## The answers

Two questions, one at a time, picked with a segmented switch: **When** and **How Many**.

- **When will it be done**: 10,000 runs, each drawing sample weeks until the remaining cards are finished; the week each
  run ends in is when it finished. The answer reads "**85% likely by 12 Feb**" (the strong line) and "50% likely by
  28 Jan", the day being the end of that week counted from today, in the person's own date style, as a card's dates read
  ([date-fields.md "Showing a date"](../004-interface-design/date-fields.md#showing-a-date)): "12 Feb" in the UK and
  "Feb 12" in the US, with the year when it is not this year ("3 Mar 2028", "Mar 3, 2028"). Every date Forecast writes
  (the answers, the chart's foot, its bars' names, the How Many line and the widget's summary) reads this way. A run that has not finished in 520 weeks (10 years) stops there; when more than 15% of
  runs stop there, the 85% line reads "More than 10 years at this pace".
- **The likelihood chart** under it: a bar for each week from today to the week 95% of runs had finished by, its height
  how likely the work is done by that week's end (0 to 100%), the 50% and 85% weeks marked by dashed lines named "50%"
  and "85%", the dates along the foot thinned to fit. Hovering or focusing a bar names its date and likelihood ("By
  12 Feb: 86% likely").
- **How many by a date**: a date picker (the next Friday four weeks out to start); the whole weeks from today to it are
  simulated 10,000 times, adding a sample week's finishes for each. The answer reads "**85% likely: at least 14 cards**"
  and "50% likely: at least 19 cards", never more than the remaining cards ("all 12"). A date under a week away reads
  "Pick a date at least a week away."
- **Seeded**: every run draws from one seeded generator, its seed made from the inputs (the sample weeks in order, the
  remaining count, the question and its weeks), so the same plan and the same inputs give the same answer every time and
  on every device; a card moving changes the inputs and so the answer.
- **Plain words**: under the answer, one quiet line says what it is from: "From 12 weeks of finished cards: 6 a week on
  average. A forecast, not a promise."

## Where it lives

- **Tools > Organise**, after the corner's tools and before History, its icon a chart with a trend line, named
  **Forecast** with the line "When the open cards will likely be done." It opens inside Tools as every tool does.
- **Who**: everyone who can see the plan, Viewers and link visitors included: it only reads (Thomas, 2026-12-18). It is
  offered wherever the plan's cards are loaded. Nothing is saved, but for **Add to Dashboard**.
- **Offline**: a plan kept Offline keeps no history, so the tool says "Forecast Needs a Cloud Plan" and "Forecast reads the
  plan's history, which plans kept Offline don't keep.", as a flow chart does. A failed read says "Couldn't Load History" with **Try Again**.
- **Nothing to answer**: Offline, or not enough history on a plan with no card in a done status yet (a new plan), the
  tool shows the message alone: no scope, History or When / How Many controls and no **Add to Dashboard**, since no
  choice could answer. The thin note then ends "Finish cards by moving them into a done column." With a done card
  somewhere, the controls stay, as a longer history or another scope may answer.
- **Loading**: the tool keeps its shape while the history loads (skeleton rows of the answer and the chart), never a
  spinner that changes its height.

## Add to Dashboard

- **Add to Dashboard**, at the tool's foot, for someone who may change the plan's tabs (an Editor; never a Participant,
  a Viewer or a link visitor, who see no button). It asks which Dashboard tab (each of the plan's Dashboard tabs by name,
  then **New Dashboard Tab**), then adds a **Forecast** plan view in a new full-width row at the dashboard's foot (a new
  Dashboard tab named "Forecast", after the open tab, for **New Dashboard Tab**), and says so in a toast with **Open**.
  A locked Dashboard tab, or one at its row limit, is not offered.
- **The widget** is a [plan view](plan-views.md#forecast) (`forecast`): it keeps the scope (`board` with the board's
  element id, `filter` with it, or `project` with the card's id), the question (When, or How Many with its date) and the
  history window, and works the answer out again whenever the cards move, as the flow charts read again.
- One step, undone as any tab change.

## Performance

- The scope is one pass over the plan's cards; the history one pass over the flow read's moves, both worked out again
  only when the cards or the read change. On a plan of 2,000 cards each takes under a few milliseconds.
- The 10,000 runs are worked through in slices of 1,000 that hand the browser back between them, so typing and dragging
  never wait on a forecast (no task over 50 ms). A run never passes 520 weeks, so the whole forecast is at most
  5.2 million draws, and an answer is kept per input, so the tool and its widget never run the same forecast twice.

## Accessibility

- The chart is one stop in the Tab order: **←** and **→** step from week to week, **Home** and **End** to the first and
  last, each announced ("By 12 Feb: 86% likely"). Its name says the answer, and a list of every week's date and
  likelihood sits under it for a screen reader, hidden from sight.
- The answers are text, never only in the chart.

## Telemetry

- Opening it sends `UI` · `Opened` · `Forecast`; a widget added `Plan` · `Created` · `ForecastWidget`.

## No AI

Nothing in Forecast uses AI: it is arithmetic on the plan's own history.
