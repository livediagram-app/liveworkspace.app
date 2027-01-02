# Timed Changes

A **timed change** is a change to what a published site says that a rule puts up and takes down by itself: a notice
that the shop is closed for the holidays, opening hours that read "Closed for Christmas" for a fortnight, a Book Now
button that becomes Sold Out. This spec is what one may change, how only that change goes live, how it comes down, and
where people see and stop it. The rules themselves are [Automations](../013-workspace/automations.md); what a publish
is, is [Publishing](publishing.md). The implementation detail is in the [blueprint](blueprints/timed-changes.md).

## The layer

- **A timed change is laid over the last published copy, never over the draft.** Every publish keeps the site it
  published (and what its connected sections and media held) in a private file beside its build. Going up takes that
  copy, applies every change that is up, in the order they went up, builds it and makes it live. Coming down leaves
  that change out and builds again. Nobody's unfinished edits are read, so none can go live, and there is nothing to
  put back: the page is the published one again.
- **What was there is kept only to show and to compare.** It is never written anywhere.
- **A person's publish** carries the changes that are up, on top of the new copy.
- **Two on one part:** the last to go up shows. When it comes down the other shows again.
- **Roll Back** restores that version's own copy, then applies what is up now, so an old closure can't come back. With
  nothing up, and a version that had nothing on it, it is the instant switch it always was. A version from before
  copies were kept is refused while something is up, and says to take it down first.
- **A site last published before this** has no copy kept. Its first timed change waits and says "Publish once first,
  so this can go live by itself.", with Publish.
- **Show or Hide a Section** made from now on goes live the same way (`live`). A rule made before keeps working as it
  did: it changes the draft, and Publish Site sends it.

## What a rule may change

| Step                      | Kind          | Changes                                                                     |
| ------------------------- | ------------- | --------------------------------------------------------------------------- |
| **Change Part of a Page** | `change_part` | one part's **words**, **picture** (its address and description) or **link** |
| **Show a Notice**         | `show_notice` | a bar across the top of every page: words (200 letters) and one link        |
| **Put It Back**           | `put_back`    | takes down what this rule, or another one on the site, put up               |

- Never code, scripts, a form's fields, a page's address or a setting. Words are escaped exactly as typed words are; a
  link goes through the site's own link check, and one to a page that is gone counts as a part that is gone.
- Changing a part that has different words on a tablet or phone changes them at every size. A part of a component
  changes wherever the component is used, as editing it does, and the panel says so.
- **The notice** is drawn in the site's own dark and light colours, pushes the page down, is the first thing on the
  page for a screen reader, and has no close button.
- **A part since deleted** from the published site is left out and said. The rest still goes up. With nothing left,
  nothing is published.

## Dates

- **On a Date** with an end puts a change up and takes it down; **Every Year** does it again each year
  ([the platform's](../../../../liveworkspace/docs/specs/018-automations/automations.md#triggers-every-app-has)).
  Times are in the rule's time zone, which is shown under the dates when it isn't the reader's own. A new timed change
  takes the zone of the site's other timed changes, else its maker's.
- **Going up late:** a publish that fails is tried again every 20 minutes for 24 hours, and never after its own end.
- **Coming down has no cut-off.** It is tried every 20 minutes until it works, whatever the hour's publishes, the
  month's runs or the rule's own state. An archived site is still on the web, so what is up there still comes down on
  its day, and nothing new goes up until the site is brought back.
- **The owner is emailed** at the first failure, and each day after while something that should be down still shows.
- **A rule turned off or deleted** while its change is up takes it down. One paused because its author lost access
  keeps its end: it still comes down on time. One edited while it is up shows the edit.
- **An every-year change** goes up again unless told not to. Its owner is emailed a week before, with the words.

## Runs and limits

- Two automation runs for a change with an end, both taken when it goes up, so a used-up month can never leave a
  notice showing. Every year is two a year. Taken down by hand costs nothing more. A change with no end takes one, and
  the rule that puts it back takes its own.
- A suggestion waiting for a person takes its run when it is suggested, and nothing when it is put live.
- Rules' 20 publishes an hour hold for going up. Coming down may always go.

## Words from outside

**Outside** is any value from a form answer, a card or other connected content, an incoming webhook, a comment, a
person's name or another app's rule, and any AI text. Only the date, the rule's own name and the site's own name, link
and address are not.

- A step whose words hold an outside value is never put live without a person's yes. This is decided when the rule is
  saved and again when it runs; the switch (**Ask a Person First**) is locked on in the builder, and a request that
  turns it off is saved with it on.
- Whoever can edit the whole site is asked, in the Publish panel, by a phone notification and by email: **Check these
  words before visitors see them**, with what is live now and what it would become. **Put Live** or **Don't Use**.
- **The yes is for those exact words.** If the rule runs again with others, the newest replaces the older and is asked
  afresh. One nobody answers is dropped after 7 days. One not used can still be put live.
- **A yes whose publish failed** is tried again like any change. **Don't Use** before it is up calls that off.
- A rule whose words are its author's own may ask first too.

## Who may do what

| Role                                               | Timed changes                                                           |
| -------------------------------------------------- | ----------------------------------------------------------------------- |
| **Editor** of the whole site, signed in            | Makes, previews, approves, puts up and takes down                       |
| An Editor signed out, or through a link to one tab | Nothing: the api refuses                                                |
| **Participant**                                    | Reads what is coming, what is showing and when it ends; presses nothing |
| **Viewer**                                         | Nothing                                                                 |
| An API token of an Editor                          | Makes and takes down rules; never approves words from outside           |

## Closed for the Holidays

One window with the page in it, opened from Templates, the Publish arrow and Describe a Rule. It holds the two dates,
the words (written from the dates until they are typed in), what else changes while it is up, and Every Year. Opening
hours are offered only when the page has a part that reads like hours. It writes an ordinary rule: On a Date with an
end, Show a Notice, and a Change Part of a Page for each other part.

- **The same window for three templates.** Sale or Offer and Summer Opening Hours open it too, each under its own name
  and with its own words, dates or hours filled in ([Templates](../013-workspace/automations.md#the-screen)). **Show a
  Hidden Section** is offered with what else changes, where the site has one. **Open in Builder** takes what is set
  there on as an ordinary rule.
- The end must be after the start ("Pick a date after it goes up."), the words not empty and at most 200 letters.
- With Every Year on and a year or a weekday in the words: `This says "Friday". That will be wrong next year.`

## Picking a part

**Press It on the Page** outlines and names the part under the pointer ("Button · See the Menu"). Tab moves, Enter
picks, Esc stops. **Pick From a List** is the same parts as a list. Words that come from a plan, a knowledgebase or an
article, a form's fields and anything in a hidden section can't be picked, and say why when pressed.

## What people see

Each timed change is one card, the same in the Publish panel, the editor and the dashboard:

| State                  | When                                     | Offers                                  |
| ---------------------- | ---------------------------------------- | --------------------------------------- |
| **Coming up**          | before its day                           | Preview, Turn Off                       |
| **Showing now**        | it is up                                 | Preview, Take Down Now                  |
| **Taken down**         | 7 days after                             | See in History                          |
| **Check**              | a week before an every-year one          | Looks Right, Change Words               |
| **Late**               | it went up after its time                | See Run, Take Down Now                  |
| **Still trying**       | its publish failed                       | Try Now                                 |
| **Missed**             | a day of failing, or no runs             | Put Up Now, only while its end is ahead |
| **Couldn't come down** | its publish failed at the end            | Take Down Now                           |
| **Words deleted**      | one of several parts is gone             | Pick Another                            |
| **All deleted**        | nothing left to change                   | Pick Another                            |
| **Not published**      | the site isn't live, or has no copy kept | Publish                                 |
| **Two at once**        | another change covers the same part      | See Both                                |

- **The Publish panel** lists Waiting for You, then Timed Changes, then what gets published, under which it says
  "Timed changes go live by themselves and never take these with them." With none, neither section is shown.
- **The editor's page** shows the notice as an outlined bar that can't be typed in; pressing it opens its card. A
  covered part shows the page's own words with a tag, so people always edit their real words.
- **These Words Are Covered.** Publishing an edit to a covered part asks once, for each: **Show Mine When It Comes
  Down** (chosen) or **Show Mine Now**, which stops the rule changing that part and leaves the rest up. A publish by a
  rule or an agent takes the first without asking.
- **Preview** has a date: the page as it will look that day, as it is live or with the draft's edits, each change
  outlined.
- **History** names the rule ("Closed for the Holidays put up a notice") with Take Down while it is up.
- **Unpublishing** keeps the rules, which wait.

## Not in scope

Changing a layout or adding a section by rule, more than one notice showing at once, and a notice on chosen pages only.
