# First-run onboarding

A new account is welcomed once, right after it is made, by a short full-screen setup at
`www.liveworkspace.app/welcome`: who you are, what you connect, which AI you use, your assistant and terminal, your
team, and the first thing you make. It is a welcome, never a wall: every step skips, **Finish later** is always
on screen, and nothing in it stands between a person and their work (Work Tracker 1693).

The engineering detail is in [blueprints/onboarding.md](blueprints/onboarding.md).

## Who sees it

- **Only accounts made after it shipped.** The accounts Worker seeds the `onboarding` setting (the `all` scope,
  [accounts.md "Settings"](accounts.md#settings)) as `due` when an account is made (the same hook that starts the
  onboarding emails). An existing account has no `onboarding` key and never sees the flow.
- **Shown once.** Signing up on liveworkspace.app's own pages ends at `/welcome` when the account's `onboarding` is
  `due`, instead of the Explorer's Home ([site.md "Accounts"](../010-site/site.md#accounts-sign-in-sign-up-consent)). The
  check is made after sign-in has finished, never inside it. A sign-up through an app goes back to that app as it
  always has; its Explorer Home then shows the **Finish setting up** card (below).
- **Fails open.** A read that fails, or takes longer than 1.5 seconds, means the person goes where they were going.
  The page itself shows the flow only after a read has succeeded and said it is due or under way; a failed read on
  the page goes on to the destination. It never shows a spinner that does not end.
- **A missing key means not due.** Reset All Settings removes it, so a reset never brings the flow back.

## The flow

One stage, dark first, with a daybreak light mode that follows the page's appearance. The liveworkspace prism is
the light source; each step lights one app's colour in it, and the step's controls sit in one glass dock under the
moment that never moves. A step bar at the top shows the six steps as the apps' prisms (the current one named), and
**Finish later** at the top right. The order puts what you connect, your AI, and your assistant and terminal before your team (the
owner, 2026-12-11).

0. **Welcome.** "Welcome in, <first name>." Six beams leave the prism, one to each app. **Begin**, or **Skip to my
   work** (which counts as Finish later).
1. **You.** Display name, the ten presence colours (the swatch row, the colour named), Show My Google Picture (only
   when the account has a Google picture), and the time zone the emails keep to, confirmed from the browser
   (Change… opens the picker). A live avatar: the initials in the colour, the cursor label with the name.
   Saved through the profile API, the same as Settings › Profile.
2. **Connect.** Google Drive (keep a copy of everything in your Drive,
   [005-drive](../005-drive/drive.md)), Google sign-in for an account made with an email code, and notifications in
   this browser ([push.md](push.md)). On an iPhone or iPad that has not added the site to its Home Screen the
   notifications row offers **Add to Home Screen** with the same steps as Settings. Each one is optional and says
   so; Drive and Google leave for Google and come back to this step.
3. **Your AI.** Built-in AI (included, a daily allowance, no key) or your own key (Anthropic or OpenAI, billed by the
   provider, no daily limit). A key goes through the existing AI keys flow and nothing else
   ([ai-keys.md](ai-keys.md)): checked with the provider, sealed, its last four shown, never kept in the page, the
   onboarding state, telemetry or an address. A refused key says what the provider said and that nothing was saved.
4. **Assistant and CLI.** The headline step: the one MCP connection and the one CLI side by side, one account and
   every app. The MCP address and the two CLI commands (`npm i -g liveworkspace`, `liveworkspace auth login`) each
   copy in one press, with where to paste them and an example of each (a chat asking for a flowchart; a terminal
   signing in). While the step is open the page reads the account's API tokens every few seconds and shows
   **Connected · <tool>** when a token made by the MCP connection exists and **Signed in** when one made by the CLI's
   sign-in does (each token records how it was made, [accounts.md "API tokens"](accounts.md#api-tokens)). It stops
   reading when the step closes or the tab is hidden.
5. **Team.** Invitations waiting for the person's verified address come first, each with its team, who invited
   them, the member count and when it ends (28 days from sending), and one-click **Join**. Joining needs a verified
   address; the refusal says to sign in with the invited address. Otherwise: a team name, emails to invite (comma or
   space separated, up to 20), and a join-link switch (made when the team is made). Or skip and work solo.
6. **Start.** Each app shown with its own picture and a template to start from; the chosen one opens when the flow
   finishes. Under it, as a secondary row, **Or bring work in**: Notion, Confluence and a Markdown folder (a new
   knowledgebase in liveknowledge, whose start offers Import from each) and draw.io (livediagram's own import page).

**Finish.** "You are all set, <first name>." Every beam turns inward. After Start's **Open <template>** the chosen
start opens by itself two seconds later (the lede says so), with **Open <template>** to go at once and **Go to Home**
for the Explorer; after Start's Skip nothing opens by itself. Steps that were skipped are named ("Connect and Your AI
stay dim up top; Home shows one card for them").

### Invited

When an invitation is waiting, **Begin** opens it before the steps: "<team> is waiting for you.", who invited the
person, the team's members and when it ends. **Join <team>** joins and goes straight to the team's space in the
Explorer; the Team step counts as done, the setup is left for later, and Home shows the Finish setting up card.
**Set up my profile first** carries on to You, and the Team step still lists the invitation first. The invitation
sits off the step bar, like Welcome.

### Back, Skip and Continue

The dock's actions: **Back** (a text button, hidden on the first step), **Skip**, and the step's main action
(**Continue**, **Continue without** on Assistant and CLI until something is connected, **Open <template>** on Start).
Skip moves on without saving that step's choices and marks the step skipped. A skipped step stays dim in the step
bar.

### Saved as you go

Progress is the `onboarding` setting: where the person is, and which steps were skipped or done. Each move writes it.
Coming back to `/welcome` part way through says "Welcome back, <first name>. Picking up at <step>." with **Start
over**. **Finish later** writes it as `later` and goes to the destination; Home then shows the card.

### Finish setting up, on Home

While `onboarding` is `due` or `later`, the Explorer's Home shows one card above everything else: **Finish setting
up**, how many steps are left, **Continue setup** (to `/welcome`) and **Dismiss** (which marks it done). It is gone
once the flow finishes. Every app's Explorer shows it, since the Explorer is built once.

### Reopening

Help's "Set Up liveworkspace" article (Getting Started) and Settings › Profile's **Set Up liveworkspace** link open
`/welcome` at the first step, whatever the state; finishing it again changes nothing else.

## Behaviour

- **Phone.** A layout of its own at 390 px, not a smaller desktop: each step's picture is redrawn for the phone (one
  focal point, larger, any words in it readable), the Assistant and CLI step stacks a readable chat and terminal,
  and the dock's actions sit in the thumb zone, clear of the notch and the home bar, every target at least 44 px.
  The page scrolls the field being typed in into view above the keyboard.
- **Light and dark.** Every step in both.
- **Motion.** The welcome's beams sweep out in turn, a step change cross-fades the background to the next app's
  colour while the picture dissolves through the prism, a connection sends a pulse along its beam, and the finish
  turns every beam inward. With reduced motion (the system's, or Settings' Reduce Motion) every move is a 150 ms
  cross-fade and nothing travels.
- **Keyboard and screen readers.** The step bar is a list with the current step marked; each step's heading takes
  focus when it opens; statuses (saved, connected, a refused key) are announced; Escape does nothing (Finish later
  is the way out).
- **Telemetry.** liveworkspace.app's own `Onboarding` events ([008-telemetry](../008-telemetry/telemetry.md)):
  `Reached`, `Skipped` and `Completed` with the step (`Welcome`, `You`, `Connect`, `Ai`, `Tools`, `Team`, `Start`),
  and `Left` with the step Finish later was pressed on. Never a name, an address, a key or a team.
