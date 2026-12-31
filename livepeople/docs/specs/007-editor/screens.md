# The Editor's Screens

One person is one page, `/person/<id>`. The header holds the logo, the person's name with who can see them, Share and your
account. The foot holds the views (Timeline, Year, Dashboard, Performance) with Search, Settings and Inbox at its right. The
view you are on is in the address (`#v=year`), and `#r=<record>` opens that record on the Timeline.

An account is needed: someone signed out is sent to sign in and brought back.

## Timeline

The main view.

- **The banner** is this year's mood line: a dot a catchup, a face on the lowest and the latest, and a word on the longest
  gap when a tough one followed it. With no catchup this year it is the plain band. Under it: the portrait, name, job title
  and team, how they relate to you, the rhythm and since when, then Connect File, Log Catchup and More.
- **The next catchup**: its day, what to bring up (reminders), what is still open and what was said last time. Start Catchup
  opens a draft. With no rhythm and nothing planned, it isn't shown.
- **The composer** adds each of the four kinds.
- **Records** are grouped by month, newest first. Months load as they are scrolled to.
- **Beside them**: open actions, Performance, What Keeps Coming Up and Connected Files. An empty one isn't drawn.

## Dashboard

Connected files as live embeds, each read with the reader's own access, then the last six catchups, the next one and open
actions. A file can be connected or created here. Someone without access to a file sees that they have none, never its name.

## Performance

The reviews, and the one open: its period, what was pulled in, the rating, the four written parts and the evidence, where a
star pins a record. Saved as it is typed. Completing needs a rating. A completed one is read-only until it is reopened.

## A catchup

A panel over the page, whole screen on a phone. The last catchup, reminders and open actions stay beside it. It saves as it
is typed; Finish Catchup makes it count. Each part of the notes has a switch, Share in Summary, off to begin with.

## Widths

| Width            | Timeline                                      | Dashboard                          |
| ---------------- | --------------------------------------------- | ---------------------------------- |
| Under 640px      | One column, a bar with Log Catchup and others | One column                         |
| 640 to 1099px    | One column, cards two across                  | One column of files, then the rest |
| 1100 to 1999px   | Records and a 352px side column               | Files and a 340px side column      |
| 2000px and wider | Four columns                                  | Files three across, 440px side     |

Very wide screens gain columns. Nothing is stretched, and the page stops at 2,560px.

## Who sees what

Every control asks `can` (`@livepeople/people`) for the reader's role, the same check the server makes. A viewer has no
composer, no ticks and no More; a participant can add a comment and tick what is theirs.

## Two people at once

There are no live cursors. An open page asks for changes when it is returned to and every 30 seconds while it is looked at.
A write carries the version it was made on; when someone else saved first, theirs is shown and what you typed is kept to
save again.
