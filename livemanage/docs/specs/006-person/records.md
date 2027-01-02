# Records

A person's file holds records on one timeline, newest first by date, then by when they were made.

| Kind        | Holds                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| Catchup     | Date, start time and length (both optional), sentiment, a headline, notes in headed sections, themes, actions |
| Performance | Date, a title, good or bad, notes and themes                                                                  |
| Meeting     | Date, a title, notes and actions. Nobody else is involved or told                                             |
| Comment     | Date and text                                                                                                 |
| Journey     | The day it starts, a title, phases of steps, and the actions steps became ([Journeys](journeys.md))           |

- **Sentiment** is Rough, Tough, Okay, Good or Great, or not set.
- **A catchup can be a draft.** Save Draft keeps it, Finish Catchup finishes it. A draft counts towards nothing: not the
  rhythm, the mood line, a review or an automation, so its email can't be sent half written.
- **A performance entry can be saved from a catchup.** It is its own record, dated that day, and names the catchup it came from.
- Every record keeps who added it and, through MCP or the CLI, which assistant did, and shows both.
- **Private by default.** A catchup's notes are in sections. Each can be marked to share, and only a marked one can ever be
  in the [summary email](../013-workspace/automations.md).
- **Starting a catchup** shows the last one's notes, themes and open actions beside the new one, without leaving it.
- **The next catchup** can be planned: its day only, no time or length (Thomas, 2027-01-01). The Timeline opens with it and what to bring to it.
- **Reminders** wait on the person. The next catchup shows them until each is ticked, or moved to the one after.
- **Where actions go** is chosen once for each person in Details: **My Inbox** (to begin with), **Stay in This File**, in nobody's Inbox and on no board, with no email or notification to whoever one is for, or **A Plan Board**, a board and
  column of a plan in liveplanner, which can be made there and then. Choosing a board sends every open action and each new
  one as it is agreed, while someone who can edit has the page open. One that became a card shows where it is and leaves the
  Inbox. Finishing the card doesn't tick the action. Whoever can open the plan can read the action, and nothing else. So
  only a person chooses a board: an assistant or a script can't.
- **An action of its own** is added from the Actions tab, for what was agreed outside a catchup, a meeting or a journey (Thomas,
  2027-01-01). It is a record holding exactly one action, and its card on the Timeline can be ticked.
- **Actions** belong to the record they were agreed in. An action assigned to an account appears in that account's Inbox and
  opens its record. It can go to anyone in the space the file is in, a person's own space included, and they get an email and a
  phone notification while they are in it
  ([Who is offered, and who is told](../../../../liveworkspace/docs/specs/003-accounts/own-space.md#who-is-offered-and-who-is-told)). One list covers every person you can open, filtered by person, with the finished ones folded away.

## Making a person

Type any name, or pick someone from the teams you are in. Picking **copies** their name and, where the team shows it, their
email once. It makes no link to their account, shares nothing and tells no one. The copy stays as it is when they leave or
change. An email is optional and can be added later. Two people may each keep a file about the same person: livemanage
doesn't look for one or offer to merge.

Everyone has a team, which groups them in the sidebar: New Person and Details ask for one (Thomas, 2027-01-01), and someone made
in a team's space starts with its name. A file from before, or made through the API, may have none until Details is next
saved. They also have a job role (picked from a list or typed, which suggests [journeys](journeys.md)), how they relate to you ("Reports to you") and since when, all optional. The team
is typed, or picked from the teams you are in, which copies its name. It is only a label: it shares nothing with that team, tells
nobody in it, and stays as it is when the team is renamed.
The teams offered are those your sign-in names, in the order [roles](journeys.md#suggestions) are. Your own space isn't a team, so it
isn't one of them. Signed out, offline or in no team there are none to offer, and the field is plain typing with no list and no error.
Until you add a photo their picture is their initials, on the colour of their file. Never a drawn face: one guesses at
somebody (Thomas, 2027-01-01).

**A photo** is optional, added while making them or later in Details, which can also change or remove it. It is kept by
liveworkspace's [media service](../../../../liveworkspace/docs/specs/006-media/media.md), in the Image Gallery of the space
the person is in: the team's, or your own. The file holds only its id (`details.photo`). Someone kept Offline has no gallery, so
a small copy (512px) is kept inside their file in this browser. Sync puts it in your gallery, and Take Offline brings a copy back.

- It shows wherever the portrait does on a person's page, and beside them in the sidebar.
- Whoever can open the person can see it, a share link included. It is served through the person, never by its id alone.
- A photo is only taken from a gallery whoever sets it can see. Any other id is refused.
- livemanage's API serves the Explorer's Image Gallery too (`/api/images`), as every app's does.
- The person reports it as in use, with those its snapshots name, so it isn't cleaned up. Removing it leaves it in the gallery.

## Style

Per person: a colour (Gold, Forest, Ocean, Ember, Graphite, Sky, Navy, Copper) and a backdrop (Dots, Grid, Lines, Plain). It
changes the banner, the cards and the buttons. Gold and Dots to start with. There are no fonts.
