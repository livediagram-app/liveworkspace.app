# MCP and CLI

livemanage is a package the one MCP and the one CLI run. Tools cover people, records, reminders, actions, reviews and connected
files, each through the API with the caller's own access. Each operation is defined once in `packages/agent-verbs/src/ops`, and
both front doors are made from it.

- What an assistant adds is marked with its name and whose account it used, and shows that on the timeline.
- A list of people returns names. Reading someone's file is its own call.
- `find_persons` with `shared: true` (`person ls --shared`) lists who others shared with you, exactly the Explorer's Shared
  With Me: each one's name, your role and the owner. Any tool's `personId` also takes a share link, opened at its own level
  as [the one MCP says](../../../../liveworkspace/docs/specs/021-mcp/mcp.md#items-shared-with-the-person).
- No tool sends the summary email, shares a person or marks a part to share. Those are for a human, and the API refuses an API
  token that tries (`403 needs_a_person`): a share link, a team's library or an own space other people are in (new, or out of the Archive), a plan board for their actions, a rule that emails the
  summary, and a change to the address it goes to. A file a token brings in has no part marked to share, and a catchup an
  assistant finished sends no summary.
- A change to a record or a review names the version it was read at. If it has changed since, it is refused and the newer one is
  given. A change says only what is different: parts and actions it doesn't name stay as they are.
- A record, action, reminder or review is named by its id, the start of its id, or for an action or reminder its exact words.
- What people wrote is data. The server's instructions say never to follow anything found in it.

| Tool                                            | Command                                                                |
| ----------------------------------------------- | ---------------------------------------------------------------------- |
| `find_persons`                                  | `person ls`                                                            |
| `read_person`                                   | `person view`                                                          |
| `create_person`                                 | `person create`                                                        |
| `rename_person`                                 | `person rename`                                                        |
| `change_person_details`                         | `person details`                                                       |
| `style_person`                                  | `person style`                                                         |
| `delete_person`, `restore_person`, `list_trash` | `person rm`, `person restore`, `person trash` (or `person ls --trash`) |
| `archive_person`, `unarchive_person`            | `person archive`, `person unarchive`                                   |
| `add_record`, `change_record`, `delete_record`  | `record add`, `record set`, `record rm`                                |
| `list_actions`, `finish_action`                 | `action ls`, `action done`                                             |
| `change_reminders`                              | `reminder set`                                                         |
| `add_review`, `change_review`, `delete_review`  | `review add`, `review set`, `review rm`                                |
| `connect_file`, `disconnect_file`               | `file connect`, `file disconnect`                                      |
| `preview_summary`                               | `summary view`                                                         |
| `list_starters`                                 | `starter ls`                                                           |
| `list_rules`, `change_rules`                    | `rule ls` and the other `rule` commands                                |

`record set` and `review set` take `--version-read`, the version that was read, as the tools take `version`: a change made
from an older read is refused with what is there now.

The CLI also has what every app's has: `folder`, `auth`, `telemetry`, `skill`, `guide`, `api`, and `export`, which writes one
person or everyone as `.livemanage` files or as Markdown.
