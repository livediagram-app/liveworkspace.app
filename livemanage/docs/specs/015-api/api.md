# API

One Worker, and one Durable Object per person holding their whole file in its own SQLite. There is no product database. Where
a person is filed, who may open them and their Trash are the index's.

Every request takes its caller's grant from the index before the object is reached. The object checks the level again on
each write, so no route can skip it. No grant, and a wrong id, are both a 404.

A write names the version it was made from. One made from an older version of the same record is refused with a 409 and the
current record, so two editors never overwrite each other silently. A delete names no version.

A token acts as its account, but is refused what would show someone to other people (`403 needs_a_person`): a share link,
putting them in any space others are in ([Sharing](../013-workspace/sharing.md)), and sending their actions to a plan board.

Once a day the Worker tells the media service that every photo in use has been reported, so its sweep of unused pictures
never waits on livemanage.

## Live updates

An open page hears that something changed over a WebSocket. **The message is only that**: the word `changed`, with the file's save
time where it is about a person. No id, name or text is in it. The page then reads again through the ordinary routes, which
check the caller as they always do.

| Ask                               | Listens to                         | Who may                                                |
| --------------------------------- | ---------------------------------- | ------------------------------------------------------ |
| `POST /api/persons/<id>/live`     | One person's file                  | Whoever can open them, asked of the index as a read is |
| `POST /api/live` `{space}`        | The list of a space, or `personal` | Whoever the index lets list that space                 |
| `GET /api/live/<what>?t=<ticket>` | Opens the socket                   | Whoever holds the ticket either one answered           |

- These are the editor's own, so a token is refused and they aren't in the public API's description.
- A ticket is sealed with the index's key, names one thing and one account, and opens a socket for a minute. The socket hears nothing
  after ten minutes, as a grant lasts no longer: the page asks again a minute early, and whoever has lost access is refused.
- A person's sockets close at once when their share link is revoked or changed, and when they are archived, sent to the Trash,
  brought back or moved. Each page then asks again for what it may still hear.
- **Where it runs.** A person's own object tells the pages open on them. A space's list is told by an object of the same class, named
  `space:<id>`, which stores nothing. No person's id can hold a colon. Sockets hibernate, so an idle page keeps no object awake.
- **When a list is told.** Only once the index has the change, since that is what the list reads. A name, an archive, the
  Trash, a restore and a move are the index's own, and it tells this app
  ([Where an item stands](../../../../liveworkspace/docs/specs/004-index/one-explorer-contracts.md)). A photo, colour or team is this
  app's to send: it goes as soon as it is saved and at most every two seconds for one person, where the rest of
  what the index is owed goes at most once a minute.
- A list isn't told of a change it doesn't show, so a catchup written by one person makes no one else's sidebar read again.
