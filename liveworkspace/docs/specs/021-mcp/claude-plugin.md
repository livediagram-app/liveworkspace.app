# The Claude plugin

A plugin bundle for Claude's directory that connects to the one MCP and teaches Claude to use it well (Work
Tracker 2045). The connector listing names the server; the plugin is a second listing, for people who look for
plugins rather than connectors, and it carries skills that a connector cannot.

## What it is

The plugin lives in this public repository at `liveworkspace/claude-plugin/`, the folder the directory is given as
its **Plugin path**. The directory reads and scans only that folder, and people who install the plugin get only
that folder, so everything the plugin uses is inside it.

| File                         | Holds                                                                                                                                        |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `.claude-plugin/plugin.json` | `name` `liveworkspace`, `displayName`, `description`, `version`, `author`, `license` and the listing's links (docs, support, privacy, terms) |
| `.mcp.json`                  | One server, `liveworkspace`, `type: "http"` at `https://mcp.liveworkspace.app/mcp`: the connector listing's URL, so the two listings pair    |
| `skills/<name>/SKILL.md`     | The skills (below)                                                                                                                           |
| `.claude-plugin/icon.png`    | The listing icon, liveworkspace's 512 px prism (the directory takes it once, at the first submission)                                        |
| `README.md`                  | What the plugin does, what it connects to and what it sends; the directory shows it as the listing's description                             |
| `LICENSE`                    | MIT, as the repository                                                                                                                       |
| `evals/`                     | The `claude plugin eval` cases that compare Claude with the plugin and without it, the MCP mocked                                            |

It holds no credentials, hooks, scripts, binaries or symlinks. Signing in is the MCP's own OAuth
([mcp.md](mcp.md#sign-in-and-per-app-consent)): the plugin asks for nothing and stores nothing.

No marketplace file: the directory takes a plugin folder by path, and a marketplace is only for installing from a
repository with `claude plugin install`.

## The skills

One skill per app, and one for the connection as a whole, so every tool the MCP has is reached from a skill:

| Skill           | Covers                                                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace` | The connection: refs, the core verbs, finding a kind's editing tools, which app a request belongs in, cross-app work, safety |
| `livediagram`   | Diagrams: flowcharts, architecture, org charts, mind maps, whiteboards; graphs, templates, looks, export and import          |
| `livedocuments` | Docs: slide decks, articles and reports, infographics and posters; pages and layouts, articles from Markdown, pictures       |
| `liveplanner`   | Plans: boards of cards, card types, sheets, dashboards, forms, imports from other trackers                                   |
| `livedesign`    | Designs: logos, wireframes of apps and websites, components                                                                  |
| `livesites`     | Sites: websites made from templates and sections, their words, pictures and themes, connected content, publishing            |
| `livepeople`    | People: a private timeline of catchups, performance, actions and reviews; getting ready for a catchup; what is never shared  |
| `liveknowledge` | Knowledgebases: answering from a team's pages with their trust and health, gaps, writing and suggesting, labels, courses     |

**Guidance is the MCP's; the skills add judgement.** The MCP already says what each tool does and how: its
instructions, every tool's description and input schema, each app's guidance (`list_app_tools`' `guide`) and its
resources (`<app>://schema/elements`, `<app>://guide/styles`). A skill never repeats that text, which would drift
from it. It says when to reach for which tool, in what order, what a good result looks like, and what to check with
the person, and it sends Claude to the MCP's own guidance for the details.

**Front matter that every surface takes.** Each `SKILL.md` has `name` (its folder's) and a one-line `description`
only, the two keys claude.ai, the Skills API and Claude Code all accept. The description opens with the requests
it is for, in people's words ("draw a flowchart", "make a kanban board"), and names its app, so it triggers on what
people ask rather than on tool names.

## Kept honest

A test in the MCP Worker (`liveworkspace/apps/mcp/src/claude-plugin.test.ts`) checks the folder on every change to
it or to a tool:

- `plugin.json` has its fields, a name the directory accepts, and links that are `https://`;
- `.mcp.json` names exactly the one server at the listing's `remoteUrl`, `type: "http"`;
- each skill's front matter parses, has only `name` and `description`, `name` equal to its folder;
- **every tool name a skill or the README mentions exists**: the core verbs, every app's editing tools (the
  catalogue built from the recorded tool lists the naming guard reads) and the prompts. A renamed or removed tool
  fails it, so a skill never sends Claude to a tool that is gone;
- every `<app>://…` resource a skill names is one an app's MCP serves;
- the README has at least 40 words outside code blocks, and a LICENSE is there;
- no symlinks, no system files (`.DS_Store`, `Thumbs.db`, `desktop.ini`, `__MACOSX`), no file over 256 KiB, names
  safe on Windows and macOS, and nothing shaped like a token (`lwt_`, `lwm_`, `lwr_`, a Bearer header).

The test reads outside its workspace, so `turbo.json` declares the plugin folder as its input (docs/ci.md "Suites
that read other workspaces").

`claude plugin validate liveworkspace/claude-plugin --strict --profile directory` passes; it is run by hand before a
release, as the directory's own Validate runs on submission.

## Testing the skills

`claude plugin eval liveworkspace/claude-plugin --no-publish` runs the cases in `evals/`: eight real requests (one per
app, a share and a plan into an article), each run with the plugin and without it. The MCP is never called: the
core verbs are mocked (`evals/mocks/liveworkspace/`), `list_app_tools` answering each kind's tools and guide exactly as
the server builds them (`fixtures/tools-<kind>.json`, which the guard compares with the catalogue; after a tool
change, `UPDATE_PLUGIN_FIXTURES=1` on the guard's run writes them again), and the reads and changes played by a
small model over a fixed set of items. Graders check that the skill fired, the tools a good run calls (the kind's
tools learnt first, one batched call, no edit link for a client) and, by a judge over the whole run, the result.
Runs write to `evals/results/`, which git ignores.

## Releasing

The `version` in `plugin.json` is raised with every change to the folder that people should get. The directory
tracks `main` through the GitHub push webhook: a merged change with a new version is scanned and, once the first
version is published, goes live when it passes.

Submitting it is the owner's: from the claude.ai account that owns the connector listing, at
claude.ai/directory/manage, **Submit new**, **Plugin bundle**, this repository with the Plugin path
`liveworkspace/claude-plugin`, then pairing it with the connector listing. Anthropic's review sets the date it goes
live.
