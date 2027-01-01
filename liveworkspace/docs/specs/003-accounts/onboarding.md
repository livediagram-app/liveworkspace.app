# First-run onboarding

A new account is welcomed once, right after it is made, by a short full-screen setup at
`www.liveworkspace.app/welcome`: who you are, what you connect, which AI you use, your assistant and terminal, your
team, and the first thing you make. It is a welcome, never a wall: every step skips, **Finish Later** is always
on screen, and nothing in it stands between a person and their work (Work Tracker 1693).

The engineering detail is in [blueprints/onboarding.md](blueprints/onboarding.md).

## Who sees it

- **Only accounts made after it shipped.** The accounts Worker seeds the `onboarding` setting (the `all` scope,
  [accounts.md "Settings"](accounts.md#settings)) as `due` when an account is made (the same hook that starts the
  onboarding emails). An existing account has no `onboarding` key and never sees the flow.
- **Shown once.** Signing up on liveworkspace.app's own pages ends at `/welcome` when the account's `onboarding` is
  `due`, instead of the Explorer's Home ([site.md "Accounts"](../010-site/site.md#accounts-sign-in-sign-up-consent)). The
  check is made after sign-in has finished, never inside it. A sign-up through an app goes back to that app, and the first
  time its Explorer opens with the setup still `due` it sends the person to the welcome once (owner, 2026-12-12), on
  liveworkspace.app, coming back to that page after (the welcome's `next` may be one of the products' own addresses);
  once a tab, so a welcome that fails open never loops. Left part way, Home shows the **Finish setting up** card
  (below).
- **Fails open.** A read that fails, or takes longer than 1.5 seconds, means the person goes where they were going.
  The page itself shows the flow only after a read has succeeded and said it is due or under way; a failed read on
  the page goes on to the destination. It never shows a spinner that does not end.
- **A missing key means not due.** Reset All Settings removes it, so a reset never brings the flow back.

A sign-up through an app always gets the welcome too (owner, 2026-12-12: "I want it to always use the welcome screen"): when the sign-in's one-time hop sets the session on liveworkspace.app, a new account whose welcome is due goes to `/welcome?next=<the app's no-click sign-in>` before the app: the app's `/api/auth/silent?resume=1&return=/`, beside its callback, not the callback itself, whose one-time code would expire while the welcome is open. Going there signs the app in from the session at once, and `resume` takes the person on to the page they signed up from, a shared link say: the app's own sign-in cookie still names it (for the ten minutes it lasts, then its home page). The app's own address alone is not enough: its page bounces only once per tab, and the tab that opened the sign-up has usually bounced already, as a guest, and the welcome sends no referrer that would clear that mark, so the new account would land in the app signed out. A callback address that isn't the usual `…/callback` goes on to the app's own address instead. A sign-in on liveworkspace.app's own page for an app does the same. Finishing, or Finish Later, carries on to the app.

## The flow

One stage, dark first, with a daybreak light mode that follows the page's appearance. The liveworkspace prism is
the light source; each step lights one app's colour in it, and the step's controls sit in one glass dock under the
moment that never moves. The top holds only the logo and **Finish Later** at the top right (a phone adds `n of 7`);
there is no step trail, and progress is the dock's "Saved as you go · n of 7" line (the owner, 2026-12-12). The order puts what you connect, your AI, and your assistant and terminal before your team (the
owner, 2026-12-11).

0. **Welcome.** "Welcome in, <first name>." Six beams leave the prism, one to each app. **Begin**, or **Skip to my
   work** (which counts as Finish Later).
1. **You.** Display name, the ten presence colours (the swatch row, the colour named), Show My Google Picture (only
   when the account has a Google picture), and the time zone the emails keep to, confirmed from the browser
   (one picker field, the clock in it and the zone in words, picked in place). Each sits on a tile of its own, the
   tile Connect's services sit on. A live avatar: the initials in the colour. The picture has no cursor and no time zone badge under the orbit (owner, 2026-12-12: visual noise).
   Saved through the profile API, the same as Settings › Profile: the colour, the picture choice and the time zone at
   once, a refused one put back to what the server last took and said why. The ten colours orbit the avatar in the picture, and
   pressing one there picks it, as its swatch does.
2. **Connect.** Google Drive for My Work (keep a copy of everything in it in your Drive: the same connection as My Work's
   Google Drive card, [005-drive](../005-drive/drive.md)), Google Sign-In for an account made with an email code, and notifications in
   this browser ([push.md](push.md)). On an iPhone or iPad that has not added the site to its Home Screen the
   notifications row offers **Add to Home Screen** with the same steps as Settings. Each one is optional and says
   so; Drive and Google leave for Google and come back to this step. Each sits in a tile of its own (a bordered card,
   its action inside it on the right): three side by side on a desktop, stacked full width on a phone, and the note
   under them ("Drive and Google Sign-In open Google…") sits apart from the tiles. In the picture the three orbit the
   prism, and pressing one there does what its tile's action does (Connect, or turning notifications on).
   - **Which Google account.** Google Drive connects any Google account, whatever its email address, through Drive's
     own consent ([005-drive "Connecting"](../005-drive/drive.md#connecting)), and that account never becomes a way to
     sign in. Google Sign-In links only the Google account with the same email address as the liveworkspace account
     (Better Auth's account linking, which refuses any other with `email_does_not_match`). The tiles say so: Drive's
     "Keep a copy of everything in My Work in your Drive. Any Google account works.", Google Sign-In's "One-click sign-in with the Google account
     for <address>" on a desktop (the address on a line of its own), and "One-click sign-in with the Google account for
     your liveworkspace email" on a phone, whose tile is too narrow for an address beside Connect. The note under the
     tiles says both rules, except while a Google refusal shows under it, which says them itself: then the note keeps
     only "…open Google, then bring you back to this step", so the rule is said once.
   - **A failure never leaves the welcome** (owner, 2026-12-13, Work Tracker 1776). Google Sign-In passes the step's
     own address (`/welcome?step=connect`) as both `callbackURL` and `errorCallbackURL`, so a refusal comes back to
     this step with `?error=<code>`; Drive's way back brings `?drive=cancelled` or `?drive=failed` (its failures
     return here rather than stopping on `/drive/connected`). The step reopens as it was (the step's address, and the
     10 minutes of "Saved as you go"), takes the parameter off the address, and says what happened inline under the
     tiles, in the words every Google refusal uses (`@liveworkspace/sites/sign-in-refusals`): another email address is
     "That Google account uses a different email address. To sign in with Google, choose the Google account with the
     same email as your liveworkspace account. Google Drive can use any Google account."
3. **Your AI.** Its line: "Ask, summarise and draft in every app. Use ours, add a key of your own to My Work, or turn AI off."
   Built-In AI, titled **Built-In AI (Recommended)** for anyone unsure what a key is (owner, 2026-12-12) (included, a daily allowance, no key), My Work's Key (Anthropic or OpenAI, billed by the
   provider, no daily limit, for My Work alone: other spaces need their own), or, under it, **No AI** ("No AI features in any app, and nothing runs AI for
   you"; [ai-keys.md "No AI"](ai-keys.md#no-ai)), saved as the step is left (`PUT /api/account/ai-off`), and turned
   back off when the step is left on another choice. A step opened with No AI on starts on it. A key goes through the existing AI keys flow and nothing else
   ([ai-keys.md](ai-keys.md)): checked with the provider, sealed, its last four shown, never kept in the page, the
   onboarding state, telemetry or an address. Above Save it says who can use the key and who pays
   ([What adding a key says](ai-keys.md#what-adding-a-key-says)). A refused key says what the provider said and that nothing was saved.
   Beside the options, the picked one's panel, tinted in its colour (lime, amber, slate): its icon badge, its name and
   a short line, three points, one full-width row each, its icon on the left and a bold lead (Built-in: free with your account, a daily allowance
   per app, no key to manage; My Work's Key: no daily limits, billed by the provider, checked then encrypted, with the
   key form under them; No AI: hidden in every app, nothing runs AI for you, others' AI is theirs), and a footer line
   saying where to change it later (Settings › AI).
   In the picture the three orbit the prism, a third of a lap apart and in the options' order round the ring (Built-in
   AI, My Work's Key, No AI); pressing one picks it, as its option below does. The picked one is lit and beamed to from
   the prism; No AI is smaller and takes no beam, only its ring lit when picked. Under the key field, "Don't
   have a key?" links to the help centre's step-by-step sections (How to get an Anthropic key, How to get an OpenAI
   key, in "AI Keys") and to the picked provider's console, each in a new tab; Settings › AI's key editor shows
   the same links, one shared piece (`KeyHelpLinks`).
4. **Assistant and CLI.** The headline step: the one MCP connection and the one CLI side by side, one account and
   every app. The MCP address and the two CLI commands (`npm i -g liveworkspace`, `liveworkspace auth login`) each
   copy in one press, with where to paste them and an example of each (a chat asking for a flowchart; a terminal
   signing in). While the step is open the page reads the account's API tokens every few seconds and shows
   **Connected · <tool>** when a token made by the MCP connection exists and **Signed in** when one made by the CLI's
   sign-in does (each token records how it was made, [accounts.md "API tokens"](accounts.md#api-tokens)). It stops
   reading when the step closes or the tab is hidden. **Other assistants** opens the AI page in a new tab, so the
   step stays where it was.
5. **Team.** Invitations waiting for the person's verified address come first, each with its team, who invited
   them, the member count and when it ends (28 days from sending), and one-click **Join**. Joining needs a verified
   address; the refusal says to sign in with the invited address. With no invitation waiting the step opens on one
   question, **Do you want to create a team?**, as two large tiles, each with its own small picture: **Yes** ("Work
   together on shared files") and **No** ("Just me for now"). They are a radio pair (arrow keys move, Enter or Space
   presses); on a phone they stack full width. **No** moves on exactly as Skip does (the step is skipped). **Yes**
   slides into the team's fields (the same motion as a step change), with **Not now** to go back to the question.
   Coming back to the step asks again, unless a team was made here, which it then shows. The made team: on the left a
   tile with a check that pops in, "<team> is ready" and the invites sent (or the organisation it waits for); a **Join
   Link** tile (the link to copy, **Share** where the device has a share sheet, **Send by Email**, and "Works for 7
   days"); and an **Invites Sent** tile of the addresses invited. On the right, stacked under them on a phone, **What
   Happens Next**: four numbered steps (share the link, they join in one click, signing in or making an account first,
   work together live, and change it any time from the team's People tab). The fields: a team name, its organisation, emails to
   invite (up to 20, one at a time: Enter or **Add** takes the typed address out of the field into a list, and a
   pasted list is taken whole; the list sits behind a people button at the field's right end, its badge the count, and
   opens below the field, each address with its own remove and **Remove All** above them), and a join-link switch (made when the team is made). They sit in two
   tiles, as the You step's fields do, side by side on a wide screen and stacked on a phone, each headed by an icon chip,
   a title and a line: **Team** (its name and organisation, each field with its icon) and **People** (the emails, then
   a **Join Link** row ("Anyone with the unique invitation link can join"), its link icon and words on the left and its switch on the right). Or skip and work
   solo. The organisation is the New Team dialog's own choice ([organisations.md](organisations.md)), through the same
   teams client call: an optional **Organisation** field naming a new organisation the person runs ("Leave it empty to
   keep the team on its own, under My Work. Give it an organisation any time."), and left empty the team is made on
   its own, with no organisation (organisations.md "What an organisation is"); and when the person already runs one or more organisations, an **Organisation** choice of
   **A New Organisation** (the default, its name field shown only then) or one of those, so the team is made inside
   the one picked. Each is a field of its own on a phone. The new organisation's name is checked as it is typed, as
   New Team's is: one already taken says "An organisation with this name already exists. Ask its admins to add this
   team." and Continue asks to join it instead (the team is made on its own, waiting for that organisation's admins);
   one the person runs is made in directly ([organisations.md](organisations.md#organisation-names-are-unique)).
6. **Pro: "Go further with Pro."** (owner, 2026-12-13). Pro for My Work, before Start, lighting livedesign.
   The picture shows the Pro badge in the prism with four tiles orbiting it, the four biggest steps up Pro gives over
   Free (the same four as a space Dashboard's Upgrade to Pro, from the tiers' own table: version history, AI credits,
   storage, publishing to the web). The dock lists them as four rows, each Free's figure beside Pro's, with Pro's
   price in the person's currency and **Get Pro**, which saves the step as done, the flow at Start, and opens the
   checkout. It comes back to the welcome at Start (subscription.md "Back from the checkout"). **Not Now** is
   Continue, with nothing started. Someone already on Pro sees "You're on Pro" in its place, and Continue. With Pro
   off in the build the step isn't there, and the flow is five steps.
7. **Start: "Create your first masterpiece."** (owner, 2026-12-12). The picture shows every app by name only, none
   chosen at first; pressing one chooses it (raised and lit), pressing it again shows every app again. Nothing is
   picked for the person: the button reads **Pick a Starting Point** and waits until a tile is chosen, then reads
   **Open <template>**. Each tile is a start from that app's welcome manifest (`@<app>/templates/welcome.json`), opened
   by its own `/new` link as a new item already made from it.
   - **No app chosen:** two rows, a column per app: each app's own Blank (Blank Diagram, Blank Plan, Blank Slide Deck,
     Blank Logo, Blank Space, Blank Knowledgebase, Blank Desktop Page), then its most popular template, each naming its app.
   - **One app chosen:** its own Blank first, then its Popular templates, up to ten, five larger tiles a row with the
     description over two lines; an **All Apps** link above goes back, and its last tile, **All Templates** (its previews fanned behind an arrow), opens the app's New
     on its start-with screen (its `allTemplatesHref`), marking Start done.
   - **Or Bring Work In**, one panel with its label beside its sources (each opening in a new tab), follows the chosen app: Notion, Confluence and a Markdown folder (each a new
     knowledgebase in liveknowledge that opens Import straight on that source,
     `/new?blank=1&import=notion|confluence|markdown-folder`) with no app or liveknowledge chosen; draw.io (livediagram's
     own import page) with no app or livediagram chosen; none for an app without sources.

**No finish screen** (owner, 2026-12-12: "once they select a template on the previous screen just take them to it right
away"). Start's **Open <template>** marks the setup done and opens the chosen start in its app at once; Start's Skip
marks it done and goes where the welcome was headed (`next`, else Home). Steps that were skipped stay on Home's
Finish setting up card. An old `?step=finish` address still shows the finish's last words, with **Go to Home**.

### Invited

When an invitation is waiting, **Begin** opens it before the steps: "<team> is waiting for you.", who invited the
person, the team's members and when it ends. **Join <team>** joins and the welcome carries on to You (owner, 2026-12-12):
the Team step counts as done, and the invitation leaves the Team step's list. Joining one from the Team step does the
same and moves on to the next step. The Team step's line for someone already in teams reads "You are already in <n>
team(s), would you like to make another?".
**Set up my profile first** carries on to You, and the Team step still lists the invitation first. The invitation
is not one of the seven steps, like Welcome.

### Back, Skip and Continue

The dock's actions: **Back** (a text button, hidden on the first step), **Skip**, and the step's main action
(**Continue**, **No Thanks** on Assistant and CLI until something is connected, **Open <template>** on Start).
Skip moves on without saving that step's choices and marks the step skipped; the finish names it.
A step still saving as the person moves on or leaves (a team being made, an invitation being joined) counts as done once
it lands, and they stay where they went. On Your AI, Continue waits for a key still being checked: refused, the person
stays on the step and reads why.

### Saved as you go

Progress is the `onboarding` setting: where the person is, and which steps were skipped or done. Each move writes it.
Coming back to `/welcome` part way through says "Welcome back, <first name>. Picking up at <step>." with **Start
Over**. **Finish Later** writes it as `later` and goes to the destination; Home then shows the card.

**Back where you were.** Each screen has its own address (`?step=<step>`, kept beside `next` and `again`), so the
browser's Back and Forward move between the steps with the same motion as the dock's Back and Continue, rather than
leaving the flow. Each move also remembers, in this browser, the screen, the Start pick and the progress, with the
time and the account it belongs to. Leaving `/welcome` part way (a link, a reload, Back out of it) and coming back
within 10 minutes opens on that screen, with no "Welcome back" line, whether or not the setting was written (a flow
opened again from Help is quiet, so this is its only memory). After 10 minutes, or once the flow is finished
(Continue on Start, Finish Later, Skip to My Work, joining a team), the memory is gone and the flow opens as above.
Another account in the same browser never picks it up. Links that leave for something to read (Other assistants,
Or Bring Work In) open in a new tab; Drive and Google Sign-In leave in the same tab and come back.

### Finish setting up, on Home

While `onboarding` is `due` or `later`, the Explorer's Home shows one card above everything else: **Finish setting
up**, how many steps are left, **Continue setup** (to `/welcome`) and **Dismiss** (which marks it done). It is gone
once the flow finishes. Every app's Explorer shows it, since the Explorer is built once.

### Reopening

Help's "Set Up liveworkspace" article (Getting Started) and Settings › Profile's **Set Up liveworkspace** row (the whole row is the link, with a navigation chevron on its right) open
`/welcome` at the first step, whatever the state; finishing it again changes nothing else.

## Behaviour

- **Phone.** A layout of its own at 390 px, not a smaller desktop: each step's picture is redrawn for the phone (one
  focal point, larger, any words in it readable), the Assistant and CLI step stacks a readable chat and terminal,
  and the dock's actions sit in the thumb zone, clear of the notch and the home bar, every target at least 44 px.
  The page scrolls the field being typed in into view above the keyboard.
- **Light and dark.** Every step in both.
- **Motion.** Smooth and calm, never slow (the owner, 2026-12-12: "make it feel smooth and fluid"). It uses the
  shared motion tokens (`micro` 150 ms, `short` 200 ms, `long` 250 ms) and the shared ease-out
  `cubic-bezier(0.16, 1, 0.3, 1)` ([004-interface-design/motion.md](../../../livediagram/docs/specs/004-interface-design/motion.md)),
  and moves only transform and opacity, except the heights that ease.
  - **Between steps** (Continue, Skip, Back, the browser's Back and Forward, Start Over): the screen travels in the
    direction of the move, forward to the left and back to the right. The leaving picture and heading slide 32 px
    away and fade over `micro` (an ease-in); the arriving ones slide in from 32 px the other side and fade in over
    `long` (the ease-out), the two cross-fading in place. The picture leads and the heading follows 40 ms behind; the
    step's controls slide in over `short` (24 px, the shared `view-forward` and `view-back`). The background's glow
    eases to the next app's colour over `long`.
  - **The dock stays.** The glass dock and its actions never leave or re-enter between steps: only what changes in
    them cross-fades (the main action's words, Back arriving on the second step, "n of 7"). On a desktop the
    picture's box and the heading's height are the same on every step (the picture sized so the tallest step's dock
    fits under it, the heading kept to a one-line title and a two-line lede), so moving between steps shifts nothing:
    only the dock's own height eases to the new step's, over `short` (ease-out), below everything else. The picture is
    larger on the welcome and the finish, which have no dock.
  - **Inside a step**, a choice that changes the picture or the rows animates instead of jumping: the picture's
    pieces move, grow and change colour over `long` (the ease-out); a beam fades to its new brightness; a mark that
    appears (a saved key's lock, an invitee) pops in from 80 % and transparent over `long`; rows, status lines and
    messages that appear fade in over `micro` while the dock's height eases to fit over `short`.
  - **Orbits.** Where the picture is an orbit (You, Connect, Your AI, Team, the invitation) its items travel slowly round
    their ring: one lap in 60 to 90 seconds, each ring at its own pace and direction, the labels upright under their
    item. An item passing behind the prism tucks behind it, smaller and dimmer, and its label fades out until it
    comes round. Driven by the animation frame (paused while the tab is hidden), transform only.
  - **Title Case.** Every option, tile title, field label, toggle and button in the welcome is in Title Case (My Work's Key, Google Sign-In, Display Name, No Thanks); descriptions and ledes stay sentences.
  - **Pictures you can press.** Each item in a picture that has a row below is a real button doing what its row
    does: a colour, an AI choice and a Start app are picked; Drive and Google Sign-In start their Connect; Notifications
    turns on. Named for screen readers ("Choose Built-In AI", "Connect Google Drive"), reached by Tab with the focus
    ring, lifted a little on hover, at least 44 px on a phone, and pressable while it orbits. Team, the invitation and
    Assistant and CLI draw people and previews, not choices, so they stay pictures.
  - **Reduced motion** (the system's, or Settings' Reduce Motion): nothing travels or orbits. A step change is a
    150 ms fade of the arriving screen alone, heights change at once, and the orbits stand still where they start.
  - The welcome's beams sweep out in turn, a connection sends a pulse along its beam, and the finish turns every beam
    inward.
- **Keyboard and screen readers.** Each step's heading takes focus when it opens; the leaving screen is hidden from
  screen readers and can't be pressed while it fades; statuses (saved, connected, a refused key) are announced; Escape does nothing (Finish Later
  is the way out).
- **Telemetry.** liveworkspace.app's own `Onboarding` events ([008-telemetry](../008-telemetry/telemetry.md)):
  `Reached`, `Skipped` and `Completed` with the step (`Welcome`, `You`, `Connect`, `Ai`, `Tools`, `Team`, `Pro`, `Start`),
  and `Left` with the step Finish Later was pressed on. Never a name, an address, a key or a team. What people choose
  inside the steps (owner, 2026-12-12), `Onboarding·Selected` by kind: `Start.App`, `Start.Blank`, `Start.Template`,
  `Start.AllTemplates`, `Start.Import`; `Ai.BuiltIn`, `Ai.OwnKey`, `Ai.Off`; `Connect.Google`, `Connect.Drive`,
  `Connect.Push`; `Tools.Mcp`, `Tools.Cli` (copied); `Team.Created`, `Team.Joined`, `Team.Invited`; `Pro.Checkout` (Get Pro pressed). Never which
  template. The All Apps dashboard's Onboarding tab lists them under the steps.
