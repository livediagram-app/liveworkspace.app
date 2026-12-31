# A Person as a File

Export, Google Drive, Offline and Copy all carry one format: JSON with `type` `livepeople.person`, a version, the name,
details, records, reviews, reminders and connected files. Reading one back gives the same person.

- A file with anything wrong in it is refused whole, so a person is never half imported.
- **Nothing imported is assigned to an account.** A file could name anyone's, which would put its text in their Inbox.
- A connected file is only named, never its content. Another person can't be connected.
- Who added each record is kept as a name, never as an account.
