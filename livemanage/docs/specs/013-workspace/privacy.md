# Privacy

A person's file is private records about a real person. The rule is **closed by default**: a door out carries what is
listed here and nothing else, and each has a test that fails when a field is added.

| Door                                             | Carries                                                                                                                                                                                  |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The index (Explorer, Search)                     | The person's name, their photo's id (never the picture), their file's colour, their team as typed, the number of records and the last change. No note, sentiment, theme, rating or email |
| Notifications, push and Inbox                    | That an action is assigned and its own text, to the one it is assigned to, only while they can open the file                                                                             |
| Nudge                                            | The person's name                                                                                                                                                                        |
| Previews, share cards, embeds                    | A plain card with the livemanage mark: no name, initials or number                                                                                                                       |
| Community                                        | Nothing about a person is ever published. Only a blank template can be                                                                                                                   |
| A knowledgebase's Ask                            | Nothing. A person is never a source                                                                                                                                                      |
| The space's AI                                   | What [AI Help](../014-ai/ai-help.md) lists, only when an Editor or the owner presses Ask AI                                                                                              |
| A plan board                                     | An open action's own words, its day and who it is for, only once someone who can edit chose that board. Its card says "A private file", never whose                                      |
| The Explorer's Offline list                      | The name and last change of someone kept in this browser, for 45 days, a guest's included                                                                                                |
| Telemetry                                        | Fixed words and counts: never an id, a name or text                                                                                                                                      |
| Logs                                             | Ids and error names                                                                                                                                                                      |
| A live update                                    | That something changed, and when the file was saved. Never an id, a name or text                                                                                                         |
| A list of who is shared with you (MCP, CLI, API) | The person's name, whose file it is, your role on it, the number of records and the last change, as the Explorer's Shared With Me shows. An assistant is given no number                 |
| Drive and the data export                        | The owner's whole file, as the owner asked for it                                                                                                                                        |
| A connected file                                 | A live embed read with the **viewer's** access: its name isn't in the person's file, and someone without access sees only that they have none                                            |

Access is decided on the server for every request, from the index's grant. A request with no grant is answered as if the
person did not exist.
