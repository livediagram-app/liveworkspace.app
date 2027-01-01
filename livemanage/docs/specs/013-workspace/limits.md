# Limits

Applied as in [subscription.md](../../../../liveworkspace/docs/specs/019-subscription/subscription.md), only while Pro is on.
A downgrade deletes nothing: what is over the limit stays readable, and only adding waits.

|                              | Free         | Pro          |
| ---------------------------- | ------------ | ------------ |
| People, records and actions  | No limit     | No limit     |
| Performance reviews a person | 2            | No limit     |
| Custom rating scales         | No           | Yes          |
| Automations                  | As every app | As every app |

Hard limits, for everyone: 5,000 records a person, 20,000 characters a note, 50 actions and 20 themes a record, 200 open
reminders, 500 reviews, 100 connected files, and 8 MB of text a person. A ticked reminder doesn't count, and unticking one
does. A change that would pass 8 MB is refused (`413 file_full`), while one that makes the file shorter never is, so a file
can always be brought back from its own export.
