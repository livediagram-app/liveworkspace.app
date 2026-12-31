# Records

A person's file holds records on one timeline, newest first by date, then by when they were made.

| Kind        | Holds                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| Catchup     | Date, start time and length (both optional), sentiment, a headline, notes in headed sections, themes, actions |
| Performance | Date, a title, good or bad, notes and themes                                                                  |
| Meeting     | Date, a title and notes. Nobody else is involved or told                                                      |
| Comment     | Date and text                                                                                                 |

- **Sentiment** is Rough, Tough, Okay, Good or Great, or not set.
- **A catchup can be a draft.** Save Draft keeps it, Finish Catchup finishes it. A draft counts towards nothing: not the
  rhythm, the mood line, a review or an automation, so its email can't be sent half written.
- **A performance entry can be saved from a catchup.** It is its own record, dated that day, and names the catchup it came from.
- Every record keeps who added it and, through MCP or the CLI, which assistant did, and shows both.
- **Private by default.** A catchup's notes are in sections. Each can be marked to share, and only a marked one can ever be
  in the [summary email](../013-workspace/automations.md).
- **Starting a catchup** shows the last one's notes, themes and open actions beside the new one, without leaving it.
- **The next catchup** can be planned: a day, a time and a length. The Timeline opens with it and what to bring to it.
- **Reminders** wait on the person. The next catchup shows them until each is ticked, or moved to the one after.
- **Actions** belong to the record they were agreed in. An action assigned to an account appears in that account's Inbox and
  opens its record. One list covers every person you can open, filtered by person and status.

## Making a person

Type any name, or pick someone from the teams you are in. Picking **copies** their name and, where the team shows it, their
email once. It makes no link to their account, shares nothing and tells no one. The copy stays as it is when they leave or
change. An email is optional and can be added later. Two people may each keep a file about the same person: livepeople
doesn't look for one or offer to merge.

A person also has a job title, a team, how they relate to you ("Reports to you") and since when, all optional and all typed.
Their picture is a pixel portrait drawn from the file's id: never a photo, and never worked out from their name.

## Style

Per person: a colour (Gold, Forest, Ocean, Ember, Graphite, Sky, Navy, Copper) and a backdrop (Dots, Grid, Lines, Plain). It
changes the banner, the Dashboard's widgets and the buttons. Gold and Dots to start with. There are no fonts.
