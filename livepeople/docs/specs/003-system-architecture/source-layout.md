# Source layout

livepeople is written for its own item, not forked from another product. A person's file has no tabs, canvas or elements,
so it takes none of that code.

| Folder                                                                                    | Holds                                                                                                                                     |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/people`                                                                         | The model: records, reminders, actions, reviews, rhythm, limits, the summary email's words. Pure                                          |
| `packages/person-file`                                                                    | A person's file and every request it answers, with who may make each. The API runs it on SQLite, the editor on a file kept in the browser |
| `packages/ui`, `packages/templates`, `packages/help-registry`, `packages/tailwind-config` | This app's binding of the shared package                                                                                                  |
| `apps/api`                                                                                | The API Worker and each person's Durable Object                                                                                           |
| `apps/editor`                                                                             | The app: Timeline, Year, Files, catchup, review, new person, Style                                                                        |
| `apps/marketing`                                                                          | The landing pages, on `@liveworkspace/marketing-site`                                                                                     |
| `apps/mcp`, `apps/cli`                                                                    | Packages the one MCP and the one CLI run                                                                                                  |
| `apps/router`                                                                             | The front door, on `@liveworkspace/sites/app-router`                                                                                      |
