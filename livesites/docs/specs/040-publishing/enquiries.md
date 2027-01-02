# Enquiries

What a visitor sends through a site's Contact form is kept in the site first and sent on second, by an ordinary rule of
[Automations](../013-workspace/automations.md). Nothing that happens to a rule, an email, a plan or the month's runs can
lose an answer. How the form posts and what is checked first is [Hosting](hosting.md#contact-answers)'s; how the section
looks is [Section library](../030-site/section-library.md#where-the-answers-go)'s.

An **enquiry** is one answer to one Contact form. A **place** is somewhere a rule sends it: an email, a card in a plan,
a channel, a Space, a web address.

## How an answer travels

1. The visitor sends. The person check, the honeypot and the limits run first. Stopped there: nothing is kept and no run
   is used.
2. The answer is written to the site's own storage as **Not Sent**. If that write fails the visitor is told it couldn't
   be sent, and gets what they wrote back.
3. The visitor is thanked. Thanks means "kept", not "delivered".
4. The site starts **Contact Form Answered** with the enquiry's id only. What was written is read from the kept row when
   a step runs, so no answer stands in the queue, in a Wait or on the Audit Trail.
5. How each place went is written on the enquiry. Every place reached: **Sent**. Any not: **Not Sent**, with the reason.
6. No rule, a rule that is off or paused, the month's runs used or a day's limit: it stays Not Sent and the owner is
   told.

**Sent once.** The enquiry's id is the post's own id, so a second press or a refresh is the same enquiry. Each place is
noted as it is tried, so one already reached is never sent to again by itself. An email that left with no answer about
whether it arrived is not sent again by itself either: the enquiry says so, and a person may send it on. What a rule
sends after a Wait is a place of its own, so Follow Up if Nobody Has Replied reaches someone who already had the answer.

**Nothing waits for ever.** An enquiry older than 2 minutes with no result (the site restarted, the queue was full) is
started again, looked for every 10 minutes. The site is woken for that only while one waits.

## What it costs

| What                                                           | Automation runs    |
| -------------------------------------------------------------- | ------------------ |
| An answer, to any number of emails, plans and Spaces           | 1                  |
| Each Slack, Microsoft Teams or web address step                | 1 more             |
| Follow Up if Nobody Has Replied (a Wait, then an email)        | 1                  |
| Sending on by hand, to any place                               | 0                  |
| Spam the checks stopped, a No Match, or an answer with no rule | 0                  |
| The same answer tried again tomorrow after a day's limit       | 0, it paid already |
| The email that says enquiries are waiting                      | 0                  |

The panel says it for the form as it is set: "1 run for each answer. 41 of 250 used this month.", the numbers read from
the owner's plan.

**A day's limit** (emails to typed-in addresses, steps in other apps, a site's runs a day) leaves the enquiry Not Sent
with "Today's limit is reached. It goes by itself tomorrow.", and it does, soon after the day turns (UTC). An hourly cap of a
connection is tried again an hour later. No limit is raised for a form.

**A month that ran out** does not send what gathered when the next one starts: the owner sends those on, which is free.

## The form's rule

Every form has one ordinary rule, **Contact Form Answered** for that form, with a step for each place. One rule, so one
run however many places.

- **A new form emails the owner straight away.** Its rule is made the first time the form is met: its settings opened,
  the site saved with it, published or answered. Nobody sets anything up.
- **It is found by what it does**: its trigger and this section's id. The switches in the form's settings change it only
  while it is plain steps in a row, each a place. With a condition, an If / Else, a Wait or any other step, or with two rules
  for the form, the settings list where answers go and offer **Open Rule**. They never rewrite a rule they can't show.
  A rule that sends nothing until a Wait is past (Follow Up if Nobody Has Replied) doesn't count as a second one.
- **Switched off on purpose stays off.** The site remembers that a form has had its rule, so deleting the rule, or
  turning every place off, is never undone by opening the site again.
- **If one step fails, the others still go.** For this trigger alone. The run is then Failed, and ten in a row pause
  the rule as ever. A plan the rule's author can no longer edit is a failed step, not a pause at once, since the
  email beside it still works.
- **The rule acts as whoever made it.** When that person can't edit the site any more the rule pauses at once, and
  anyone who can edit it may take it over.
- **An email to the owner is always sent**, whatever they chose for notification emails: it is the form's own, turned off
  at the form. Email Addresses get theirs with the platform's unsubscribe link and daily limits.
- **A visitor's address is never who a rule emails.** It may only be where replies go (**Replies Go To: The Visitor**).
  Otherwise a form would be a way to send mail to strangers. The server refuses it.

These rules are made even on a site that holds as many as it may.

## The form's settings: Where Answers Go

In the section's Design panel, under Look. Two switches, **Email** and **Plan**, then **Add Another Place**.

| State                      | Says                                                                                                                                                                | Offers                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Email on                   | "To <owner's email>. Reply to it and the visitor gets your answer."                                                                                                 | See Enquiries, Open Rule          |
| Plan on                    | the plan, its card type and its status; "Each answer becomes one card, every answer in its own field."                                                              | the same                          |
| Plan pressed, no plans     | **No Plans Yet** "Make one set up for this form: its fields, and a board of New, Replied and Done."                                                                 | Create a Plan for Answers         |
| Another place              | a row for each: its name and what it is                                                                                                                             | Remove                            |
| Nowhere to go              | **Answers aren't sent to anyone** "They are kept in Enquiries for 90 days, and we email you once a day while any are waiting."                                      | Send to My Email, See Enquiries   |
| Month's runs used          | **This month's automation runs are used** "3 answers are kept and not sent. New ones are kept too, and we email you once a day. Sending starts again on 1 January." | Upgrade, Send 3 On, See Enquiries |
| Paused                     | **Paused after 10 failures in a row** and what failed, "10 answers are kept and not sent."; on the picker "This plan can't be reached. Pick another."               | Resume, See Why, Open Rule        |
| Off                        | **Off. Answers are kept, not sent.** "2 are waiting in Enquiries."                                                                                                  | Turn On, Send 2 On, Open Rule     |
| Its author can't edit      | **Paused: <name> can't edit this site now** "A rule sends as whoever made it. Take it over and it runs as you."                                                     | Take Over Rule, Open Rule         |
| A rule of the person's own | **Your own rule sends these** and a row for each place, with "When it says “cake”" or "Everything else"                                                             | See Enquiries, Open Rule          |
| Just moved over, once      | **Your answers go where they did before** "A rule sends them now, so you can add more places. Each answer uses 1 automation run."                                   | Got It, How Runs Work             |
| A site in this browser     | **Sign In to Get Answers** "Visitors can't send this form until the site is in your account."                                                                       | Sign In                           |
| A change that didn't save  | the switch goes back; "Couldn't save that. Check your connection and try again."                                                                                    | the switch                        |

**Add Another Place** opens: Slack ("Post it in a channel"), Teams ("Post it in a channel"), Another Person ("Email
someone else too"), Another Tool ("Send it to a web address") and Build a Rule ("Different answers to different
people"). The line with the runs stands at the foot. On a phone it is the same group in the section's sheet, every
target 44 px high. **Create a Plan for Answers** is [the same as ever](../030-site/section-library.md#where-the-answers-go).

**What Gets Published** says what a visitor can't: "The form on Order isn't sent to anyone. Its answers are only kept in
Enquiries." (Show Me), and "3 answers are waiting in Enquiries. They were kept, not sent." (See Them). Neither stops a
publish.

## Enquiries, the window

**Enquiries** in the Tools menu beside Automations; also from the form's settings, the Publish panel, the emails and the
site's dashboard. "Every answer to this site's forms, kept here whether or not it was sent."

- **The list**: who wrote, how it starts, which form, when, and a pill: **Not Sent** (a clock), **Sent** (a tick),
  **Replied** (an arrow). All, Not Sent and Not Replied filter it; a Form picker when there are two or more; a search
  through everything written. 50 at a time, newest first.
- **One enquiry**: every answer under its question, as the question was worded then; where it went, place by place.
  **Reply** opens the person's own mail app at the visitor's address. **Mark as Replied**. In its menu **Send On** and
  **Delete**, which asks first. Not sent says why and until when: "It is safe here until 8 March 2027. Sending it on by
  hand uses no run."
- **Send On**: "Send 1 Enquiry On", "By hand, so it uses no automation run.", with the form's places ticked. **Send All 3
  On** does several. With no place on the form, the owner's email is offered. Sending on works with the rule off, paused
  or gone; it is the rule's author who acts, or the person pressing once that author has lost the site. Connections keep their
  hourly caps.
- **Download as CSV**: a column for each question, a row for each enquiry. A cell that starts with `=`, `+`, `-` or `@`
  is written so that a spreadsheet reads it as text.
- **Foot**: "Sent answers are deleted after 30 days, unsent ones after 90. Only people who can edit the whole site see
  them."
- **Empty and failed**: **No Enquiries Yet** (Show the Form); **Every Enquiry Was Sent** (See All 14); **No Enquiry
  Matches “hampers”** (Clear Search); **Couldn't Open Enquiries** "They are safe." (Try Again). Loading is the list's
  shape.

## Telling the owner

While any enquiry is Not Sent the site's owner is emailed: at once for the first, then once a day, "3 enquiries are
waiting for you", with why and a link to the window. It holds nothing a visitor wrote, is free and is no rule's. A site's
owner who has left its team is not told; then it is whoever last saved the form's rule, while they can edit the site.

## Who can read them

Anyone who can edit the **whole** site, signed in, in person (owner, 2026-12-31). The server refuses everyone else at
every door:

| Who                                                                 | Enquiries    |
| ------------------------------------------------------------------- | ------------ |
| Owner, Editor of the whole site, signed in                          | Everything   |
| Editor through a link to one tab; Participant; Viewer; comment-only | Nothing: 403 |
| A guest, with any link                                              | Nothing: 403 |
| An API token, whoever's                                             | Nothing: 403 |

An assistant reads a site's rules, never what visitors wrote.

## How long they are kept

Deleted by themselves **30 days after they are sent, or 90 days after they arrive if they were not** (owner,
2026-12-31). Marked as Replied changes neither. Once its day has come an enquiry is never shown again, and the row goes
within a day. They go at once when deleted by hand, and with the site when it is deleted for good.

They are in no snapshot, copy, duplicate, exported file, template, Community post or Download Your Data, and in nothing
an agent reads: they are the site owner's visitors' words, not the site.

**Limits.** One enquiry holds up to 96 KB. A site keeps up to 5,000. At the 5,000th the oldest **Sent** one makes room.
If all of them are unsent, none is dropped: the new visitor is told their message couldn't be sent and gets it back, and
the owner's daily email says Enquiries is full.

## Forms made before this

Until January 2027 a form's place was a setting on its section (`sendTo`): the owner's email, or one plan.

- Each form gets **one rule with the same place**, the first time it is met: opened, saved, published or answered. A
  plan's rule is made as the person who chose the plan, an email's as the owner.
- A published site needs no new publish. The api goes by the section's id. What the live site was published with decides
  the place, since that is where its visitors' answers went; the saved setting decides for a form that was never
  published.
- The rule and the note that the form has moved are written in one transaction, with the first answer when that is what
  met it, so no answer is ever sent both ways or neither.
- A site rolled back, restored from a snapshot or imported with the old setting in it is the same: a form that has its
  note keeps its rule, one that has none gets it from the setting. **A copy** carries the rules turned off with their form
  and place left to pick, as every copy does, and each of its forms gets a rule of its own that emails the copy's owner.
  Nothing of the first site's is ever sent to.
- The setting is read for this alone, and never written or shown.
