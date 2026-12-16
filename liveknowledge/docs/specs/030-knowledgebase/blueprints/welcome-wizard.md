# Welcome wizard blueprint

Derived from [Welcome wizard](../welcome-wizard.md). Every setting it shows is another feature's: the style's
([page-surface.md](page-surface.md) "Knowledgebase Style"), AI Editing's ([ai-editing.md](ai-editing.md)) and the
Review Period's ([verification spec](../verification.md#the-review-period)). This adds an offer, a gate, a modal
and one save; it stores nothing of its own and has no schema step.

## Domain and naming

| Term (spec)                        | Identifier                                                                        |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| the offer                          | `offerWelcome(documentId)`, `welcomeOffered`, `useWelcomeOffered`, `closeWelcome` |
| a tab that never asks              | `WELCOME_OFF_KEY` (`liveknowledge:v2:welcome-off`, sessionStorage)                |
| shown                              | `welcomeShownOf(input)`, `useWelcomeShown()`                                      |
| a step                             | `WelcomeStep`: `'theme'`, `'ai'`, `'review'`; `welcomeSteps(aiOffered)`           |
| the choices                        | `WelcomeChoices`: `{ theme, level, unverifies, reviewEvery }`                     |
| Finish's save                      | `saveWelcomeChoices(target, saved, held, chosen, doors, beforeTheme)`             |
| the knowledgebase's settings write | `apiSetKnowledgeSettings(who, documentId, change)`                                |

## Modules

| Piece                                      | File                                                         |
| ------------------------------------------ | ------------------------------------------------------------ |
| the offer                                  | `lib/knowledge-welcome/welcome-offer.ts`                     |
| every word                                 | `lib/knowledge-welcome/welcome-words.ts`                     |
| the steps and the save                     | `lib/knowledge-welcome/welcome-save.ts`                      |
| the gate                                   | `components/welcome/useWelcomeShown.ts`                      |
| the host (always mounted, loads the modal) | `components/welcome/WelcomeHost.tsx`                         |
| the modal                                  | `components/welcome/WelcomeWizard.tsx`                       |
| its state                                  | `components/welcome/useWelcomeDraft.ts`                      |
| the steps' row                             | `components/welcome/WelcomeStepRow.tsx`                      |
| the steps                                  | `ThemeStep.tsx`, `AiEditingStep.tsx`, `ReviewPeriodStep.tsx` |
| the hero art                               | `components/welcome/welcome-art.tsx`                         |
| a theme's colour chip                      | `lib/knowledge-style/theme-swatch.ts`                        |

Hook-ins: `app/new/page.tsx` and `app/embed/workbench/create-in-place.ts` (`offerWelcome`), `EditorTabDialogs.tsx`
(`WelcomeHost`), `lib/api/knowledge.ts` (`apiSetKnowledgeSettings`, which `apiSetAiEditing` now calls).

## Behaviour and state

- **The offer.** `offerWelcome(documentId)` sets `liveknowledge:v2:welcome-offered:<documentId>` to `1` in
  sessionStorage, unless `WELCOME_OFF_KEY` is set in that tab. `/new` calls it for every knowledgebase it makes, after
  the start's own offer; create in place calls it once the api made the knowledgebase. `closeWelcome` removes it.
  Storage that throws offers nothing (the knowledgebase opens as before). `useWelcomeOffered(documentId)` reads it
  through `useSyncExternalStore`.
- **The gate** (`welcomeShownOf`, pure; `useWelcomeShown` reads its inputs from the chrome store and the hooks below):
  offered, and `settingsOfferedOf` (an Editor of the whole knowledgebase, hydrated, not an embed, a workbench pane or
  a Community view), and none of these: the start showing (`templateStartShownOf(s) && useKnowledgebaseStartOffered`),
  a structure pick queued (`useQueuedStructurePick`), Describe to Set Up open (`useSetupOpen() !== null`), Import open
  (`s.importOpen`). A Participant or a Viewer never passes `settingsOfferedOf`.
- **Steps.** `welcomeSteps(aiOffered)` is `['theme', 'ai', 'review']`, or `['theme', 'review']` when
  `useAskSession().rights.manageAgents` is false (kept Offline). `useWelcomeDraft` holds the step's index, the
  direction of the last move (`forward` or `back`, for the motion), the steps visited and the choices, each first read
  from the stores when the modal opens (`knowledgeStyleStore.styleOf`, `knowledgeSettingsStore.aiEditingOf`,
  `reviewEveryOf`).
- **The theme preview.** Picking a theme sets `knowledgeStyleStore.set(id, withTheme(saved, theme))` (`withTheme` and
  `LISTED_THEMES` in `lib/knowledge-style/knowledge-looks.ts`, shared with the Colours panel and the Mashup): the
  chrome and the page follow. The saved style (read once on open) goes back with `knowledgeStyleStore.set(id, saved)`
  on Skip, on Finish just before the door is called (`beforeTheme`, so the preview stays up while the settings are
  written), and on unmount while a preview is up. A failed Finish leaves the preview up with the choices.
- **Skip** (`skip()`): puts the saved style back, `closeWelcome(documentId)`, `UI·Used·KnowledgeWelcomeSkipped`.
- **Finish** (`finish()`): `saveWelcomeChoices`; on success `closeWelcome`, the toast, `UI·Used·KnowledgeWelcomeFinished`;
  on a failure the callout on the step, the choices kept.

## Interfaces and contracts

- `apiSetKnowledgeSettings(who, documentId, { reviewEvery?, aiEditing?, aiEditUnverifies? })`: one `PUT
.../knowledge-settings` with the fields given; answers `KnowledgeSettingsWire`. The route already takes any of the
  three together and validates each (knowledge-settings-routes.ts); AI fields from a token or a workbench are 403.
- `saveWelcomeChoices(target, saved, held, chosen, doors, beforeTheme)`:
  - `target`: `{ who, documentId, offline, pages }` (the Review Period's `PeriodTarget`).
  - `held`: the choices as stored when the modal opened; `chosen`: the draft.
  - The settings change holds only differing fields. Online and non-empty: `doors.setSettings` then
    `doors.store.take(documentId, stored)` and `markSummaryStale` when the period changed. Offline: the period through
    `applyPeriod` (the panel's path); AI Editing is never in an Offline draft.
  - Then the theme, when it differs: `beforeTheme()`, then `doors.changeStyle(withTheme(saved, theme))` (the style's
    one door), and `Tab·Changed·Colours` when the door is bound.
  - Telemetry before each write, as each door's own sends it.
  - Answers which settings changed (`welcomeChanges`), or throws the write's error (nothing after it is done).

## Data and persistence

Nothing new is stored. The offer is sessionStorage only, per browser tab. The choices are `knowledgeSettings`'
existing `reviewEvery`, `aiEditing` and `aiEditUnverifies`, and the Knowledgebase Style's `theme` (its `accent`
dropped, as the Colours panel drops it). No D1 change, no Durable Object schema step.

## Errors and edge cases

- The settings write refused (403): "Only an Editor of this knowledgebase can change these settings."; any other
  failure: "Your choices could not be saved. Check your connection and try again." The theme is not applied.
- The style's own save failing after Finish says so in its own toast and puts the style back (useEditorKnowledgeStyle).
- The knowledgebase changes under the open modal (another document opened in the tab): the host unmounts it, the
  preview goes back, and the other knowledgebase's offer is its own.
- A reload during the wizard: the offer stands, the modal opens again on step 1 with the stored values.
- Storage unavailable: no offer, no wizard.

## Security and trust

Presentation only: the api decides who may write each setting (an Editor; AI Editing in person). The gate never
offers what the api would refuse. Nothing typed by a person reaches the theme boxes: each chip's colours come from the
theme catalogue (`themeSwatch`), set as an inline `background`, never markup.

## Performance and limits

- The host reads one boolean from the chrome store and three hooks of short values; nothing renders on a keystroke.
  The modal and its steps are one `next/dynamic` chunk fetched only when the wizard shows, never on the editor's
  first load (first-load-lazy guard).
- The theme step draws one box a listed theme (24): a chip whose CSS background is a module constant
  (`THEME_SWATCH_BACKGROUND`, built once from the catalogue), a name and a radio. No SVG, no fonts loaded; picking
  re-renders the boxes' checked state only.
- Finish makes at most one settings request and one style save.

## Presentation and UX

- `Dialog` `size="2xl"` (40rem), `phoneSheet`, height `h-[min(44rem,calc(100dvh-2rem))]` (a sheet up to `min(46rem,92dvh)`, so a phone shows the Review Period step whole): the
  header (100px), the step row, the body (`flex-1`, scrolling inside), the footer. 44rem holds the AI Editing and
  Review Period steps whole on a desktop, so only the theme list scrolls (at 40rem both overflowed by a few lines and
  showed a scrollbar). Next and Finish share one minimum width, so Back stays put as the last step arrives.
- The step row: one button a step, its number in a 22px disc (a tick once visited and left), the name beside it, a
  hairline between them; the current one in the brand ink.
- The body enters with `animate-view-forward` or `animate-view-back` keyed on the step (reduced motion: none).
- The hero: `welcomeHeroArt` is the book glyph alone, `texture` left out and `pieces: null`, so the band is plain
  paper (Work Tracker 1860, Direction 1). The shared header is unchanged.
- Theme: `grid-cols-2 sm:grid-cols-4 gap-2`, each box a native radio in a label, `h-12` (48px), `rounded-[10px]`: the
  chip (`size-6 rounded-[7px]`, `swatchBackground(themeSwatch(id))`: a 135deg split of the light half's
  `elementFill` and `elementStroke`, a conic wheel of the first six `palette` strokes for a theme of many colours,
  Lime's `#ecfccb` and `#84cc16`; a 1px inset ring of `slate-900/12`, `white/16` in the dark), the name (13px
  semibold, truncated) and an 18px radio (`border-slate-500` unchosen; chosen `bg-brand-700` with a white tick, in
  the dark `bg-brand-400` with a slate-900 tick). Chosen: `border-brand-600 bg-brand-50` and a 3px `brand-600/18`
  ring (dark `border-brand-400 bg-brand-400/12`, ring `brand-400/28`). Focus: `outline-2 outline-offset-2
  outline-brand-600` on the box (`has-[:focus-visible]`), `dark:outline-brand-300`. 6 rows of 48px and 8px gaps
  (328px) fit the steady body on a desktop.
- AI Editing: `AiEditingChoices` and `AGENTS_NOTE`, unchanged.
- Review Period: `ReviewPeriodRows` (with `asked` null; its `className` makes it `grid-cols-2` under `sm`, a column
  from `sm`, so on a phone the track and the line sit under the choice) and the meaning card, with no drawing of a
  page (Work Tracker 1860): a track whose filled length is
  the square root of the period's share of a year (`reviewTrackShare`: 30: 29%, 90: 50%, 180: 70%, a year: 100%, so a
  short period still reads as a stretch), Today at the track's start and the Review
  Due chip and date at its end, sliding as the period changes (`duration-short`); Never shows
  the track muted, "Never Due", and its line.
- Footer: Skip (ghost, left, its hover card), Back (secondary, from step 2), Next or Finish (primary).

## Accessibility

- Named by the title (`titleId`). The step headings take focus on arrival (`tabIndex={-1}`).
- Theme cards, AI cards and period rows are each one radio group labelled by the step's heading.
- The meaning line is `aria-live="polite"`. Every tap target 44px on a coarse pointer. Light and dark from `dark:`.

## Observability

`debugLog('[welcome] saved', { documentId, theme, period, ai })` with which settings changed (booleans), and
`console.warn('[welcome] save failed', { documentId, error })`.

## Testing

- `welcome-offer.test.ts`: offer, close, the off key, storage throwing.
- `welcome-save.test.ts`: nothing changed writes nothing; one write with only the changed fields; offline goes
  through the period's path; the theme through the door after the write; a failure throws and applies no theme;
  telemetry per change.
- `useWelcomeShown.test.tsx` (the hook on a chrome store per role, and `welcomeShownOf`): an Editor offered sees it;
  not offered, a Participant, a Viewer, a queued pick, Describe to Set Up and Import open do not; `WelcomeHost`
  draws the wizard for the Editor and nothing for a Viewer.
- `theme-swatch.test.ts`: every listed theme has a chip, each one its own; Lime and Olive told apart; a theme of
  many colours a six-hue wheel; the CSS a chip draws.
- `WelcomeWizard.test.tsx`: the plain hero (no pieces), "Untitled ..." names read as untitled, the theme boxes (one
  a listed theme, a chip and a name, no picture), the steps and their order (two when Offline), Back and Next, the step row, the heading's
  focus, the theme pick previews and Skip puts it back, Skip saves nothing and closes the offer, Finish saves each
  setting in one write and closes, a failure and a refusal said in the wizard with the choices kept.
- e2e `knowledge-welcome.spec.ts` (the one spec with the wizard on, `test.use({ welcomeWizard: true })`): never over
  the start, then the wizard; Skip ends it for good over a reload; Start Blank's wizard (a guest's, kept Offline: two
  steps) Finishes a theme and a period and does not come back.

## Defaults ledger

D24, D25 in [DEFAULTS.md](DEFAULTS.md).
