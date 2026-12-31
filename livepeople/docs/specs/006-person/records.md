# Records

A person's file holds records on one timeline, newest first by date, then by when they were made.

| Kind        | Holds                                                            |
| ----------- | ---------------------------------------------------------------- |
| Catchup     | Date, sentiment (five steps, or none), notes, themes and actions |
| Performance | Date, good or bad, notes                                         |
| Meeting     | Date, a title and notes. Nobody else is involved or told         |
| Comment     | Date and text                                                    |

- Every record keeps who added it and, through MCP or the CLI, which assistant did, and shows both.
- **Private by default.** A catchup's notes are in parts. Each part can be marked to share, and only a marked part can ever be
  in the [summary email](../013-workspace/automations.md).
- **Starting a catchup** shows the last one's notes, themes and open actions beside the new one, without leaving it.
- **Reminders** wait on the person. The next catchup shows them until each is ticked, or moved to the one after.
- **Actions** belong to the record they were agreed in. An action assigned to an account appears in that account's Inbox and
  opens its record. One list covers every person you can open, filtered by person and status.

## Making a person

Type any name, or pick someone from the teams you are in. Picking **copies** their name and, where the team shows it, their
email once. It makes no link to their account, shares nothing and tells no one. The copy stays as it is when they leave or
change. An email is optional and can be added later. Two people may each keep a file about the same person: livepeople
doesn't look for one or offer to merge.
