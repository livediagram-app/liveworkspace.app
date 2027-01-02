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
