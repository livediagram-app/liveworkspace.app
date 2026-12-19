# Learn: blueprint

The engineering detail behind [learn.md](../learn.md).

## Files (`packages/workbench/src/components/tour/`)

- `learn-store.ts`: the module store. `LearnLesson` (the data an app hands over), `LEARN_LEVELS`, the sources
  (`publishLearnLessons(source, lessons | null)`, `useLearnLessons(source, lessons | null, { loading })`,
  `useLearnLessonsPublished()`, `useLearnLoading()`, and `learnLessons()` to read them outside render), whether Learn is
  open (`openLearn`, `closeLearn`, `toggleLearn`, `useLearnOpen`, `learnIsOpen`) and which `LearnHost` draws it
  (`useLearnHostClaim`). One editor per page, so a module store, as `tour-offer.ts`.
- `learn-progress.ts`: how far a lesson left part-way got, in this browser (`liveworkspace:learn-progress`, a JSON map
  of `<source>:<lesson id>` to `{ value: 0..1, label }`). `recordLearnProgress(key, progress | null)` writes or clears;
  `useLearnProgress()` reads.
- `learn-model.ts`: pure functions over the lessons: each level's lessons and counts (`levelSummaries`), what a lesson
  counts as (`isDone`), the up-next lesson (`upNext`), the level it opens on (`openingLevel`), the finished note
  (`finishedNote`), the grid's arrow moves (`gridMove`).
- `LearnModal.tsx`: the modal, presentational: lessons in, `onStart(key)` and `onClose` out. Desktop and phone
  layouts (`useIsMobileViewport`), the ring, the rail, the cards and rows, the empty and loading states, the keys.
- `learn-art.tsx`: a card's illustration and the length badge's glyphs.
- `LearnHost.tsx`: joins the sources, the tour offers that publish no lessons of their own, and the progress record
  into the modal's lessons; measures lengths as it opens; closes Learn and starts the lesson on a pick.
- `TourOfferButton.tsx`: the footer button toggles Learn and mounts `LearnHost` (also while no tour is on offer, so a
  Settings rerun can open it). It takes the app's `learn` copy (`{ subtitle, note? }`).

`GetStartedPopover.tsx` and `TourTopics.tsx` are removed with the popover.

## The data

```ts
type LearnLesson = {
  id: string;
  title: string;
  line: string;
  level?: 'beginner' | 'intermediate' | 'advanced'; // absent: beginner (Work Tracker 1940 grades)
  length?: string; // "20 s", "3 missions", "6 steps"
  measureLength?: () => string | undefined | Promise<string | undefined>; // asked as Learn opens
  kind?: 'watch' | 'tour'; // the verb: Watch or Start; default tour
  icon?: ReactNode; // the glyph on the illustration
  done?: boolean; // the app's taken record
  progress?: { value: number; label: string }; // in progress: how far
  doneInFile?: boolean; // Work Tracker 1939
  onUntick?: () => void;
  unavailable?: string; // why it can't start here
  start: () => void;
};
```

A source republishes only when what it shows changes (a signature of the data fields); `start`, `onUntick`,
`measureLength` and `icon` are read through the latest render's lessons, so a host may pass fresh closures every
render.

A tour offer (`useOfferTour`) stays on the store while taken (`taken: true`): the button skips it, Learn lists it as
done. An offer with `ownPanel` publishes its own lessons, so Learn lists those instead of the offer, and its `start`
opens Learn.

## Each app's wiring

- livediagram `WatchItBuiltHost`: every mode's replays as lessons (kind watch), the open mode's startable; a skip
  records seconds watched; Your Turn and More Topics open Learn again. `WatchStartPanel` is removed.
- liveplanner `PlanTourHost`: the four tracks, startable where their board or Sheet is on the tab; `DashboardTour`:
  Layout View as a lesson while a dashboard is open; `TourStart` is removed (its single-track intro panels too: the
  lesson's card says what it does).
- livedesign `ModelWatchHost`: the model replays as lessons; the end opens Learn again.
- liveknowledge `KnowledgeToursHost`: the offered tours as lessons, each length measured as Learn opens; a skip
  records "Step n of N".
- livedocuments, livehuddle (and every other tour host): unchanged; their offers become lessons.

Each `ChromeControls` passes its app's subtitle to `TourOfferButton`.

## Tests

- `learn-model.test.ts`: levels and counts with ungraded lessons, up next, opening level (new, coming back, just
  finished, all done), finished note, grid moves.
- `LearnModal.test.tsx`: the ring and rail counts, each card state and its button name, starting, unavailable, Untick,
  All | To Do, the finished note's two buttons, number keys and arrows, empty and loading, the phone layout.
- `LearnHost.test.tsx` and `TourOfferButton.test.tsx`: the button opens it, offers become lessons (taken ones done),
  a pick closes it and starts the lesson, lengths measured on open.
- `learn-progress.test.ts`: record, read, clear, a bad record ignored.
- Each host's own test: its lessons in Learn and their start.
