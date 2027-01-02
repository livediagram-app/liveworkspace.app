# CLI

**Status: built.** `livesites` is one command of the npm package `liveworkspace` (`@liveworkspace/cli` in the repo, 0.4.0), which holds every app's command line ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md)); `livesites …` is `liveworkspace site …`. Every command below signs in through the
browser, a device code or a token kept in the system's keychain, and is counted on the dashboard. The help centre
article is `/help/developers/cli/` (Developers).

`livesites` is a command-line front door to the api, built first for **agents** (a coding agent in a repo, a chat
agent changing a page while a person talks to it) and second for people (scripts, pulling sites to files).
With it an agent reads, builds, edits, comments on and reasons about sites, paying for context only when it
asks. It sits beside the [MCP server](mcp-server.md), not in place of it: the two are front doors to one set of
verbs, and the api owns every write ([Agents](../024-agents/README.md)). The research behind it is in
`docs/research/agent-cli/`.

## Principles

- **Remote-first.** Every command acts on the api. Local files are an explicit `pull` or `export`, copies nothing sends back.
- **The api owns meaning.** Writes are [site changes](../024-agents/site-for-agents.md#change_site) applied by the api;
  comments and the overview are [views](../024-agents/site-views.md) rendered by the api. The CLI parses, sends and prints, so an old install
  never writes the old way.
- **Context costs only when asked.** No definitions up front; short help; compact text by default.
- **Never interactive when piped.** A command whose stdin or stdout is not a terminal never prompts.
- **Its words are a site's.** Every text a person or an agent reads (help, usage, examples, guides, the skill,
  hints, refusals and printed lines) names the item a site and its parts as the site model does: its pages, laid out
  at Desktop, Tablet and Phone, in a theme. The api's `design` noun stays in paths, JSON fields and MCP tool names
  ([MCP server](mcp-server.md#415a-words-a-site)); the CLI's own words never say design.
- **No whole-tab saves.** The CLI never writes a tab with the editor's whole-tab `PUT`. A site changes only
  by site changes, a tab's look through `tab style`, and a new site is made by `POST /api/sites`.

## Commands

Resource, then verb. The item's resource is `site` (`livesites site ls`); `doc`, the other apps' word, is accepted
for it. Help, usage lines, examples and the lines a
write prints say `site`; the verb ids are `site.*` (`site.ls`).

| Command                                                                                                                                          | Does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `site ls [query] [--shared\|--archived\|--team t\|--trash]`                                                                                      | Sites in the personal library and joined teams, newest first; a query keeps those whose name or folder's name holds each of its words, searched at the index as `find_sites` searches; `--shared` what others shared with you, with the owner and your role; `--archived` what is archived in every space, `--team` in one (a team's id or name; for your own space `personal`, My Work, its name or its id), `--trash` the Trash (newest deleted first, each with the days until it is purged, from `GET /trash`) |
| `folder ls [--json]` / `folder create <name> [--in <f>]`                                                                                         | The person's folders as paths with their ids; a new folder, at the top of [their own space](../../../../liveworkspace/docs/specs/003-accounts/own-space.md) or inside another                                                                                                                                                                                                                                                                                                                                      |
| `site view <site>`                                                                                                                               | The overview view                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `site outline <site> [--tab <t>] [--ref <page\|section>] [--budget <n>]`                                                                         | The [site view](../024-agents/site-for-agents.md#the-site-view): pages and routes, sections, header and footer, theme, connected sources, publishing; `--ref` one page or section with its node tree                                                                                                                                                                                                                                                                                                               |
| `site layouts <kind\|layout>`                                                                                                                    | What each layout of a section kind holds, as `list_site_layouts` answers it, a few lines each; no call to the api                                                                                                                                                                                                                                                                                                                                                                                                  |
| `site change <site> [--tab <t>] --changes <file>\|-` / `site change <site> --preset <id>`                                                        | Up to 50 [site changes](../024-agents/site-for-agents.md#change_site) as one edit, as `change_site` takes them; `--preset` applies a Theme Studio preset                                                                                                                                                                                                                                                                                                                                                           |
| `site start <site> [--tab <t>] --template <id>\|--blank\|--describe <words> [--replace]`                                                         | Start a Site on the tab: a template, a blank site, or one described in words                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `site publish <site> [--name <name>] [--unpublish]`                                                                                              | Publish the site (or take it down) as the Publish panel does; prints the state and address                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `site create <name> [--template <id>] [--theme <id>] [--finish <f>]`                                                                             | A new site made by `POST /api/sites`, as `create_site` makes one: its one tab a template's site, or a tab with no site yet (which `site start` begins), in a theme and finish. No `--tab` or `--tabs`: a site has one tab, named for the site                                                                                                                                                                                                                                                                      |
| `site rename\|share\|rm\|restore <site>`                                                                                                         | As the MCP's verbs; `rm` moves to the Trash, there is no permanent delete                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `tab ls <site>`                                                                                                                                  | The site's tab (one; a fork-era site may list more), each with its tab folder                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `tab view <site> [--tab <t>] [--view site\|comments] [--ref <page\|section>] [--budget <n>] [--all] [--raw]`                                     | A view; the site view by default, as `site outline` prints it; `comments` its threads (`--all` resolved ones too); `--raw` the plain tab as stored                                                                                                                                                                                                                                                                                                                                                                 |
| `tab style <site> [--tab <t>] [--theme <id>] [--finish <f>] [--font <id>]`                                                                       | The MCP's `style_site`: one tab's theme, finish or font, or every tab's without `--tab`, each value checked by its schema                                                                                                                                                                                                                                                                                                                                                                                          |
| `tab render <site> [--tab <t>] [--page <p>] --png <file>\|--svg <file>`                                                                          | A picture of the drawn elements a tab stores from before a site was made of sections; prints the path and its size, never image bytes; `--page` (a place, id or name) draws one drawn page alone                                                                                                                                                                                                                                                                                                                   |
| `changeset ls\|show\|revert <site> [<changeset>]`                                                                                                | Recent changesets and their revert                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `comment ls\|add\|reply\|resolve\|reopen\|edit\|delete <site> ...`                                                                               | Threads ([Agent presence](../024-agents/agent-presence.md#comments)), by a section's id or a thread's ref; `add` on a section with no thread starts one; `edit` and `delete` take a comment id from `ls`, the token's own (marked `[AI]`)                                                                                                                                                                                                                                                                          |
| `rule ls\|get\|add\|set\|on\|off\|rm\|duplicate\|test\|run\|log <site> ...`                                                                      | [Automations](../013-workspace/automations.md#agents) rules, as `list_rules` and `change_rules`: `add` and `set` read a JSON file or stdin, `test` and `run` take `--tab`, `log` the Audit Trail (`--rule`, `--limit`)                                                                                                                                                                                                                                                                                             |
| `presence set\|clear <site> [--tab <t>] [--status ..] [--focus ..]`                                                                              | The agent's presence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `wait <site> --for comment\|change [--timeout <s>]`                                                                                              | Blocks until it happens, prints it, exits                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `watch <site>`                                                                                                                                   | Streams changes, one line each, until interrupted                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `pull <site> [--to <dir>] [--svg] [--force]`                                                                                                     | One site to a file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `export --all --to <dir> [--format json,svg,png]`                                                                                                | Every site to files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `workbench open <site>\|--workspace [--folder <f>] [--tab <t>] --origin <o>`                                                                     | A single-use link that opens the site, or the whole workspace (on Home, or a folder), live in a paired workbench                                                                                                                                                                                                                                                                                                                                                                                                   |
| `workbench pair --origin <origin> [--name <name>] [--workspace]`                                                                                 | Pairs the token with a workbench, approved once in the browser; `--workspace` asks for the whole workspace                                                                                                                                                                                                                                                                                                                                                                                                         |
| `template ls\|view`, `icon search <text>`, `image ls [name]`, `image add <file\|url>`, `image rm <ids…>`, `image get <item> [picture] [-o file]` | The catalogues, and the image gallery a site shows pictures from (listed, added to, removed from; one picture an item holds saved to a file, liveworkspace/docs/specs/023-cli/cli.md "Pictures") ([Image element](../009-elements/images.md#agents)), from the api                                                                                                                                                                                                                                                 |
| `guide [topic]`                                                                                                                                  | How-tos: `build`, `edit`, `read`, `comments`, `rules`, `collaborate`, `workbench`                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `skill print\|install --to <dir>`                                                                                                                | The agent skill file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `api <method> <path> [--body <file>\|-]`                                                                                                         | Any api route, authenticated; the escape hatch                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `auth login\|status\|logout`                                                                                                                     | Credentials                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

**Addressing.** `<site>` is a site name, an id prefix, or a pasted livesites URL; an ambiguous one is refused
with the candidates. A share-link URL acts through that link: each request of the command carries its code. A
pulled file's path reads its views offline. `--tab` takes a tab name or id prefix and defaults to the first tab. A folder
(`--folder`, `--in`) is its id, an id prefix, its name or its path as `folder ls` prints it.
The comment verbs take a section's id, or the ref of a thread as `comment ls` prints it.
A name or prefix that none of your libraries holds is looked for in what is shared with you (`--shared`).

**One tab.** A site has one page tree in one tab, so no command makes, splits, renames, files or deletes a tab: the
fork's `tab add`, `tab rename`, `tab rm` and `tab folder` are gone. Run anyway, each is refused (exit 2, usage) in
words that say why and what to run instead: `tab add` answers "A livesites site has one page tree in one tab; add a
page with livesites site change instead.", the others that a site's one tab is never renamed, filed or deleted on its own.
`--tab <t>` stays on the commands that read or change a tab's contents: it is optional, defaults to the one tab, and
still reaches a fork-era site's other tabs.

**No drawn elements.** A site is made of pages and sections, so no command draws, edits or checks elements, wireframe
pages or components of them: the fork's `element` (`el`), `component`, `page`, `schema`, `edit`, `push`,
`changeset apply`, `tab lint` and `tab diff` are gone, with `site create`'s `-f`. Run anyway, each is refused (exit 2,
usage) in words that name `site change`, or `site outline` for what only read. A tab from before still keeps the drawn
elements it stores: `site outline` counts them on a tab with no site, `tab view --raw`, `pull` and `export` read them
whole, and `tab render` draws them.

**Ending.** Ctrl-C and SIGTERM (what a process manager sends) end a long command (`watch`) the same way: the work under way finishes, then the process exits within `EXIT_GRACE_MS` (250 ms), whatever a closing socket still waits for.

**Waiting.** `wait --for change` treats a burst of edits as one change. When `--timeout` passes, `wait` prints that
nothing new happened and exits 0; a change still settling then is printed instead. A timeout is at most 2,147,483 seconds (about 24 days, the longest a timer runs); a
longer one is a usage error (exit 2), never a wait that ends at once.

**Provenance.** A site the CLI creates records `source: 'cli'`. Made by AI does not count it: a person directing
an agent through the CLI is building their own pages.

## Help

- `livesites --help` lists the resources, how to address things, the output rules and four starting commands,
  within `HELP_TOP_MAX_TOKENS`.
- `<resource> --help` lists its verbs in a line each, within `HELP_RESOURCE_MAX_TOKENS`.
- `<resource> <verb> --help` gives usage, flags, two examples and what it prints, within `HELP_VERB_MAX_TOKENS`.
- `guide <topic>` carries the depth, so it is paid for only when needed.
- `skill print` prints a `SKILL.md` whose frontmatter (about 60 tokens) says when to use the CLI and whose body
  points at `guide`, and at `guide workbench` when a message carries a `[livesites]`
  [selection reference](../013-workspace/workbench-embeds.md#the-selection-reference). `skill install --to <dir>`
  writes it into that agent skills directory; without `--to` it lists the common ones.
- Help, guides and the skill come from the verb catalogue; templates and icons come from the api. Tests hold each within its budget.

## Output

- **stdout carries data only**; hints, warnings and update notices go to stderr.
- A file `api` fetches (a picture, say) is written as its bytes, never to a terminal
  ([Files from `api`](../../../../liveworkspace/docs/specs/023-cli/cli.md#files-from-api)).
- Compact text by default. `--json` gives the same data as JSON; `--json <fields>` picks fields; `-q` prints only
  refs or ids.
- Every write prints what each change did, then the site's pages and any checks to read.
- Lists end with one line saying what was left out and how to see it, never silently cut.
- Errors name what was wrong, the valid values or candidates, and one runnable fix. A message from the engine the MCP
  shares names each MCP tool as the command that does its job (`style_site` is `tab style`, `change_site`
  is `site change`), and `read_site` with a view as the command that shows it (`view "site"` is `site outline`, any
  other `tab view --view <name>`).

## Exit codes

| Code | Meaning                                                          |
| ---- | ---------------------------------------------------------------- |
| 0    | Done                                                             |
| 1    | Rejected: the input was understood and refused (`invalid_value`) |
| 2    | Usage: the command line does not parse                           |
| 3    | Not found or ambiguous: a site, tab or ref                       |
| 4    | Not signed in, or not permitted by the token's role              |
| 5    | Conflict or held: re-read, then retry                            |
| 6    | Rate limited                                                     |
| 7    | Network or server failure                                        |

## Authentication

In order of precedence:

1. **`LIVEWORKSPACE_TOKEN`**, then **`LIVESITES_TOKEN`**, an `lwt_` token (or an `lvd_` one carried over from the old livediagram.app) from the environment: agents, CI, sandboxes. There is no `--token` flag;
   it would land in shell history and transcripts.
2. **The stored credential** of the active profile, from `auth login`.

- `auth login` runs OAuth 2.1 with PKCE through liveworkspace's one MCP's authorisation server, the `oauthIssuer` the api reports
  ([MCP server](mcp-server.md) §3; the app MCP folded into it, [the app MCPs fold in](../../../../liveworkspace/docs/specs/021-mcp/mcp.md#the-app-mcps-fold-in)) with a loopback redirect, and stores the minted `lwt_` token. `--device` uses the
  device authorisation grant for machines without a browser. `--with-token` reads a token from stdin, for hosts that
  cannot reach the one MCP. It signs in as the `liveworkspace-cli` client, so the token is named "liveworkspace CLI" and one sign-in serves every app ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md#sign-in)); its work shows as its owner's. A new login on a
  profile that holds a token revokes the old one once the new one works.
- The token goes in the operating system's own store, through the system's own tool and never native code, under the service `liveworkspace`: the
  macOS Keychain (`security`), the Secret Service on Linux (`secret-tool`), and on Windows a token sealed for the user
  with DPAPI (PowerShell). The token reaches the tool on stdin, never on a command line another process can read.
  Where the tool is missing or refuses, the token goes in `~/.config/liveworkspace/credentials.json` at mode 0600, with
  a one-line notice. The file keeps each profile's account, role and expiry either way.
- `auth status` prints the host, account, token name, its role and expiry, never the secret, and warns inside
  14 days of expiry. `auth logout` revokes the token and forgets it.
- A host without sign-in has no tokens, so the CLI cannot act there and says so in one line, as the MCP is absent
  there ([Public API and API tokens](public-api-and-tokens.md) §3.7). The CLI never acts as a guest.
- A stored credential the api refuses mid-command (a newer `auth login` revoked it while a long command such as
  `watch` ran) is read again from the store, and the refused request is retried once with the new token.
  A token from the environment is never re-read.
- `LIVEWORKSPACE_TOKEN` or `LIVESITES_TOKEN` goes to whichever host is active; set `LIVESITES_HOST` beside it for another host.

## Profiles and hosts

- `~/.config/liveworkspace/config.toml`, shared by every app, names profiles; a profile names this app's host as
  `livesites = "…"`, else `host`. `--host`, `--profile`, `LIVESITES_HOST`, `LIVEWORKSPACE_PROFILE` and `LIVESITES_PROFILE` choose
  one ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md#hosts-and-profiles)). The default is `https://www.livesites.app`.
- The CLI learns a host from `GET /api/capabilities`: the api base, whether sign-in and the OAuth server exist, the
  design format and the oldest CLI version it accepts (`cli.minVersion`). Below that version the CLI refuses
  writes and names the version to install. Against a host storing a newer design format than it reads, the CLI
  refuses the commands that work on local files (`pull`, `export`) the same way.
- A profile for another host never contacts livesites.app.

## Local files

- `pull <site>` writes `<slug>.livesites.json`: the site, its tabs and each tab's revision. `--svg` adds a
  picture per tab. Nothing sends the file back; the editor's "Import a copy" reads it. A pull never drops edits made to the
  file: when the file there changed since its pull, it is refused and kept; `--force` drops those edits and pulls anyway.
- `export --all` writes every site, read-only, for backups and docs.
- A developer tool frames the editor through `workbench open`
  ([Workbench embeds](../013-workspace/workbench-embeds.md)).

## Previews

`tab render` draws with the shared SVG renderer (`renderElementsToSvg`) and rasterise PNGs with
`@liveworkspace/render-png`, the MCP's resvg and embedded Inter. A stored tab is drawn from the api's
`render.svg`, so the CLI and the MCP draw alike.

## One catalogue for the CLI and the MCP

Every command and every MCP tool is a projection of one **verb** in `@livesites/agent-verbs`: its id
(`tab.view`, `site.change`), input and output schemas, a factual description, its behaviour (read, write,
destructive) and a handler calling the api through `@liveworkspace/api-client`. The MCP keeps its tool names and
schemas: each tool is its own verb, a command whose shape differs is another, and the two share handlers. A parity
test fails when a verb is exposed by neither, or a tool's schema drifts from its verb.

## Distribution

- Ships in the npm package `liveworkspace` (`liveworkspace/apps/cli`), which installs `livesites` beside `liveworkspace`
  and the other apps' commands: bundled ESM files plus the resvg wasm and fonts, Node 22 or later, installed with
  `npm install -g liveworkspace` or run with `npx -p liveworkspace livesites …` (or `npx liveworkspace site …`).
  `apps/cli` here is a library the package builds in ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md)).
- Versioned and published with the package: Deploy Production publishes it when the build changed
  ([One CLI](../../../../liveworkspace/docs/specs/023-cli/cli.md#publishing), [docs/ci.md](../../../../docs/ci.md)).
- Standalone binaries and a Homebrew tap may follow; a `curl | sh` installer is never offered.

## Update check

Once a day at most, in the background, the CLI asks npm for the newest `liveworkspace`, and after a later command succeeds it
says so in one line on stderr, at most once a day: `liveworkspace 0.5.0 is out (you have 0.4.0). Update: npm i -g liveworkspace`. Never in CI, when stderr is not a terminal, or with `LIVEWORKSPACE_NO_UPDATE_CHECK=1` or `LIVESITES_NO_UPDATE_CHECK=1`; it never slows
or fails a command, and when it last asked is kept in the shared config folder
(`~/.config/liveworkspace/update.json`).

## Telemetry

- Category `Cli`, action `Used`, type the verb (`TabView`), sent after a command succeeds, never for help, mirroring
  `Mcp·Used` ([Telemetry](../017-telemetry/telemetry.md)). Api failures report as `Error·Api` with the verb, 4xx
  never.
- Sent to the active profile's api only. Off with `LIVEWORKSPACE_TELEMETRY=0`, `LIVESITES_TELEMETRY=0`, `DO_NOT_TRACK=1` or
  `telemetry off` (which sends its own `UI·Toggled·TelemetryOff` first, and keeps the setting in the shared
  `config.toml`, so it holds for every app). The first run says on stderr what is counted.
- No device id, arguments, design ids or host names.
- A sign-in through the CLI counts as `Token·Created·Cli`, beside the MCP's `Token·Created·MCP`.

## Limits

| Constant                   | Value | Why                                                         |
| -------------------------- | ----- | ----------------------------------------------------------- |
| `HELP_TOP_MAX_TOKENS`      | 520   | Top-level help measured at 380; room to grow, not to sprawl |
| `HELP_RESOURCE_MAX_TOKENS` | 250   | A resource's verbs, a line each                             |
| `HELP_VERB_MAX_TOKENS`     | 400   | Usage, flags, two examples                                  |
