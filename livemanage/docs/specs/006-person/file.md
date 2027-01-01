# A Person as a File

Export, Google Drive, Offline and Copy all carry one format: JSON with `type` `livemanage.person`, a version, the name,
details, records, reviews, reminders and connected files. Reading one back gives the same person.

- A file with anything wrong in it is refused whole, so a person is never half made.
- **Nothing read from a file is assigned to an account.** A file could name anyone's, which would put its text in their Inbox.
  Putting back one of a person's own snapshots is the exception: each action keeps who it is for and the card it became.
- **A file brought in by the platform** (Google Drive) leaves its photo behind: it could name anyone's.
- A connected file is only its app and id: never its name or content, which are read with the reader's own access. Another
  person can't be connected.
- Who added each record is kept as a name, never as an account.
- A new person can be made from one: `POST /api/persons` takes its text as `file`, keeping its name unless another is
  given. It is the only request that may be over 2 MB, up to 10 MB. That is how a person coming back from
  Offline arrives.
- **The app has no import.** An export is a copy to keep: no screen opens one.
