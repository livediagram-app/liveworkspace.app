# First-run onboarding: blueprint

Derived from [onboarding.md](../onboarding.md). The spec decides; this file only adds engineering precision, read
from the code. Paths are relative to the repository root.

| File                                                                        | Role                                                                                   |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `liveworkspace/packages/platform-kit/src/onboarding.ts`                     | The `onboarding` value: steps, reading, moves, the Home card's test                    |
| `liveworkspace/apps/accounts/src/settings.ts`                               | `seedOnboarding`: `{ status: 'due' }` into the `all` row                               |
| `liveworkspace/apps/accounts/src/auth.ts`                                   | `onUserCreated` seeds it beside `startLifecycle`                                       |
| `liveworkspace/apps/accounts/migrations/0028_api_token_source.sql`          | `api_token.source`: `manual`, `mcp` or `cli`                                           |
| `liveworkspace/apps/site/lib/onboarding.ts`                                 | The site's reads and writes, the detour after sign-up, the safe `next`, telemetry      |
| `liveworkspace/apps/site/app/welcome/page.tsx`                              | The page (static, `noindex`)                                                           |
| `liveworkspace/apps/site/components/welcome/`                               | The flow: `WelcomeFlow`, the stage art, the dock and each step                         |
| `liveworkspace/apps/site/components/welcome/step-swap.tsx`                  | A step change: the leaving layer, the arriving one, the eased height                   |
| `liveworkspace/apps/site/components/welcome/flow-screens.tsx`               | The swapped parts: the stage picture, and the heading with the off-step actions        |
| `liveworkspace/apps/site/components/welcome/welcome-history.ts`             | `useWelcomeHistory`: the `?step=` address, Back and Forward, the 10-minute memory      |
| `liveworkspace/apps/site/components/welcome/art/orbit.tsx`                  | The orbits' clock, ring maths and the items riding them                                |
| `liveworkspace/apps/site/components/welcome/welcome-memory.ts`              | The 10-minute memory of where the flow was, and the `?step=` address                   |
| `liveworkspace/apps/site/components/explorer/SetupCard.tsx`                 | Home's Finish setting up card                                                          |
| `liveworkspace/apps/site/app/welcome/welcome-motion.css`                    | The stage's look and motion (a content stylesheet, so its long motion is allowed)      |
| `liveworkspace/apps/site/app/telemetry/_all/Onboarding.tsx`                 | All Apps' Onboarding tab, its figures in `onboarding-figures.ts`                       |
| `packages/settings-ui/src/welcome.ts`                                       | The pieces of Settings › Profile the flow reuses (time zones, push, Home Screen guide) |
| `packages/settings-ui/src/push/register-browser.ts`                         | Turning on push in this browser, shared by Settings and the Connect step               |
| `liveworkspace/apps/help/app/getting-started/set-up-liveworkspace/page.mdx` | The Help article, linking `/welcome?again=1`                                           |

## The setting

`onboarding` is an `ALL_SETTING_KEYS` key. Its value:

| Field     | Type                                   | Meaning                                          |
| --------- | -------------------------------------- | ------------------------------------------------ |
| `status`  | `'due' \| 'open' \| 'later' \| 'done'` | Not started, under way, left for later, finished |
| `step`    | a step id                              | Where it was left (`open`, `later`)              |
| `skipped` | step ids                               | Steps skipped                                    |
| `done`    | step ids                               | Steps completed                                  |

Step ids, in order: `you`, `connect`, `ai`, `tools`, `team`, `pro`, `start`. The site's flow leaves `pro` out
when Pro is off in its build (`FLOW_STEPS` in `lib/onboarding.ts`), for its order, its count and Home's card. `readOnboarding` takes any stored value and
answers a clean state or null (missing, not an object, an unknown status): null is not due. Unknown step ids are
dropped, and each list is at most the seven ids, so a stored value can never grow the row.

- `isOnboardingDue(state)`: `status === 'due'`.
- `showsSetupCard(state)`: `due` or `later` (an `open` flow left by closing the tab counts as `later` too, so Home
  never hides it).
- `stepsLeft(state)`: the seven less those done.

The seed is written by `seedOnboarding(db, userId)` (one `json_patch` statement on the `all` row through
`writeSettings`), only when `startLifecycle` made the account's series (so never for the client registrar's
`.invalid` address). A failure is logged and never fails the sign-up.

## The detour after sign-up

`SignInFlow.finish()` works out where the person goes as before. On liveworkspace.app's own address, for the site's
own sign-up or sign-in (no app's OAuth request), `onboardingDetour(dest)` reads the `all` scope through
`settingsStore` with a 1.5 s timeout: `due` answers `/welcome?next=<dest>`, anything else (including a failed or
slow read) answers `dest`. Under an app's address, or with an app's OAuth request, nothing is read.

`/welcome` accepts `next` only as a path on this site (`isSameSitePath`), else `/explorer`.

## The page

`WelcomeFlow` reads the session (`useSession`), then the `all` scope. Signed out: on to `/sign-in?return=/welcome`.
A failed read: on to `next`. `done` without `?again`: on to `next`. Otherwise the flow opens at the saved step
(`open`/`later`), or at Welcome (`due`, or `?again` from Help and Settings). `?again` over a `done` value is quiet: the
flow writes nothing, so going through it again never reopens Home's card. With a pending invitation the Welcome's
Begin opens the invitation screen first (off the step bar): Join completes Team, marks the rest `later` and opens the
team (`/explorer/team?id=`); Set up my profile first goes on to You.

Settings › Profile's Your Account section shows a Set Up liveworkspace row (`AccountSection.setupHref`) linking
`/welcome?again=1` on liveworkspace.app.

Each move patches `onboarding` (`settingsStore.patchShared`), fire and forget; a failed write never stops the flow.
Telemetry goes through `ONBOARDING_TELEMETRY` (`lib/explorer/telemetry.ts`), liveworkspace.app's own events:
`Onboarding·Reached`, `·Skipped`, `·Completed` (types `Welcome`, `You`, `Connect`, `Ai`, `Tools`, `Team`, `Start`) and
`·Left` (the step's type). The All Apps dashboard's Onboarding tab shows each step's reached, completed, skipped and
left, the welcome reached against the setup finished, and both a day.

### The steps' doors

| Step    | Read                                                                                                                                                                     | Write                                                                                                                                                                                                |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| You     | `GET /api/account/profile?timeZone=` (`requestProfileHost`)                                                                                                              | `PATCH /api/account/profile` (name on Continue, colour and picture at once)                                                                                                                          |
| Team    | `teamsHost.myTeams()` (its `organisations`, the admin ones offered); `searchOrganisations` as the organisation's name is typed (`useOrganisationNameCheck`, as New Team) | `answer`, `create` (`newTeamInput`, as New Team, with `joinOrganisationId` for a taken name), `invite`, `resetInviteLink`                                                                            |
| Connect | Drive `config()`, then `teamConnection('my_<id>')`, `accountSecurity.signInMethods()`, `GET /push/devices`                                                               | Drive's `/drive/connect` for My Work, `connectGoogleToWelcome()` (`lib/account-security.ts`: `/link-social` with `callbackURL` and `errorCallbackURL` the step's own address), `registerThisBrowser` |
| Your AI | `GET /api/account/ai-key`                                                                                                                                                | `PUT /api/account/ai-key` (the key once; the field cleared)                                                                                                                                          |
| Tools   | `GET /api/account/tokens` every 3 s while open and visible                                                                                                               | none                                                                                                                                                                                                 |
| Start   | `WORK_KINDS` (the Explorer's hero, for the pictures), each start kind's `makes`                                                                                          | none: Finish opens `/new?` + `startQuery(app)` (`workKindMakeQuery`: `template=…`, `structure=…`)                                                                                                    |

### Token sources

`api_token.source` (`TEXT NOT NULL DEFAULT 'manual'`, checked to `manual`, `mcp` or `cli`). `POST /tokens` on the
session and bearer doors takes `source` (`mcp` or `cli`, anything else `manual`); the consent page sends `cli` for an
app's own CLI and `mcp` for any other client, the device page `cli`; `POST /internal/tokens` (an app connecting an AI
tool) writes `mcp`. `GET /tokens` answers it. Rows made before the column read `manual`.

## Layout

- **Desktop (from `lg`).** The stage is a 1000 × 440 box centred at the top; the heading and lede under it; the dock
  (up to 1120 px wide) under that, its actions on the right of its footer.
- **Phone (below `lg`).** A column: the top bar (logo, `n of 6`, Finish later), the step's phone art (its own
  drawing, 240 px tall at most), the heading, the lede, the step's controls, and the actions in a bar fixed to the
  bottom with `env(safe-area-inset-bottom)` padding. Targets are 44 px. A focused field scrolls into view above the
  bar (`scroll-margin-bottom`).
- **Motion.** `StepSwap` (step-swap.tsx) holds the picture and the heading: on a new screen it keeps the old one as
  an absolutely placed, `inert`, `aria-hidden` layer running `wl-step-out` (150 ms, `micro`) and keys the new one with
  `wl-step-in` (250 ms, `long`, `cubic-bezier(0.16, 1, 0.3, 1)`, fill `backwards` so no transform is left behind);
  `--wl-dir` (1 forward, -1 back, set on `.wl-flow`) picks the side. The heading's layer starts 40 ms after the
  picture's (`--wl-stagger`). The old layer leaves on `animationend`, or after `long` + 50 ms when no animation runs
  (reduced motion, tests). The layer's own height eases (`short`, ease-out) from a measured inner box. The dock's
  `<section>` is keyed only on being a step, and its body is the shared `AnimatedHeightBox`
  (`@liveworkspace/workbench`, `enter` `forward` or `back`), which also eases every in-step height change. The
  desktop stage's scale (`stageScale`, flow-chrome.tsx) depends only on the window and on whether the screen is a
  step: a step keeps 566 px under it (`STEP_REST_LG_PX`: the heading's reserved 145 px, `STEP_HEAD_LG_PX`, and the
  Team step's dock), the welcome, invitation and finish 330 px; never below 0.72. With the heading's height reserved
  too, a move between steps shifts no box (cumulative layout shift 0 on every move). The backdrop's colours and the picture's colours are registered custom properties (`@property`, `<color>`), so they
  ease over `long`. The beams sweep in turn (`wl-beam`, 80 ms apart). Reduced motion (the system's, or Settings'
  `data-reduce-motion`) leaves no old layer, makes `wl-step-in` a 150 ms fade, and stops the orbit clock. The heading
  takes focus on each step (`preventScroll`), and the page scrolls to the top.
- **Orbits** (art/orbit.tsx). One `requestAnimationFrame` loop for the page, running while an orbit is mounted and
  shown (the desktop's or the phone's, by the `lg` query), advancing a shared orbit time by at most 100 ms a frame (so
  a hidden tab, where frames stop, picks up where it was). Each `Orbiter` writes its own `transform`, `z-index` and
  opacity; beams and links that follow an item rewrite their SVG points. At time 0 the items stand where the still
  picture draws them, which is what reduced motion shows.
- **Memory** (welcome-memory.ts). `localStorage['lw-welcome-memory']` holds `{ account, screen, startApp, state, at }`,
  written on every move; read at boot, it opens on `screen` when `account` is the signed-in one and `at` is under
  `WELCOME_MEMORY_MS` (10 minutes) old. It is removed on the finish, Finish later and a join. Each move pushes
  `?step=` (`replaceState` for the opening screen); `popstate` moves to the screen the address names.
