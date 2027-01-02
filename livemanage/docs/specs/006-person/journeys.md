# Journeys

A journey is a plan for someone: **phases**, each with **steps**, such as New Starter, Team Onboarding or Preparing for Promotion
(Thomas, 2027-01-01, after Manager Toolkit's). It has its own tab, **Journeys**.

## Starting one

**Start a Journey** offers three ways. Each then shows its plan, where the name, start day, phases and steps can be changed, added and removed before
it is started, exactly as in Edit.

- **Ready-Made:** those suited to their job role come first under Suggested, then every other, and those made for other roles last. They live in `@livemanage/templates`.
- **Courses:** the open courses in the knowledgebases of the same space: the team's for someone in a team, your own for
  someone in yours. With none to list, it says what a course does here beside an example, with the way to get one: signing in, syncing or liveknowledge. Choosing one starts a journey with the course as its first step. An organisation's courses aren't
  listed unless one of the team's own knowledgebases has them.
- **Plan With AI:** say what it is for, or start from an idea, and how long it should take, and AI plans it ([AI help](../014-ai/ai-help.md)). The phases and steps are shown to check,
  and nothing is kept until Start Journey.

**Job role** is what Details calls it and New Person asks for: typed, or picked from a list. It is optional. It is matched by its words
to suggest journeys, and nothing is looked up. It is the same field as the job title before it.

A role whose words name no line of work gets the journeys made for anyone. So does one whose words belong to another (an Interior
Designer is no product designer, a Civil Engineer writes no code). Shops, hotels and restaurants share **First Month With Customers**.
Care, teaching, driving and trades share **Hands-On Ramp-Up**.

## Roles to pick from

One list, `JOB_ROLES` in `@livemanage/templates/roles`, grouped by industry: customer service, education and childcare, engineering
and science, finance and legal, healthcare and care, hospitality and travel, leadership and office, marketing and media, operations
and logistics, people and HR, product, design and data, retail and personal services, sales, technology, and trades and construction.

- Each is a job title that says nothing of who does it (Server, never Waitress). It may have **other words** it is found by and never
  shows: "front desk" finds Hotel Receptionist, "elementary" finds Primary School Teacher. British and American names both find it.
- It loads with the field, never with the page. Until then, or if it doesn't load, the field is plain typing.
- A role that isn't in it is typed and saved as it is. Nobody's saved role is changed by a change to the list.

## Suggestions

Job Role and Team are one control, in New Person and in Details ([Records](records.md#making-a-person)). Name uses it too.

- **Where roles come from:** those already given to your own people kept in this browser, marked **Used Before**, then the list.
  Somebody else's people are never read for it. The role of someone in your account isn't in the list of people the page is given
  ([Privacy](../013-workspace/privacy.md)), and isn't asked for.
- **How they match:** every word typed has to be found, in any order and any case, accents aside: "man sales" finds Sales Manager.
- **Their order:** first a name that starts with what was typed, then one with a word starting with each word typed, then one found by its other words, then one
  that only contains them. A to Z within each, except that names holding every word typed put the shortest
  first (`man sales`: Sales Manager, then Area Sales Manager). Your own always come before the list.
- **With nothing typed** it shows your own, then common ones from across industries.
- **At most eight rows**, one of them **Use as typed** once something is typed. The rest are found by typing more.
- It opens when the field is tapped, clicked or reached with Tab. Nothing is chosen until something is typed or an arrow is pressed, so
  Enter in an untouched field does what it does in any other. Up and Down move, Enter picks, Escape closes the list alone. A
  screen reader is told how many there are.
- **On a phone** the field moves up as the list opens, and the list stands in full between it and the keyboard, or over the
  field where that has more room. Rows are at least 44px tall. On a desktop it drops under the field, and flips over it when there is no room under it.

## A journey

- It is a **record** in the person's file, dated the day it starts. So it is on the Timeline, exported, in snapshots, offline
  and shared exactly as the others are, and whoever can edit the person can change it.
- A summary comes first: each phase's share done, how many steps are done and what is next. Its phases are stacked beneath,
  each in a box of its own (Thomas, 2027-01-01). A finished phase starts closed, and the first step still to do is marked **Next**.
  A ready-made journey keeps its mark and colour while it keeps its name.
- Steps are ticked. A phase and the journey each show how many are done. With every step done it moves under Completed.
- **Make Action** turns a step into an [action](records.md), only when pressed. It is for the person unless given to someone, and can
  have a due day. From then it is an action like any other: in the open actions, the Inbox of whoever it is for, or on the
  board chosen in Details. The step is done when its action is, whichever is ticked. **Back to a Step** takes the action
  away and keeps whether it was done. One that became a card stays an action.
- **A course step** links to the course. The file keeps only which course it is. livemanage doesn't read how anyone is doing in it, as
  that is between them and the knowledgebase: someone ticks the step.
- **Edit** changes its name, start day, phases and steps, and can add a course. Deleting a journey offers Undo. If one of its
  steps became a card, it asks first.
- At most 20 phases and 200 steps.
- Before the first, the tab shows three suggestions and an example.
