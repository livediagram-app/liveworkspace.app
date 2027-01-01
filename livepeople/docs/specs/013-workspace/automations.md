# Automations

Rules are the platform's (`@liveworkspace/automations`). livepeople adds what starts one: a catchup finished, a performance
entry added, an action created, an action overdue, the day before a catchup, and a review's period ending. It keeps the
shared ones: a schedule, by hand, an incoming webhook, a snapshot taken, someone joining, and a request for access.

- A step can use the item's name and link, and an action's text and due day. No note, sentiment, rating or theme is ever
  offered to a rule, and no step sends a record to a model.
- A step can take or go back to a snapshot, email, post through a connection someone added, wait, or branch. None writes in
  another app's file.
- **Only a person sets up what goes out of the file.** An assistant or a script can't save a rule that posts through a
  connection, or emails anyone but whoever keeps the file or whoever started the rule: it could write a private note
  into the words.
- What falls due is looked at once a day, at 08:00 UTC, and only on a day something does. A day already past when it was
  written down starts nothing, a nudge included: an action already overdue, a review of a period that is over, or an old
  catchup logged late. So does one a snapshot brings back. What falls due today still starts.
- Nothing starts for a file in the Trash or the archive.

## The nudge

When it has been longer than usual since the last catchup, whoever keeps the file gets one email, once a gap, if they can
still open it. It can be the day after, a number of days, or off, for each person.

## The catchup summary email

A rule can email a summary after a catchup. It is **off until set up**, and setting it up shows a preview of the exact email.

- It holds the date, the **agreed actions** and the **parts marked to share**. Nothing else exists in the function that
  writes it: it is given those three, never the catchup.
- It goes to the one address in the file, after a **finished** catchup, once. It says who it is from, wears the
  look of every livepeople email, and ends with a link to stop these emails. It never mentions that a file is kept.
- It never holds the sentiment, a performance entry, a theme, a reminder or an unmarked part.
- With no email for the person it isn't sent, and the rule says so.
- With no action and no marked part there is nothing to send, and nothing is.
