# Courses

Thomas, 2026-12-15 (Work Tracker 1715): teams keep their policies and onboarding in a knowledgebase, but nothing checks
that people understood them or shows who has finished. Courses turn a knowledgebase's own pages into something people
take: read a page, answer a few questions on it, move on. It is a feature of liveknowledge, not an app of its own, and
it grows out of [Required Reading](required-reading.md). Designs: Direction A, the Space Learn tab, Organisation-Wide,
Question Styles and the Add a Question gallery, and Landing L1 of the canvas linked from the card (the landing
page's Courses beat and `/features/courses`, [marketing-site.md](../019-marketing/marketing-site.md) "Feature sections";
the help centre's five Courses articles, under Knowledgebase, Courses).

Status: **being built**. Details marked "(decided)" were decided by the builder and stand until Thomas overturns them.

## What a course is

- A **course** belongs to one knowledgebase, which holds any number of them (at most 50, decided). It has a
  **title** (up to 120 characters), an optional **description** (up to 500), a **pass mark** (a percentage, 80 by
  default), an optional **due date**, its **audience**, and a state: **Draft** or **Open**.
- Its **steps** are pages of the same knowledgebase, in the order the course gives them (at most 60 a course,
  decided). A page may sit in several courses. A step links the page, never copies it: the learner always reads the
  page as it is now.
- Each step **checks** in one way:
  - **Confirm I've Read**: the learner reads the page and confirms, as Required Reading's I've Read This. A page set to
    questions that has none yet is finished the same way.
  - **Questions**: one or more questions on the page (at most 10 a step, decided), each of a **question style**.
- A course is **Open** once an Editor opens it: only then is it shown to its audience. A Draft is seen by Editors in
  Build alone. An Open course with no steps can't be (opening one is refused).

## Question styles

Ten, in five groups, each a tile in the Add a Question gallery:

| Group          | Style             | The learner                                    | Marked                                                   |
| -------------- | ----------------- | ---------------------------------------------- | -------------------------------------------------------- |
| Pick an Answer | Multiple Choice   | picks one option, or every option that applies | exactly the right option, or exactly the right set       |
| Pick an Answer | True or False     | judges a statement                             | the right value                                          |
| Pick an Answer | Scenario          | reads a short situation, picks what to do      | as Multiple Choice (one right option)                    |
| Arrange        | Put in Order      | drags 3 to 8 items into order                  | the exact order (items worded the same may swap)         |
| Arrange        | Match Pairs       | joins 2 to 6 terms to their meanings           | every pair right (terms may share a meaning)             |
| Type an Answer | Fill the Gap      | types the missing word or number               | any accepted answer, case and spacing ignored            |
| Type an Answer | Short Answer      | writes a sentence or two                       | by AI against a model answer, or by a person (see below) |
| On the Page    | Spot It           | picks the sentence on the page that answers it | the right passage                                        |
| On the Page    | Confirm I've Read | ticks that they read and understood            | always right once ticked                                 |
| From a Person  | Sign-off          | asks a named person to confirm it was done     | right once that person signs it off                      |

- Every question has a **prompt** (up to 300 characters) and may carry an **explanation** (up to 500), shown once
  the learner answers right, and a **passage**: the words on the page it is about, shown with any marked answer.
- A **wrong** answer says "Not quite", points back to the passage and offers Try Again; it never shows the right
  answer or the explanation, so the next try is a real one (Thomas, 2026-12-15, after "I got a question wrong on
  purpose"). The api sends the key and the explanation only with a right answer.
- **Short Answer** is marked by the knowledgebase's AI (built-in, or its own key, as [Search and Ask](search-and-ask.md))
  when the course allows, else by a person: an Editor marks it Right or Wrong in Results, and until they do it counts
  as **Waiting**. On built-in AI each mark spends 1 AI credit (`AI_CREDIT_COSTS.knowledgeCourseMark`) from whoever
  pays for the knowledgebase's AI, as Draft for Me does; on the knowledgebase's own key it spends none. AI never marks
  when AI is off for the learner, their team or their organisation (No AI): the answer waits for a person instead
  (Thomas, 2026-12-16). Out of credits, it waits too. With no AI and nobody marking, it never counts against the learner (decided: a course never fails
  someone on a question nobody can mark).
- **Sign-off** names who signs (one person the Editor picks) and what they confirm; the learner asks for it, the
  signer sees it in their Inbox and on the step, and presses Signed Off. A learner can never sign their own. In full
  (Work Tracker 1880, after the Courses help found a Sign-off nobody could sign):
  - **Asking.** The learner presses **Ask for Sign-off**: the answer waits, "Asked. Waiting for Ana to sign off."
  - **The signer's Inbox.** Each waiting ask is a row in the signer's Inbox, **Bo asked you to sign off**, what they
    confirm and the course, counted until it is answered (below, "Where it shows"). **Open Request** opens the course
    in Study at the step that holds it (`&step=<id>`).
  - **On the step.** The signer, opening the step, sees **Waiting for You** above the question's words: each learner
    who asked, by name, with when they asked, oldest first, each with **Signed Off** and **Decline**. Decline opens a
    note in place ("What still needs doing?", up to 300 characters, optional) with **Decline** and **Cancel**. Nothing
    else about the learners shows: never another question's answers, never a learner who has not asked.
  - **Signed Off** marks the answer right; the step and the course follow as any answer's do, so the last sign-off a
    learner waits on can pass the course. Until then the step is not done: a Sign-off counts once it is signed off,
    never while it waits (unlike a Short Answer waiting to be marked, which never holds a learner back), so no course
    passes on an ask nobody has signed (decided).
  - **Decline** marks it wrong, keeping the note. The learner sees "Not signed off yet.", the signer's note in their
    words ("Ana: …"), and **Ask Again**, which asks afresh (the note goes; a decline never ends the course).
  - **Who.** Only the named signer, signed in and in person, signs off or declines (`403 not_signer` for anyone else,
    an Editor included; `course_needs_person` for a token or guest), and only an ask that waits (`409 not_waiting`).
  - **Seeing it land.** While a learner's own sign-off waits and the course is on screen, Study reads the course again
    every 30 seconds (only while the tab is visible), so Signed Off or a decline lands without a reload, with a toast
    when the course passes. The same holds for the signer while the step open holds a Sign-off they sign, so a new ask
    joins Waiting for You. Either way, the course is read at once when the tab is shown again.
- A course **passes** when every step is done and the share of marked questions answered right is at least the pass
  mark. A learner may **try again** any step whose questions they got wrong (decided: unlimited tries; Results shows
  how many each took).

## Study and Build

Every member of a knowledgebase's team is an Editor ([Share roles](../013-workspace/share-roles.md)), so most people
who can build a course will mostly take them. The Courses view therefore has two modes:

- **The overview** (Thomas, 2026-12-15, Option 1 "Shelf and Guide" of the overview's design options) is a shelf of
  course cards beside a guide, with no Study | Build toggle: each card is the way into either mode.
  - A card wears a cover in one of six tints (from the course's id), its name, description, pages, who it's for (to an
    Editor) and due date, my progress, and to an Editor the team's (passed, in progress, not started). A Draft says
    only Editors see it.
  - Its buttons: **Start**, **Continue** or **Look Back** (Study), and to an Editor **Edit** (Build). A Draft has Edit
    and **Open to Learners**. Its ⋯ menu: Results and Learners (opening Build with that panel open), Copy Link, Open to
    Learners or Move to Draft, **Duplicate**, **Preview as a Learner**, then **Delete…**, which asks first and points to
    Move to Draft as the way to keep it. Delete lives only here, not in Configure (Thomas, 2026-12-15).
  - **Duplicate** makes a Draft named "Copy of …" with the course's description, pass mark, AI marking, who it's for,
    its pages in order with how each is checked, and its live questions (not suggestions, not the due date, not
    anyone's progress), then opens it in Build. The api does it in one call (`POST courses/<c>/duplicate`, an Editor;
    `courses_full` past the bound).
  - **Preview as a Learner** opens the course in Study as a learner sees it, a Draft included, under a band saying
    nothing is saved, with Back to Edit. Answers are marked by the api without being kept (`POST courses/<c>/answers`
    with `preview: true`, an Editor in person, any state); a Short Answer or Sign-off shows as waiting. Progress lives
    on the screen only and starts afresh each time. A Draft opened in Study is always a preview.
  - Chips narrow the shelf (an Editor: All, Assigned to Me, Open, Draft, Overdue; a learner: All, To Do, Passed,
    Overdue), with a search. The shelf splits into Assigned to You, then the rest. A Draft is never assigned to me.
  - On wide screens a sidebar holds At a Glance (an Editor: a ring of how many have passed across the open courses,
    a bar of passed, in progress and not started, and Open, Drafts and Overdue as tiles that filter the shelf when
    pressed) or Your
    Learning (a learner: passed of all, and the next three by due date), over an illustrated **How Courses Work**
    (four steps for an Editor, three for a learner), which Hide puts away in this browser. Narrower, the guide runs as
    a strip above the shelf.
  - Empty, an Editor sees Make Your First Course with New Course; a learner sees that none are theirs yet.
  - The Courses tab, pressed with a course open, comes back here (Thomas, 2026-12-15).
- **Study** is taking a course: a course opens to its steps; a step shows the page, then its check. A question with one
  answer to pick (True or False, a single-answer Multiple Choice, Scenario, Spot It) is answered by picking it, with
  no Check (Thomas, 2026-12-15); the rest keep Check. Once an answer is marked, its passage is lit on the page, green
  after a right answer and amber after a wrong one, and the feedback's quote has **Show Me**, which scrolls the page
  to it (Thomas, 2026-12-15). **Build** is an
  Editor changing it. An open course keeps the mode it was opened in, remembered on this device, so Back and a
  reload land the same (decided). A Viewer, Participant, guest or agent only ever studies.
- **The Courses tab** sits after Ask and before Insights, and wears a badge of how many Open courses I have not passed
  (Thomas, 2026-12-15).
- Build opens a course to its content (the steps and their questions); its other parts sit at the view's bottom
  right, in the same cluster strip as livediagram's and liveplanner's corner buttons (named on a wide desktop, pressed
  while open), and each opens there as a popover (a drawer on a phone) over the content: **Learners** (assigning, and
  who has started), **Results** (each person's answers and marks; Short Answers to mark; export) and **Configure**
  (pass mark on a slider, 50 to 100% in steps of 5, saying how many questions that is; AI marking). Each popover wears the hero header
  with art of its own ([dialog-hero-header.md](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md)),
  as New Course and Add a Question do. The course's name in the header renames it in place, and its description
  stands under the name, changed in place the same way (Add a Description when it has none); neither is in Configure
  (Thomas, 2026-12-15).
- **New Course** is a two-step wizard (Thomas, 2026-12-15), its steps numbered under the hero header as Describe to Set
  Up's are. **Basics** first (Thomas, 2026-12-15: "when I click new course I should have a modal to be able to
  name it and setup any basic settings"): Name (required), Description, Who It's For (Everyone in the Team, Chosen
  People or The Whole Organisation, each its name alone, no description under it), Due and Pass Mark (60 to 100%, 80%
  by default). **Chosen People** (Work Tracker 1872; Thomas: "I should also be able to choose who in that team I want
  to do the training") opens the people picker under the three: a search box, then the team's people as a checklist
  (me first), filtered by name as I type, any number ticked up to 200, with "3 chosen" and Clear under it. Next stays
  off until at least one is ticked. The same picker is Learners' Chosen People, so the people can be changed later.
  Each choice is offered only where it can mean something (Thomas, 2026-12-15): **Everyone in the Team** only for a
  knowledgebase owned by a team, to an admin of that team (or of its organisation), and **The Whole Organisation** only for one whose team is in an organisation, to an
  admin of that organisation. A choice that isn't open shows greyed, with one line under the choices saying why; the
  api refuses it too (`403 audience_not_allowed`). Chosen People is always open to an Editor. When neither of the
  other two is, New Course starts on Chosen People with me ticked. A course made, or duplicated, by an Editor who may
  not pick its audience starts as theirs alone (Chosen People, them), to be given out in Learners. Next (or Enter in Name) goes on to **Pages**: the knowledgebase's
  page tree with a filter, each page ticked on or off, and beside it the Reading Order, the pages in the order ticked,
  each with Move Up, Move Down and Remove. At least one page is needed (Create Course stays off until then; it says
  how many when more than one). Create Course makes it as a Draft with those pages and opens it in Build.
  If a page or setting could not be saved once the course is made, it opens in Build as far as it got and a toast says
  so, so pressing again never makes a second course.
- **Add Page** in Build opens **Course Pages** (Thomas, 2026-12-15): the wizard's own page step with the course's
  pages already ticked in their order. Tick more to add them, untick to take them out, reorder in Reading Order, then
  Save Pages; a page leaving with questions says so first. New pages join before any leave, so the course never
  empties. A page someone else added meanwhile stays, after these. A page is in a course once: adding one already there
  changes nothing.
- **A change that could not be saved** says so and shows the course as it is now, so a choice never reads as made.
- **Taking a course, the top row leaves out Call and Share** (Thomas, 2026-12-15): they are about the knowledgebase,
  not the course. Build keeps them.
- **A course always keeps one page** (Thomas, 2026-12-15): its only page has no Remove in the rail, its ⋯ says A
  Course Keeps One Page, and the api refuses removing it (`409 last_step`).
- **Wide screens use three panels** (Thomas, 2026-12-15): the course's pages down the left, the page itself in the
  middle, and its questions down the right, in Study and in Build alike. Narrower, the questions go under the page; on
  a phone, all stack. The open course's name is the view's header title.
- **The pages down the left** are laid out as livedocuments' Contents lays out a deck's slides (Thomas, 2026-12-15),
  in Study and Build alike: each row the page's number with its tools stacked under it on the left, then the page's
  picture (drawn as Pages draws it: cover, icon, meta row, the knowledgebase's style) and its name under it. In Build
  the tools are Contents' own (grip, Remove and ⋯ with Move Up, Move Down and Remove From Course, by the one reveal
  rule), and a row is dragged to reorder, a caret showing where it lands. In Study a done page's number turns to a
  tick. Narrower than three panels, the rail runs across above the page.

## Writing questions

- **Add a Question** opens the gallery: the shared tile picker (as the rule builder's Add an Action and the form
  builder's Add a Question), a hero, a search, a rail of the five groups (chips on a phone) and a tile a style, each a
  picture, a name and one line. Never a long list.
- **How a page is checked** has no switch of its own (Thomas, 2026-12-15). A page with no questions offers Write a
  Question and Draft for Me, side by side, and under them one full-width, shorter row, **Confirm Reading**: learners
  read the page and confirm they have. A page set to Confirm Reading says so, with **Add Questions** to go back.
- **A question's card** in Build (Thomas, 2026-12-15) is closed by default: its number, prompt, style and how many
  answers, and the right answer in one chip, with Edit and a chevron always there. Opened, it shows the answers as the
  learner's rows (lettered, the right one tinted, ticked and named Right), Why and From the Page in one panel (side by
  side when the card is wide), then Delete. A suggestion opens by default.
  The whole head opens and closes it; Edit swaps the card for the editor in its place. Cards, the editor, its rows
  and the rail's pages grow in and shrink out as they come and go (still under reduced motion).
- **Adding more** (Thomas, 2026-12-15, Option 1 "Compact Tiles"): once a page has a question, under its cards sits
  **Add to This Page**, with how many of ten and ten pips that fill, over Write a Question and Draft N More as small
  picture tiles (Draft says how many it adds, never past ten; drafting, its pips pulse). At ten, one This Page Is
  Full row.
- A question is written in a side panel by the step: its prompt, its options or items, which are right, and its
  explanation. Selecting words on the page while the panel is open sets its passage.
- **Draft for Me** (in the gallery's rail and on each step) asks the knowledgebase's AI to draft questions on the
  page: the Editor picks how many (1 to 5) and which styles. Drafts are **suggestions**: shown in a lime dashed card with
  **Add to Course**, **Edit** and **Dismiss**, never part of the course until a person adds them. A draft's text over a limit is
  cut there, never through an emoji. With No AI on ([No AI](../../../../liveworkspace/docs/specs/003-accounts/ai-keys.md#no-ai))
  it is not offered, and asked for anyway it is refused (`403 ai_off`) with nothing run or spent.
- An **agent** (over MCP or the CLI) may create and change courses and their questions too. Whatever it writes is a
  suggestion, as Draft for Me's, until an Editor adds it (decided, from [AI Editing](ai-editing.md)'s rule that agents
  suggest). So it changes and deletes suggestions alone: a question already in the course, and a page that has one, is an
  Editor's to change or remove in person (`403 forbidden`), as removing it takes every learner's answers.

## Agents build, people answer

- Every answer, confirmation, try-again and sign-off comes from a signed-in person, in person, about their own
  attempt. A token, an agent and a guest are refused (`course_needs_person`, 403), whatever the client says, and no
  MCP tool or CLI command answers.
- An agent may read a course, its questions with their answers, and progress counts. It reads who has passed only
  with an Editor's token, as an Editor would.
- An agent with an Editor's connection may change who a course is for (Work Tracker 1872): MCP `list_courses` lists
  the courses (id, title, state, who it is for, counts) and `assign_course` sets Everyone in the Team, The Whole
  Organisation or Chosen People, naming people by name or account id, the whole list (`people`) or a change to it
  (`add`, `remove`). The CLI's `courses` and `assign` do the same. The api checks as it does a person's: Everyone and The
  Organisation need an admin in person (`403 audience_not_allowed` through a token, which is no admin), Chosen People
  is open. A builder's `GET courses/<c>?as=build` carries `candidates`, the team's joined members (a personal
  knowledgebase's owner) and anyone already chosen, each with their name, so a name resolves to one person; a name two
  people share, or nobody has, is refused in words, naming who can be chosen.

## Assigning

- A course's **audience** is **Everyone** (the team's joined members, as Required Reading's), **Chosen People** (up to
  200, picked from the team's people by name, with a search), or **The Organisation** (every member of the knowledgebase's organisation, below). Who may pick each is as New Course
  says: Everyone needs a team's knowledgebase; The Organisation needs that team to be in an organisation and the
  Editor to be one of its admins (asked of accounts each time, liveworkspace/docs/specs/003-accounts/organisations.md).
  A course already set to one keeps it; only choosing it again is checked.
- **Chosen People** is for the case where most of the team needn't take it (an onboarding course for whoever just
  joined). Only the chosen are asked: they alone get the Inbox row and the course in their Learning list, count as
  assigned (the For number, Not Started, Overdue) and see Assigned to You. Learners changes who at any time: tick more
  and Save Chosen People asks the new ones (the index adds their rows on the next push), untick and they leave the
  audience. Someone taken off keeps every answer and step they gave (nothing is deleted): Results still lists them,
  apart from the audience, as anyone who takes a course they were not given, and putting them back counts their
  progress again.
- The **due date** is optional. Before it, a person not yet passed is reminded once (Remind, as Required Reading's: an
  Editor presses it, once a week a person, under Knowledgebase Reviews' switch and its daily ceiling). After it, they
  show as **Overdue**.
- Anyone who can read the knowledgebase may take an Open course they were not assigned (decided: learning is never
  refused); it counts in Results, apart from the audience.

## When a page changes

- A step's page saved with Required Reading's **Ask Everyone to Read Again** also asks every learner who finished that
  step to read it again: the step goes back to not done, their answers kept in Results (decided: one toggle, the same
  meaning). A course passed before the change shows **Read Again** for those steps; passing them again restores
  Passed. A step whose questions are all still answered has nothing left to answer, so it offers **I've Read This**
  above them, and that finishes it.
- A page moved to the Trash leaves its step **missing**: Build marks it, Study skips it, and progress counts without
  it (its answers leave the score too) until it is restored or the step removed.
- When an Editor deletes a question, removes a page or lowers the pass mark, or a step's page goes to the Trash, what is
  left may already be finished: each learner not yet passed is settled then, so nobody waits on a question or page that
  is gone. It only finishes: nobody loses a step or Passed by it. A page back from the Trash (a restore, or an Undo of
  the delete) settles its courses the same way, and either way the index is told of the course's pages and progress.

## Progress and who sees it

| Who                                      | Sees                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| A learner                                | their own steps, answers, marks and Passed                               |
| Every reader of the knowledgebase        | each Open course's counts: assigned, started, passed                     |
| An Editor of the knowledgebase           | every learner's name, progress, answers and marks; Results and export    |
| A team lead (team admin) in the Explorer | their team's people on the space's Courses tab                           |
| An organisation admin                    | each team's counts on the organisation's Courses tab (Thomas, answer 3B) |

- **Every count is the audience alone** (Work Tracker 1872): assigned, started and passed on the card, Learners' For,
  Results' Passed N of M and Started, `list_courses` and the CLI's `courses`. Someone who took a course without being
  asked, or was taken off Chosen People, is listed in Results under **Apart From the Audience**, after the audience,
  with their answers, and counted nowhere. The Organisation asks every member of every team in it, so each learner
  counts there as they start.
- Names and answers leave the api only for those rows; everyone else gets counts and their own state.
- **Export**: Results' CSV, one row a learner (name, email, started, finished, score, passed,
  per-step marks). The email is filled for members of the knowledgebase's team, and only when the Editor exporting is in
  that team themselves (its member list shows them already); it is empty otherwise, and always for an API token. The
  file starts with the UTF-8 mark, so a spreadsheet reads an accented name as it is.

## Where it shows

- **The Courses view**: a fifth view in the knowledgebase's footer, after Insights (**Courses**, the graduation cap),
  short label **Courses** on a phone. Hidden in an embed, a published site, a tab-scoped link and a knowledgebase kept
  Offline, as the other views.
- **Page Info**: a **Courses** line under Required Reading, "In 2 courses", each a link.
- **The Inbox** (owner, 2026-12-15: "I should be able to request that people in a team / organisation complete a
  course, which puts something in their inbox taking them right to it"): opening a course asks its audience to
  complete it. Each person it is for gets an Inbox row, **Bo asked you to complete a course**, counted until they
  pass, whose **Start Course** opens this knowledgebase at the course in Study. **Remind** asks again (a new notice).
  The knowledgebase pushes its open courses to the index (`PUT /app/items/:id/courses`,
  [one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "What an
  item pushes"), which resolves Everyone and The Organisation to people and keeps the rows. A **sign-off to give** is
  pushed with its course (`signOffs`: each waiting ask of a live question on a live page, its learner by id and name,
  its signer's id and what they confirm), and the index makes it the signer's row, **Bo asked you to sign off**, until
  it is answered. A Short Answer to mark waits in the course's Results (not the Inbox, for now).
- **The address** `?view=courses&course=<id>` opens a course: in Study for anyone, in Build for an Editor whose mode
  is Build. `&step=<id>` (a sign-off's Open Request) opens it in Study at that page, an Editor too; it is read once
  and dropped from the address.
- **A team's and an organisation's Courses tab** in the Explorer (owner, 2026-12-15): specified by liveworkspace
  ([A space's Courses tab](../../../../liveworkspace/docs/specs/004-index/one-explorer.md#a-spaces-courses-tab)), read
  from the courses and learners liveknowledge already pushes to the index, each with its description. Its Results
  opens the course here with `&panel=results`: an Editor lands in Build with Results open, anyone else in Study; the
  ask is read once and dropped from the address.

## The Organisation

A knowledgebase owned by a team of an organisation may assign a course to **The Organisation**: every member of every
team in it. The owning team stays the course's home: only its Editors build it. Members of other teams can open the
course's steps for reading through the course alone (the course grants read access to those pages while it is
assigned to them, decided), never the rest of the knowledgebase.

## Share roles

| Action                                  | Editor                      | Participant      | Viewer           | Link visitor (signed in) | Guest | Agent (token)          |
| --------------------------------------- | --------------------------- | ---------------- | ---------------- | ------------------------ | ----- | ---------------------- |
| See Open courses and counts             | yes                         | yes              | yes              | yes                      | no    | yes                    |
| Take a course, answer, ask for sign-off | yes                         | yes              | yes              | yes                      | no    | no                     |
| Build: create, change, delete, open     | yes                         | no               | no               | no                       | no    | suggestions only       |
| Choose who it's for                     | yes (Everyone, Org: admins) | no               | no               | no                       | no    | Chosen People          |
| See names, answers, Results, export     | yes                         | no               | no               | no                       | no    | with an Editor's token |
| Mark a Short Answer, Remind             | yes                         | no               | no               | no                       | no    | no                     |
| Sign off or decline                     | the named signer, in person | the named signer | the named signer | the named signer         | no    | no                     |

Every gate is enforced in the api, with a test per role.

## Bounds (decided)

50 courses a knowledgebase (`courses_full`, 409); 60 steps a course (`steps_full`, 409); 10 questions a step
(`questions_full`, 409); 8 options or items a question; 200 chosen people (`too_many_people`, 400); 30 answers a
minute a person (`courses_too_fast`, 429); Draft for Me 20 a day and AI marking 300 a day a knowledgebase on
built-in AI credits, and AI marks a learner's answer to one question 5 times at most. A decline's note is at most 300
characters; a course's push carries at most 500 waiting sign-offs, the oldest asks first.

## When something goes wrong

Courses, a course or its Results that can't be shown get one illustrated panel, never a bare line (Thomas, 2026-12-15):

- **Didn't load** (any failure but a missing course): a torn page, "Courses Didn't Load", "This Course Didn't Load" or
  "Results Didn't Load", a line that nothing is lost, **Try Again**, and **Back to Courses** beside it on a course.
- **Gone** (the course, or the knowledgebase, isn't there: `not_found`): a dashed empty page, "This Course Is Gone",
  and **Back to Courses** as the main button. An old link to a deleted course lands here.
- A course already on screen that fails to reload keeps showing, and a toast says why.
- Each failure is already in telemetry under `Error·Api`: the editor reports `Http<status>.<Action>.<Code>` (for example
  `Http500.ReadCourses`), and the api reports its own crash as `Internal.<Route>`.

## Telemetry

Counts only, each with a fixed type: never a course, a question, a person or what anyone wrote. The liveknowledge
dashboard's Courses stack counts them all.

- **The view**: `UI·Opened·CoursesView`.
- **Entering a course** (`UI·Used`): `CourseStudied`, `CourseEdited`, `CoursePreviewed`.
- **Building** (`UI·Used`): `CourseCreated`, `CourseDuplicated`, `CourseOpenedToLearners`, `CourseMovedToDraft`,
  `CoursePagesChanged`, `CourseDeleted`, `CourseReminded`; `QuestionAdded`, `QuestionEdited`, `QuestionDeleted`,
  `QuestionsDrafted`, and a Draft for Me with nothing to show: `QuestionsDraftNoAi`, `QuestionsDraftNoCredits`,
  `QuestionsDraftTooLittle`, `QuestionsDraftFailed`. Its panels opened: `UI·Opened` `CourseLearners`, `CourseResults`,
  `CourseConfigure`. A card's link copied: `UI·Copied·CourseLink`.
- **Learning** (`UI·Used`): each answer, `QuestionAnsweredRight`, `QuestionAnsweredWrong` or
  `QuestionAnsweredWaiting`; `SignOffAsked`; `QuestionRetried` (Try Again); `CoursePassageShown` (Show Me); a page
  done once, `StepDone` (never again on a later try); `CoursePassed`, by an answer or by I've Read This.
- **Results** (`UI·Used`): `ShortAnswerMarked`, `CourseExported`.
- **Signing off** (`UI·Used`): the signer's `SignedOff` and `SignOffDeclined`.
- **When something goes wrong**: each panel shown, `Error·Warning` `CourseProblem.<Courses|Course|Results>.<Failed|Gone>`,
  and its Try Again, `UI·Used·CourseProblemRetried`; a failed read or write, the api client's `Error·Api`
  (`Http<status>.<Action>.<Code>`, the CSV export's `ExportCourseResults` among them); a crash on a course route,
  `Error·Api` `Internal.<Method>.Documents.Courses.<part>`; the api worker's own, as `Error·Warning`: `Courses.DraftFailed`, `Courses.MarkingFailed`
  (the AI didn't answer), `Courses.PushFailed` (the index couldn't take the courses; retried).

## Offline

A knowledgebase kept Offline has no room and nobody else takes it: Courses are not offered.

## Not in scope

SCORM and xAPI, certificates, timed quizzes, question banks shared between knowledgebases, and courses made of other
apps' items (a deck or a diagram is reached through a page that embeds it).
