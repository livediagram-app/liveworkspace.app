# Places

Every place the newest app before livepeople (livesites) appears outside its own folder: 732 files, taken with
`git grep -il livesite` on the commit this branch started from. Each group is one row. Status says what livepeople does there: Done, or why there is nothing for it to do. In a Done group
a file that speaks only of websites (publishing, domains, section designs, canvas tools) has no livepeople in it either.

| Place                              | Files | Status                                                                 |
| ---------------------------------- | ----- | ---------------------------------------------------------------------- |
| `.github/scripts`                  | 11    | Done                                                                   |
| `.github/workflows`                | 2     | Done                                                                   |
| `AGENTS.md`                        | 1     | Done                                                                   |
| `README.md`                        | 1     | Done                                                                   |
| `docs/ci.md`                       | 1     | Done                                                                   |
| `docs/structure.md`                | 1     | Done                                                                   |
| `livedesign/apps/api`              | 1     | Done                                                                   |
| `livedesign/apps/marketing`        | 2     | Nothing to do: a site drawn in livedesign’s own art                    |
| `livediagram/apps/api`             | 1     | Done                                                                   |
| `livediagram/docs`                 | 2     | Nothing to do: canvas palette and toolbar, which a person has none of  |
| `livedocuments/AGENTS.md`          | 1     | Nothing to do: page designs shared with sites                          |
| `livedocuments/apps/api`           | 1     | Done                                                                   |
| `livedocuments/docs`               | 2     | Nothing to do: page designs shared with sites                          |
| `livedocuments/packages/document`  | 1     | Nothing to do: page designs shared with sites                          |
| `livehuddle/apps/api`              | 1     | Done                                                                   |
| `livehuddle/apps/editor`           | 2     | Nothing to do: files shown in a call, and a person is never one        |
| `liveknowledge/apps/api`           | 1     | Done                                                                   |
| `liveknowledge/packages/knowledge` | 1     | Nothing to do: publishing, and a person is never public                |
| `liveplanner/apps/api`             | 21    | Done                                                                   |
| `liveplanner/apps/editor`          | 1     | Nothing to do: cards from a site’s form                                |
| `liveplanner/docs`                 | 1     | Nothing to do: cards from a site’s form                                |
| `liveplanner/packages/agent-verbs` | 2     | Nothing to do: cards from a site’s form                                |
| `liveplanner/packages/items`       | 2     | Done                                                                   |
| `liveworkspace/apps/accounts`      | 20    | Done                                                                   |
| `liveworkspace/apps/cli`           | 9     | Done                                                                   |
| `liveworkspace/apps/community`     | 3     | Done                                                                   |
| `liveworkspace/apps/drive`         | 3     | Done                                                                   |
| `liveworkspace/apps/export`        | 5     | Done                                                                   |
| `liveworkspace/apps/extension`     | 5     | Done                                                                   |
| `liveworkspace/apps/help`          | 252   | Done                                                                   |
| `liveworkspace/apps/index`         | 11    | Done                                                                   |
| `liveworkspace/apps/mcp`           | 20    | Done                                                                   |
| `liveworkspace/apps/media`         | 4     | Done                                                                   |
| `liveworkspace/apps/site`          | 79    | Done                                                                   |
| `liveworkspace/apps/status`        | 1     | Done                                                                   |
| `liveworkspace/apps/subscription`  | 3     | Done                                                                   |
| `liveworkspace/apps/telemetry`     | 7     | Done                                                                   |
| `liveworkspace/claude-plugin`      | 6     | Done                                                                   |
| `liveworkspace/docs`               | 53    | Done                                                                   |
| `liveworkspace/packages/help-site` | 8     | Done                                                                   |
| `liveworkspace/packages/status`    | 3     | Done                                                                   |
| `package.json`                     | 1     | Done                                                                   |
| `packages/api-core`                | 1     | Done                                                                   |
| `packages/api-kit`                 | 1     | Done                                                                   |
| `packages/api-schema`              | 1     | Done                                                                   |
| `packages/article`                 | 1     | Nothing to do: writing for published pages                             |
| `packages/auth-client`             | 1     | Done                                                                   |
| `packages/automations`             | 1     | Done                                                                   |
| `packages/brand`                   | 2     | Done                                                                   |
| `packages/community-ui`            | 2     | Done                                                                   |
| `packages/community`               | 4     | Done                                                                   |
| `packages/comparisons`             | 5     | Done                                                                   |
| `packages/connected-content`       | 10    | Nothing to do: content shown on a site, and a person is never a source |
| `packages/drive`                   | 2     | Done                                                                   |
| `packages/explorer`                | 10    | Done                                                                   |
| `packages/feedback`                | 1     | Done                                                                   |
| `packages/help-registry`           | 17    | Done                                                                   |
| `packages/index-app`               | 1     | Done                                                                   |
| `packages/index-client`            | 7     | Done                                                                   |
| `packages/marketing-site`          | 20    | Done                                                                   |
| `packages/mcp-kit`                 | 3     | Done                                                                   |
| `packages/media`                   | 1     | Done                                                                   |
| `packages/next-config`             | 1     | Done                                                                   |
| `packages/oxlint-config`           | 1     | Nothing to do: one drawing file’s exception                            |
| `packages/page-designs`            | 1     | Nothing to do: page designs shared with sites                          |
| `packages/settings-ui`             | 7     | Done                                                                   |
| `packages/settings`                | 3     | Done                                                                   |
| `packages/sites`                   | 9     | Done                                                                   |
| `packages/subscription`            | 4     | Done                                                                   |
| `packages/tailwind-config`         | 1     | Done                                                                   |
| `packages/telemetry`               | 3     | Done                                                                   |
| `packages/ui`                      | 13    | Done                                                                   |
| `packages/workbench`               | 41    | Done                                                                   |
| `pnpm-lock.yaml`                   | 1     | Done                                                                   |
| `pnpm-workspace.yaml`              | 1     | Done                                                                   |
| `scripts/git-hooks/pre-commit.mjs` | 1     | Done                                                                   |
| `turbo.json`                       | 1     | Done                                                                   |

## Places with no livesites in them

| Place                                                    | Status |
| -------------------------------------------------------- | ------ |
| `livepeople/apps/{editor,api,marketing,router,mcp,cli}`  | Done   |
| `livepeople/packages`                                    | Done   |
| `packages/snapshots` (the Snapshots help link and words) | Done   |
| `packages/tailwind-config` (the gold ramp)               | Done   |
