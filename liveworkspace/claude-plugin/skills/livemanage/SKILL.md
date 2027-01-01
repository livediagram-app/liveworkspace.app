---
name: livemanage
description: Keep private notes on the people someone manages in livemanage, part of liveworkspace. Use when the person asks to get ready for or write down a catchup or one-to-one, to note how someone did, to see which actions are open or late across their people, to set what to bring up next time, to plan a journey such as a first 90 days, or to start or draft a performance review.
---

# People in livemanage

Read the `liveworkspace` skill's loop first. A person is the `person` kind; its editing tools come from
`list_app_tools` with kind "person", and its `guide` there says what each is for. This skill is the judgement around
them. These are private notes about real people, so the care matters as much as the content.

## Care

- **Read only what the request needs.** `find_items` answers names alone. Open someone's file only when asked about
  them, and narrow it (`kinds`, `from`, `to`, `limit`) before reading everything.
- **Keep it here.** Never put what a file says into another app, a comment, an email or a shared item unless the
  person asks for exactly that.
- **Write what you were told.** Never invent a feeling, a judgement or a rating, and never soften or sharpen one.
  When the person did not say how someone seemed, leave `sentiment` out.
- **Some things are a human's.** No tool shares someone, marks a note to share or sends the summary email. Say so and
  where it is done, rather than looking for a way round.

## A catchup

1. **Before:** `read_person` with `kinds` catchup and a `limit` of 1 gives the last one, and what to bring up. Add
   `list_person_actions` for what is still open. Answer with a short list, not the file.
2. **After:** one `add_person_record` with everything: the headline, notes as `parts` with a heading each, `themes`
   of a word or two, and `actions` with who does each and when. Then `change_person_reminders` ticks what was covered
   and adds what is next.
3. Say back what you wrote in a line or two, so a mistake is caught while they remember the conversation.

Good or bad performance is its own record, with what happened and not only a verdict: it is what a review later
rests on.

## A journey

A plan for someone in phases, each with a few steps. Read their file for one that is already running, then add it with
one `add_person_record` of kind journey: a title, a date and the phases with their steps. Keep steps small enough to
tick, and plan only what the person asked for or agreed. Show the plan before you add it.

## A review

`add_person_review` starts a draft over a period. Read that period with `read_person`, draft strengths, areas to
improve and goals from records that are there, and pin the ones that show it with `change_person_review`. Name the
records each point rests on. The rating is the person's to decide, and so is completing it.
