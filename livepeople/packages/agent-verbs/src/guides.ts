// How-tos the CLI prints when asked (livepeople/docs/specs/015-api/mcp.md).
export const GUIDE_TOPICS = {
  catchup: {
    summary: 'get ready for a catchup, write it down, follow it up',
    text: `A catchup

Before it, see the last one, and what to bring up:

  livepeople person view "Priya Nair" --kind catchup --limit 1
  livepeople action ls "Priya Nair"

Write it down. Give --note, --action and --my-action once for each:

  livepeople record add "Priya Nair" catchup --sentiment good --headline "Ready for more" \\
    --note "Course: wants to try public speaking" --action "Book it by 2027-01-10" \\
    --my-action "Find a budget" --theme Growth

Add --draft while it isn't finished. Notes are private: only a human marks one to share, in
livepeople. A catchup written here never sends the summary email.

Afterwards, tick what was covered and add what is next:

  livepeople reminder set "Priya Nair" --tick "How is the course?" --add "Ask about the talk"
  livepeople action done "Priya Nair" "Book it"`,
  },
  change: {
    summary: 'change a record or a review without losing what someone else wrote',
    text: `Changing what is there

person view prints each record's id and version (v3). Say which version you read:

  livepeople record set "Priya Nair" 9c2e --version-read 3 --headline "Ready for more"

If it has changed since, nothing is saved, and you are given the newer one. What you don't name
stays as it is: --note and --action add, --remove-note and --remove-action take away.

An id can be the start of one. A person is a name, the start of an id, or a link.`,
  },
  review: {
    summary: 'start, write and complete a performance review',
    text: `A review

Start one over a period, and read everything in it:

  livepeople review add "Priya Nair" --start 2026-07-01 --end 2026-12-31
  livepeople person view "Priya Nair" --from 2026-07-01 --to 2026-12-31 --limit 200

Write it, and pin the records that show it:

  livepeople review set "Priya Nair" 1e7d --version-read 1 --strengths "Calm under pressure" --pin 9c2e

Completing it needs a rating, and keeps the scale as it is that day. To change a completed review,
set --status in-progress first. Free keeps two reviews a person.`,
  },
  rules: {
    summary: 'list, add, test and run Automations rules',
    text: `Automations rules

Rules run on a person's file by themselves: when something happens, if conditions hold, then steps.

  livepeople rule ls "Priya Nair"
  livepeople rule get "Priya Nair" "Tell me about overdue actions"    its body as JSON
  livepeople rule add "Priya Nair" rule.json
  livepeople rule test "Priya Nair" "Tell me about overdue actions"   what it would do, nothing changed
  livepeople rule log "Priya Nair" --limit 5

A token never saves a rule that emails the person their summary, or goes back to a snapshot: a
human does those in livepeople.`,
  },
} as const;

export const GUIDE_TOPIC_NAMES = Object.keys(GUIDE_TOPICS) as (keyof typeof GUIDE_TOPICS)[];
