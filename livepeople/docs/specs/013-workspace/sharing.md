# Sharing

As in every app. A person in your own space is only yours, and whoever you have added to your My Work. One in a
team's space is open to everyone in that team.

**An assistant or a script only puts someone where nobody else reads them.** The API refuses a token that would start, copy,
move or unarchive someone into a team's space, or into the caller's own space once anyone else has joined it
(`403 needs_a_person`). If accounts can't say who is in it, nothing is made (`503 accounts_unavailable`).

| Role        | Reads everything | Adds a comment | Ticks their own action | Changes records, reviews, Style | Shares, moves, deletes |
| ----------- | ---------------- | -------------- | ---------------------- | ------------------------------- | ---------------------- |
| Owner       | Yes              | Yes            | Yes                    | Yes                             | Yes                    |
| Editor      | Yes              | Yes            | Yes                    | Yes                             | As the index allows    |
| Participant | Yes              | Yes            | Yes                    | No                              | No                     |
| Viewer      | Yes              | No             | No                     | No                              | No                     |
| Outsider    | No (404)         | No             | No                     | No                              | No                     |

- A participant changes and removes only comments of their own.
- Only an owner or editor sees the summary email's preview.
- **Links need sign-in.** A person has no link that opens for anyone, and no Community post. The index holds this for
  every person, with no rule to set or turn off, so a link names nobody to a visitor who is signed out.
- **Before sharing or moving to a team** the dialog says plainly that every record becomes visible, how many there are, and to
  whom. The platform says it, so it is the same in every Explorer: the Share dialog above Create Pass, and a step before
  a move or a drop onto a team (`packages/explorer/src/dialogs/shows-a-team.ts`). A folder's move and Share My Work? say it
  too when people are in them.
- The Share dialog's Require Sign In reads on and is held, and its words never mention embeds or guests: there are none.

## Kept private everywhere

One rule in the platform (`isPrivateFile`, `packages/index-client/src/connections.ts`) holds a person's file and its name
back at every door the apps share. The index refuses each as `private_file`:

- a public link, and turning Require Sign In off;
- connecting it into another file, or another file into it as a tab;
- sending it on to a plan, a knowledgebase, a diagram or a document, and Write It Up;
- starting a call about it, which would name a Space after them.

An agent's card made from a person is not stamped with them. A message a rule posts names the file "A person in livepeople"
unless whoever wrote the rule put the name in its words. A file connected from a person says the same on its share list.
Moving a folder that holds people into a team says how many go and what the team will read.
