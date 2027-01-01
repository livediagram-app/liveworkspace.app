# Deleting and leaving a space, always having one, and the default space

Any space can be deleted by an admin of it, or left by anyone in it, a person's [own space](own-space.md) included. Two
things always hold: **everyone has a space**, and **every file has a home**.

## The last space

- **Nobody may delete or leave the last space they have** (`409 last_space`; owner). The page says so beside the button:
  "It’s the only space you have. Make or join another first."
- **Only the person deleting or leaving is checked.** Someone an admin removes from their last space, or whose last space
  an admin deletes, gets a **new, empty one of their own** in the same write, whatever the
  [cap](accounts.md#teams) on spaces: a space of one's own is never counted by it.
- **What counts** is the spaces a person has joined. An invitation doesn't, nor does a space an organisation's admin can
  only look into. A My Work [not converted yet](own-space.md#converting-the-ones-from-before) counts: it is always there.
- **It holds however much happens at once.** Each rule is part of the write that would break it, never a look before it, so
  two people, or one person in two tabs, can't together leave someone with no space, or a space with no admin.
- **An organisation's admin** may delete a space of it they aren't in, their own last space or not: they lose none by it.

A new space works at once: the index and the apps ask accounts about a space a token doesn't name.

## A person's own space

It is deleted and left by the rules of any other, with these differences:

- **It is refused while it is being converted** (`409 own_space_not_ready`: "This space is still being set up. Try again
  later."), and so long as it is a My Work not converted at all (`409 my_work_fixed`, `409 owner_of_my_work`). Nothing is
  changed or lost by a refusal.
- **Alone in it, its person deletes it rather than leaves it** (`409 delete_instead`), as deleting is what asks about the
  files.
- **After it, the person has no space of their own**, only the others they are in. They get one again when they need it:
  files are due back to them, or they lose their last space.
- **A guest can't delete theirs.** They have no account, and no route takes them.

Someone still in a space made for another person, who has left it, has an ordinary space: it still can't join an
organisation.

## Where the files go

**A deleted space gives each file back to whoever made it**, in their own space, made for them if they have none (owner).
Other people in that space see it there. A file whose maker's account is closed goes to whoever deleted the space. The
rest is [A deleted team](../004-index/one-explorer-contracts.md#a-deleted-team).

**Someone deleting their own space chooses what happens to the files they made there** (owner):

| Choice                   | What happens                                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| **Move Them** (selected) | To another space they are in, which they pick. Folders, the Trash and the space's Archive go along                         |
| **Delete Them for Good** | Gone at once, not to the Trash. The dialog says how many, that it can't be undone, and asks for a tick before it lets them |

- With one file the choices read **Move It** and **Delete It for Good**. Who sees a space is said once when the files and
  new files go to the same one. A long space name is given whole under its picker on a phone.
- Both dialogs, delete and leave, start with focus on **Cancel**.
- Whoever loses to another's delete, leaving or deleting, reads "This space has already been deleted." and is taken off
  its page.
- Files others made there go back to them either way. The dialog says how many.
- **Files other people may have made are said apart.** One made before the index kept who made each file, in a My Work other
  people were in, can be
  [nobody's for certain](own-space.md#converting-the-ones-from-before). Delete Them for Good says how many of the files those
  are, and the tick names them too. The server holds to it: it deletes nothing unless it is sent the number of them that it
  counts itself (`409 files_changed { files, unknown }`). **Move Them** takes them along, still marked.
- **What only they see is never moved.** Files archived before spaces had an Archive are their owner's alone. In the space
  the rest goes to, others could open them, so they stay as they are, and the person is given a space of their own for them
  when they have none: they find, open and bring them back there. They are in the number, and go with the rest when it is
  deleted for good.
- **The count is a promise.** Deleting for good takes exactly the files that were counted. If the number is another by the
  time they press, nothing is deleted and the dialog says the new number (`409 files_changed { files }`). A file that
  arrives in the moment after goes home to its maker instead.
- The count is every file they made there: live, archived and in the Trash. One somebody else made while the space was a My
  Work isn't among them, and goes home to that person
  ([who made it](own-space.md#converting-the-ones-from-before)).
- Pictures and saved shapes that no file uses go with the space, or move with the files, still for only them to see. Deleted
  for good, nobody sees them again, whatever their token says, and the daily run takes them.
- **What is private to somebody else stays theirs.** Pictures and shapes only another person sees in that space go to that
  person's own, for only them to see, whichever was chosen.
- Whoever leaves a space other people are in leaves their files in it, as in any space.

**No file is lost on the way.** The space's end and the choice are written together, and what happens to the files follows
in steps that can be run again and pick up where they stopped. Once they have all been done the choice is over: a file that
turns up in the old space after that goes home, and nothing is moved or deleted a second time. Until its files have gone where they belong the index goes
on holding them under the space, for nobody else to open.

## Closing an account

The page says so: everything that is only yours is deleted, and a space with other people in it carries on without you.

In their own space, files other people made while it was a My Work go home to those people, as from any space that closes.
Files that nothing says who made go with the account, and Delete Account says so before it asks for the code.

A space other people are in carries on (owner). If the person closing was its only admin, whoever has been in it longest
becomes one, and that holds when several people go at once. One nobody else is in goes with the account. A My Work not
converted yet with other people in it is converted first, so that it can carry on too; when a service can't confirm it, the
account stays open (`503 own_space_unavailable`). So it does while files of a space they deleted are still being moved
(`503 files_moving`).

**When that one conversion happens.** It is the only one made while the switches are off, and only for a My Work with somebody
else in it:

- **As the account closes**, after everything that can refuse the close: the code is right, no files of theirs are still
  moving, and their Google Drive syncs have stopped. Only then, and just before the code is used up.
- **When an app asks whether it may delete its own part** (`POST /api/auth/delete-account/check`), once the code is right and
  no files are still moving. The app deletes straight after, so it can't wait for the close.

An account that stays open before that point is not converted. One that stops part way (a service can't confirm it, or the
person goes no further) is **finished by the cron**, 20 minutes on, when no token is left that doesn't name the space. Until
then everyone opens what they could before, and the space can't be deleted or left (`409 own_space_not_ready`); after it, it
is an ordinary space.

## The default space

**Each person has a default space for new files**, their own to begin with.

- **It is where a file goes when nothing says where**: New, templates, kits, a copy made from a link, the API, the CLI and
  an assistant. A folder, a space (`teamId`, `personal`) or the top of one, chosen by the person, always wins, and so does
  a [default folder](../004-index/one-explorer-contracts.md) for that kind of file.
- **It is changed in Settings**, under Profile, New Files, **Default Space**. The list says who sees into each space: what is
  made in a shared one is seen by everyone there. A pick is saved at once.
- **New on a space's own page makes the file there.** The page of a person's own space names it whenever their default is
  another, so what they make while looking at their private space never lands in a shared one.
- **Deleting or leaving it asks for another** in the same dialog. A space nobody else is in is offered first.
- **Someone removed from it is asked when they next make something** in a browser. Until they answer, whatever can't ask
  (the API, the CLI, an assistant) uses a space of their own whenever they have one. Only somebody with none gets the
  space they have been in longest, which others may see into.
- **When it can't be asked about**, a new file goes to the person's own space, never to a shared one.
- `personal`, and `teamId: null`, go on meaning a person's own space. Someone with none is given their default.
- **A file kept in one browser and synced later is never put where others see it.** It was its person's alone, and nobody is
  there to ask, so it goes to a space of their own, made for them when they have none. A default folder for its kind is used
  only when that folder is in their own space. A file brought over from the old app goes the same way.
- **A file about someone ([livemanage](../../../../livemanage/docs/specs/013-workspace/sharing.md)) never goes to a shared
  space by default.** With no place named it goes to a space of the person's own, made for them when they have none, a copy
  made from a link included. Nobody is asked to pick, and a default folder is used only when it is in their own space.
- **Nothing made for their own space lands in one they have just left.** Accounts is asked which is theirs as each such file
  is made or moved, since their token and the index may not have heard yet.

## Money

Deleting a space ends what was paid for it ([When the owner is
deleted](../019-subscription/subscription.md)), and a payer who leaves is no longer charged ([Whose card
pays](../019-subscription/subscription.md#whose-card-pays)), a person's own space included. No price changes.

## Merging accounts

Merging two accounts isn't built. When it is, two spaces of a person's own become one: one takes the other's files, by the
same move as **Move Them** above.

How it works, table by table, is [the blueprint](blueprints/ending-a-space.md).
