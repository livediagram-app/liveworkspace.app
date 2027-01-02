# A person's own space

There is one kind of space. A person's own space, the one that used to be called My Work, is an ordinary space with
two differences and no others:

1. it is **made for the person** when they sign up, and
2. it **isn't in an organisation**, and can't be put in one.

Everything else about it (members, roles, invitations, the join link, removal, the name, the logo, the brand kit, the
audit log, the AI key, the Google Drive sync, the plan, the limits and the bill) is what [Teams](accounts.md#teams) says
of any space, by the same code and on the same screens.

## Nobody owns it

- The person it is made for is its first **admin**, and nothing more. Another admin can change their role or remove them,
  as in any space. A space always keeps one admin (`409 last_admin`).
- It is private because one person is in it, not because of a rule about whose it is. Being converted gives nobody new
  access: who can open each file is the same before and after.
- The first person added still brings up the warning that they will see and share everything already in it, equally.

## The mark

`team.madeForPerson` (1, else 0) says a space was made for a person. It is the only thing that tells such a space apart,
and its id is never read for it. One rule hangs on the mark and nothing else does: it can't join an organisation, or be
asked to (`409 made_for_person`). It is deleted and left as any space is ([ending-a-space.md](ending-a-space.md)).

The id of a converted space is `my_<accountId>`, the one its AI key and Drive sync already use. It is an ordinary id.

## Its name

| When                                     | The name                                         |
| ---------------------------------------- | ------------------------------------------------ |
| A guest's                                | My Work                                          |
| At sign-up, with a first name known      | `<first name>’s Space`                           |
| At sign-up, with none                    | My Space, until the welcome step asks for a name |
| An account from before, when it converts | the same two                                     |

Everyone in it sees that name. From then on it is an ordinary name: an admin changes it, and it doesn't follow later
changes to the person's own. Someone whose space took a new name when it converted is told once, in the Explorer.

## Which space is someone's own

`own_space` holds one row a person: the space a request that names none means. An open tab, an offline copy, `teamId:
null` and `personal` from an older API client, the CLI and an assistant all mean it.

- It starts as the space made for them.
- Someone who leaves it, deletes it or is removed from it has **none of their own** from then on, unless it was the last
  space they had: then they get a new, empty one in the same write
  ([ending-a-space.md](ending-a-space.md#the-last-space)). A request naming none never lands in one they have left: it goes to
  their [default space](ending-a-space.md#the-default-space). When an admin removes them, what was theirs is converted first, so
  nothing they make next can land in the space they left; when that can't be confirmed nobody is removed
  (`503 own_space_unavailable`).
- It is not one of the 50 spaces an account may be in.

On the wire a person's own space stays `teamId: null` to them, as it always was, and its id to everyone else in it. So
an installed CLI, a script and a tab opened before the change go on working, and none shows a file twice.

## Who is offered, and who is told

Assigning an action and mentioning somebody in a comment go by the space a file is in, a person's own like any other, by
one rule in every app that has them:

- **Who is offered.** Everyone in the space, joined or invited, but the person choosing. They are read from accounts each
  time, for somebody who is joined to the space at that moment. In a space of one there is nobody to offer.
- **Which space it is.** An app's answer for a file names its space to everyone in it but the person whose own it is, to
  whom it names none. Somebody added a moment ago, whose token doesn't name the space yet, is told too: the index let them
  in as one of its people.
- **Who is told.** Whoever sends an email or a phone notification asks accounts who is in the space as it goes. Somebody
  who was removed isn't offered and is told nothing new, the person the space was made for included. What they had in their
  Inbox from it goes with their access.
- **Who never learns of it.** A visitor by a share link, whatever it lets them do (Viewer, Participant or Editor), a guest,
  and somebody never in the space are not told which space a file is in or who is in it. Asking for its people answers as
  for a space that doesn't exist.
- **Once.** A comment that mentions a file's owner sends them the mention alone.

A My Work that isn't converted yet works as before: a file in it offers nobody to assign or mention.

| App                                    | Comments and mentions | Assigned actions           |
| -------------------------------------- | --------------------- | -------------------------- |
| livediagram, livedocuments, livedesign | yes                   | yes                        |
| liveknowledge                          | yes                   | yes                        |
| liveplanner                            | yes, cards too        | yes, cards too             |
| livesites                              | yes, on sections      | no: comment on the section |
| livemanage                             | no comments           | yes                        |
| livehuddle                             | no                    | no                         |

## Guests

A guest's work is in a space called My Work, `my_<guestId>`. A guest has no account, so nobody is a member of it: the
guest reaches it by being that guest, and the server gives nobody else a way in.

- Adding someone, a join link and Pro are refused there. No request can make a guest an admin of anything.
- People is shown to a guest. In place of Invite by Email a panel says what an account lets them do and asks them to
  make one, and brings them back to People once they have it
  ([one-explorer.md](../004-index/one-explorer.md#a-spaces-tabs) "A guest's People").
- Signing up moves everything in it into the new account's own space. Signing in to an account they already had moves it
  into **that account's own space**, whoever else is in it. The guest's space then ends.
- A guest's pictures stay in each app's own gallery for that guest until then ([media](../006-media/media.md)).

## Closing an account

A space nobody else is in goes with the account, and every file in it. One with others in it stays theirs, by the
ordinary rule: if the person closing was its only admin, the longest-standing member becomes one.

That holds whether or not what is in it has been converted. Before the account closes, and before an app that asks has
deleted anything of its own, a space with others in it is converted in every service. When one can't confirm it, the
account stays open, nothing is deleted and the code still works (`503 own_space_unavailable`). The index checks once more
before it deletes: it never deletes a file of a space accounts says is open.

## Converting the ones from before

Every space made before this is converted by a background job, one account at a time and guests a few at a time, off until it is turned on
([own-space-runbook.md](own-space-runbook.md)). Until an account is converted it works as before
([Sharing My Work](accounts.md#sharing-my-work)), and every service reads both forms.

- **Nothing is rewritten or deleted.** The job changes which space a row says it is in. It never opens a file.
- **A file somebody else made becomes theirs.** Until then every file in a My Work is held as its owner's, whoever made it.
  Beside that, the index keeps who made each file for as long as the file exists, whenever it is somebody else. As the space
  converts, each is held as that person's, as in any space: it goes home to them when the space ends. What the owner took
  into their own space from somebody else is the owner's. A file the owner took out of a My Work not converted yet and
  brings back to it, by Undo or by hand, before or after it converts, keeps whoever made it. So is what a guest made, and what was made by someone whose account is closed. Who
  can open each file doesn't change.
- **A file nobody can name the maker of says so.** Files from before makers were kept are filled in once, from the event log
  (30 days) and the audit log's moves (a year). In a My Work other people were in for longer than the event log goes back, a
  file neither speaks of is marked as not known. It stays the owner's, and keeps the mark when it moves and when the space
  converts. It is never deleted for good with the rest of a space unless its owner has been told that other people may have
  made it ([Where the files go](ending-a-space.md#where-the-files-go)). In a My Work nobody else was ever in, every file is
  the owner's.
- **The Archive is the space's.** A file archived before spaces had an Archive was its owner's alone (scope `a:<owner>`).
  It joins the Archive of their own space, converted or not, so everyone in the space sees it (owner, 2027-01-01: whoever
  added people knows they can see the space). Nobody is told first. Nothing new is put where only its owner sees it.
- **The gallery.** Everyone in the space browses its gallery and its Library, what its person had before included. A picture
  from a personal gallery is marked as theirs when the space is converted, and the mark is taken off:
  - at once, when nobody else is in the space. The warning before the first person is added says they will see it;
  - **7 days after an email to its person**, when somebody is. The email names the space and the day, so they can delete what
    they'd rather not share. If it can't be sent, the gallery doesn't open; it is tried again at the next run. Someone whose
    address was never confirmed can't be told, so theirs stays as it is.
  - A picture that arrives marked later (a guest's, as they sign up) opens within about a day.
  - Someone who is no longer in the space made for them keeps what only they saw there.
- **It can be put back.** Each row's old owner, team and scope are kept. Putting back restores what hasn't changed since,
  and leaves the rest where it is, still open to everyone who could open it.
- **It checks itself.** Files, folders, images, Trash and Archive are counted before and after. A difference puts that
  account back, stops the job and logs an error.

How it works, table by table, is [the blueprint](blueprints/own-space.md).
