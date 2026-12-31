# Sharing

As in every app. A person in your own space is only yours. One in a team's space is open to everyone in that team.

| Role        | Reads everything | Adds a comment | Ticks their own action | Changes records, reviews, Style | Shares, moves, deletes |
| ----------- | ---------------- | -------------- | ---------------------- | ------------------------------- | ---------------------- |
| Owner       | Yes              | Yes            | Yes                    | Yes                             | Yes                    |
| Editor      | Yes              | Yes            | Yes                    | Yes                             | As the index allows    |
| Participant | Yes              | Yes            | Yes                    | No                              | No                     |
| Viewer      | Yes              | No             | No                     | No                              | No                     |
| Outsider    | No (404)         | No             | No                     | No                              | No                     |

- A participant changes and removes only comments of their own.
- Only an owner or editor sees the summary email's preview.
- **Links need sign-in.** A person has no link that opens for anyone, and no Community post.
- **Before sharing or moving to a team** the dialog says plainly that every record becomes visible, how many there are, and to
  whom. The platform says it, so it is the same in every Explorer: the Share dialog above Create Pass, and a step before
  a move or a drop onto a team (`packages/explorer/src/dialogs/shows-a-team.ts`).
- The Share dialog's Require Sign In reads on and is held, and its words never mention embeds or guests: there are none.
