# Courses

Thomas, 2026-12-15 (Work Tracker 1715): teams keep their policies and onboarding in a knowledgebase, but nothing checks
that people understood them or shows who has finished. Courses turn a knowledgebase's own pages into something people
take: read a page, answer a few questions on it, move on. It is a feature of liveknowledge, not an app of its own, and
it grows out of [Required Reading](required-reading.md). Designs: Direction A, the Space Learn tab, Organisation-Wide,
Question Styles and the Add a Question gallery, and Landing L1 of the canvas linked from the card.

Status: **being built**. Details marked "(decided)" were decided by the builder and stand until Thomas overturns them.

## What a course is

- A **course** belongs to one knowledgebase, which holds any number of them (at most 50, decided). It has a
  **title** (up to 120 characters), an optional **description** (up to 500), a **pass mark** (a percentage, 80 by
  default), an optional **due date**, its **audience**, and a state: **Draft** or **Open**.
- Its **steps** are pages of the same knowledgebase, in the order the course gives them (at most 60 a course,
  decided). A page may sit in several courses. A step links the page, never copies it: the learner always reads the
  page as it is now.
- Each step **checks** in one way:
  - **Confirm I've Read**: the learner reads the page and confirms, as Required Reading's I've Read This.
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
| Arrange        | Put in Order      | drags 3 to 8 items into order                  | the exact order                                          |
| Arrange        | Match Pairs       | joins 2 to 6 terms to their meanings           | every pair right                                         |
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
  as **Waiting**. With no AI and nobody marking, it never counts against the learner (decided: a course never fails
  someone on a question nobody can mark).
- **Sign-off** names who signs (one person the Editor picks) and what they confirm; the learner asks for it, the
  signer sees it in their Inbox and on the step, and presses Signed Off. A learner can never sign their own.
- A course **passes** when every step is done and the share of marked questions answered right is at least the pass
  mark. A learner may **try again** any step whose questions they got wrong (decided: unlimited tries; Results shows
  how many each took).

## Study and Build

Every member of a knowledgebase's team is an Editor ([Share roles](../013-workspace/share-roles.md)), so most people
who can build a course will mostly take them. The Courses view therefore has two modes:

- **Study** is everyone's default, Editors included: the courses assigned to me, then the other Open courses I may
  take, each with my progress. A course opens to its steps; a step shows the page, then its check.
- **Build** is an Editor's other mode, picked by a **Study | Build** toggle in the header of the list of courses
  (Thomas, 2026-12-15: not a switch in the bottom right; Study, not Learn, as the footer's tours button is Learn). An
  open course keeps the mode it was opened in; the way back to the list changes it. It is remembered on this device
  (decided). A Viewer, Participant, guest or agent never sees the toggle.
- **The Courses tab** sits after Ask and before Insights, and wears a badge of how many Open courses I have not passed
  (Thomas, 2026-12-15).
- Build opens a course to its content (the steps and their questions); its other parts sit at the view's bottom
  right, in the same cluster strip as livediagram's and liveplanner's corner buttons (named on a wide desktop, pressed
  while open), and each opens there as a popover (a drawer on a phone) over the content: **Learners** (assigning, and
  who has started), **Results** (each person's answers and marks; Short Answers to mark; export) and **Configure**
  (pass mark on a slider, 50 to 100% in steps of 5, saying how many questions that is; AI marking; Delete). Each popover wears the hero header
  with art of its own ([dialog-hero-header.md](../../../../liveworkspace/docs/specs/004-index/dialog-hero-header.md)),
  as New Course and Add a Question do. The course's name in the header renames it in place, and its description
  stands under the name, changed in place the same way (Add a Description when it has none); neither is in Configure
  (Thomas, 2026-12-15).
- **New Course** opens a dialog first (Thomas, 2026-12-15: "when I click new course I should have a modal to be able to
  name it and setup any basic settings"): Name (required), Description, Who It's For (Everyone in the Team or The
  Whole Organisation, each its name alone, no description under it; people one by one are chosen later in Learners), Due and Pass Mark (60 to 100%, 80% by default).
  Create Course makes it as a Draft and opens it in Build.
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
- A question is written in a side panel by the step: its prompt, its options or items, which are right, and its
  explanation. Selecting words on the page while the panel is open sets its passage.
- **Draft for Me** (in the gallery's rail and on each step) asks the knowledgebase's AI to draft questions on the
  page: the Editor picks how many (1 to 5) and which styles. Drafts are **suggestions**: shown in a lime dashed card with
  **Add to Course**, **Edit** and **Dismiss**, never part of the course until a person adds them.
- An **agent** (over MCP or the CLI) may create and change courses and their questions too. Whatever it writes is a
  suggestion, as Draft for Me's, until an Editor adds it (decided, from [AI Editing](ai-editing.md)'s rule that agents
  suggest).

## Agents build, people answer

- Every answer, confirmation, try-again and sign-off comes from a signed-in person, in person, about their own
  attempt. A token, an agent and a guest are refused (`course_needs_person`, 403), whatever the client says, and no
  MCP tool or CLI command answers.
- An agent may read a course, its questions with their answers, and progress counts. It reads who has passed only
  with an Editor's token, as an Editor would.

## Assigning

- A course's **audience** is **Everyone** (the team's joined members, as Required Reading's), **Chosen People** (up to
  200), or **The Organisation** (every member of the knowledgebase's organisation, below).
- The **due date** is optional. Before it, a person not yet passed is reminded once (Remind, as Required Reading's: an
  Editor presses it, once a week a person, under Knowledgebase Reviews' switch and its daily ceiling). After it, they
  show as **Overdue**.
- Anyone who can read the knowledgebase may take an Open course they were not assigned (decided: learning is never
  refused); it counts in Results, apart from the audience.

## When a page changes

- A step's page saved with Required Reading's **Ask Everyone to Read Again** also asks every learner who finished that
  step to read it again: the step goes back to not done, their answers kept in Results (decided: one toggle, the same
  meaning). A course passed before the change shows **Read Again** for those steps; passing them again restores
  Passed.
- A page moved to the Trash leaves its step **missing**: Build marks it, Study skips it, and progress counts without
  it until it is restored or the step removed.

## Progress and who sees it

| Who                                      | Sees                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------- |
| A learner                                | their own steps, answers, marks and Passed                                  |
| Every reader of the knowledgebase        | each Open course's counts: assigned, started, passed                        |
| An Editor of the knowledgebase           | every learner's name, progress, answers and marks; Results and export       |
| A team lead (team admin) in the Explorer | their team's people on the space's Learn tab                                |
| An organisation admin                    | every name, across every team, on Learning Across Teams (Thomas, answer 3B) |

- Names and answers leave the api only for those rows; everyone else gets counts and their own state.
- **Export**: Results' CSV, one row a learner (name, email for Editors who know it, started, finished, score, passed,
  per-step marks).

## Where it shows

- **The Courses view**: a fifth view in the knowledgebase's footer, after Insights (**Courses**, the graduation cap),
  short label **Courses** on a phone. Hidden in an embed, a published site, a tab-scoped link and a knowledgebase kept
  Offline, as the other views.
- **Page Info**: a **Courses** line under Required Reading, "In 2 courses", each a link.
- **For You**: a course assigned to me and not yet passed is a row, with its due date.
- **The Inbox** (owner, 2026-12-15: "I should be able to request that people in a team / organisation complete a
  course, which puts something in their inbox taking them right to it"): opening a course asks its audience to
  complete it. Each person it is for gets an Inbox row, **Bo asked you to complete a course**, counted until they
  pass, whose **Start Course** opens this knowledgebase at the course in Study. **Remind** asks again (a new notice).
  The knowledgebase pushes its open courses to the index (`PUT /app/items/:id/courses`,
  [one-explorer-contracts.md](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md) "What an
  item pushes"), which resolves Everyone and The Organisation to people and keeps the rows. A sign-off to give and a
  Short Answer to mark wait in the course's Results (not the Inbox, for now).
- **The address** `?view=courses&course=<id>` opens a course: in Study for anyone, in Build for an Editor whose mode
  is Build.
- **A space's Learn tab** and **the Overview's Learning page** in the Explorer: specified by liveworkspace
  ([One Explorer](../../../../liveworkspace/docs/specs/004-index/one-explorer.md)); liveknowledge pushes each
  course's summary and each learner's state to the index for them.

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
| See names, answers, Results, export     | yes                         | no               | no               | no                       | no    | with an Editor's token |
| Mark a Short Answer, Remind             | yes                         | no               | no               | no                       | no    | no                     |
| Sign off                                | the named signer, in person | the named signer | the named signer | the named signer         | no    | no                     |

Every gate is enforced in the api, with a test per role.

## Bounds (decided)

50 courses a knowledgebase (`courses_full`, 409); 60 steps a course (`steps_full`, 409); 10 questions a step
(`questions_full`, 409); 8 options or items a question; 200 chosen people (`too_many_people`, 400); 30 answers a
minute a person (`courses_too_fast`, 429); Draft for Me 20 a day a knowledgebase on built-in AI credits.

## Telemetry

`UI·Used`, typed `CourseCreated`, `CourseOpened`, `CourseDeleted`, `QuestionAdded`, `QuestionsDrafted`,
`CourseStarted`, `StepDone`, `CoursePassed`, `CourseExported`, `ShortAnswerMarked`, `SignedOff`; the view as
`KnowledgeViewShown` with `view: courses`.

## Offline

A knowledgebase kept Offline has no room and nobody else takes it: Courses are not offered.

## Not in scope

SCORM and xAPI, certificates, timed quizzes, question banks shared between knowledgebases, and courses made of other
apps' items (a deck or a diagram is reached through a page that embeds it).
