# livesites

A real-time website builder that works without signing in, and publishes from what your team already makes. What you make is a **Site**: its pages, one per route (`/`, `/menu`, `/journal/*`), each a wireframe page drawn at Desktop, Tablet or Phone, one at a time, built from sections and your own components, in a theme that is yours. Blog posts come from livedocuments articles, help from a liveknowledge knowledgebase, forms from liveplanner, pictures from livedesign. Real-time presence, cursors, comments, undo and redo. The editor never sits behind an auth wall, so the friction to start is "open the link, start building."

**Coming to [livesites.app](https://www.livesites.app)** (registered with the platform, not yet deployed). MIT-licensed and publicly viewable.

```
apps/        marketing site + editor + api + mcp package + router + cli
packages/    the site model, wire-format types, UI primitives, icon + template catalogues + template previews, help-article registry, page backgrounds, the api client and agent verbs, the edit-operations engine, design views, the lint, telemetry client, the licences generator, configs (PNG rendering and the TypeScript source parser are the monorepo's @liveworkspace/render-png and @liveworkspace/source-ast)
scripts/     repo-wide dev tooling (shared Next.js dev launcher)
docs/        guides, product specs (docs/specs, read these before adding features) and instructions
marketing/   off-site copy + media for listings and promotion (see docs/specs/019-marketing/marketing-assets.md)
```

## Start here

| If you want to...                                   | Read                                                                           |
| --------------------------------------------------- | ------------------------------------------------------------------------------ |
| Understand what livesites does and where it's going | [docs/README.md](docs/README.md)                                               |
| Run it on your machine                              | [docs/development/local-development.md](docs/development/local-development.md) |
| See the repo's shape (apps, packages, deploy)       | [docs/development/architecture.md](docs/development/architecture.md)           |
| Propose a change                                    | [docs/development/contributing.md](docs/development/contributing.md)           |
| Read the spec for a specific behaviour              | [docs/specs/README.md](docs/specs/README.md)                                   |

## The 30-second tour

- **Marketing** at `/` is the pitch and feature tour.
- **Editor** is where sites are built, served at clean routes (`/new`, `/site/<id>`, `/explorer/...`; no `/live` prefix; the route keeps the fork's word). Guests get a per-browser identity, and their new sites start Offline (saved only there until shared or synced); signed-in users' sites save on livesites and sync across devices. `/explorer` opens on **Home** ([Explorer Home](docs/specs/013-workspace/explorer-home.md)); the **Inbox** beneath it lists what is still outstanding for you (open actions assigned to or by you, comment threads you are in) across every site ([Inbox](docs/specs/013-workspace/inbox.md)).
- **Pages** are a site's routes, each a **wireframe** page ([Wireframe pages](docs/specs/007-editor/wireframe-pages.md)) shown at the three breakpoints ([Site editor](docs/specs/004-interface-design/site-editor.md)). Logos, photo editing and 3D models stay in livedesign ([Not in livesites](docs/specs/002-project-scope/not-in-livesites.md)). Where the build stands: [Build plan](docs/specs/005-project-roadmap/build-plan.md).
- **API** at `/api/*` is a Cloudflare Worker (REST + WebSocket realtime room per site; each site's content in its own SQLite-backed Durable Object, with where it is filed and who may open it in liveworkspace's index).
- **Telemetry** is liveworkspace's: events go to its central service and `/telemetry` redirects to its public dashboard, filtered to livesites (off in OSS forks by default).
- **Help** at `/help` is liveworkspace's one help centre (`liveworkspace/apps/help`), which the router forwards to; until livesites has its own scope its pages are livedesign's ([Platform registration](docs/specs/016-platform/platform-registration.md) "Help centre").
- **MCP** is a package (`apps/mcp`) that exposes the site tools to AI clients (Claude and other MCP hosts). liveworkspace's one MCP, at `https://mcp.liveworkspace.app/mcp`, will run it in process beside the other apps' tools when livesites launches; there is no livesites MCP Worker.
- **Router** stitches marketing, the editor, the API and liveworkspace's help centre under one hostname.
- **CLI** (`apps/cli`) is `livesites`, the command line agents and scripts read and change sites with, to join the npm package `liveworkspace` at launch ([One CLI](../liveworkspace/docs/specs/023-cli/cli.md)). It also opens a site inside a developer tool ([CLI](docs/specs/015-api/cli.md), [Workbench embeds](docs/specs/013-workspace/workbench-embeds.md)).

The whole stack runs on Cloudflare Workers (Static Assets for the Next.js apps). There's no Node-hosted backend, no SSR, no Next.js API routes.

## The rules that keep the repo honest

- **Specs first**: every product decision lives in [`docs/specs/`](docs/specs/). Write or update the spec before the code. See [docs/development/contributing.md](docs/development/contributing.md).
- **Static-only frontends**: Next.js `output: 'export'`. Server logic goes in the api worker, never in Next.js.
- **Reuse over duplication**: shared code lives in [`packages/`](packages/), never copied across apps.
- **No secrets in source**: the repo is public. Env vars, Worker secrets (`corepack pnpm keys install`), GitHub Actions secrets only. See [`docs/specs/002-project-scope/secrets-policy.md`](docs/specs/002-project-scope/secrets-policy.md).

## Security

Found a vulnerability? Please report it privately through [GitHub's advisory form](https://github.com/livediagram-app/liveworkspace.app/security/advisories/new), never in a public issue. See [`SECURITY.md`](SECURITY.md) and the [full policy](https://www.livesites.app/help/policies/report-a-vulnerability/).

## License

[MIT](LICENSE). It runs free at [livesites.app](https://www.livesites.app); **almost every feature works on the free plan**, and Pro, where it is on, adds your own domains and Google Drive sync and raises a few limits ([`docs/specs/002-project-scope/open-source-and-business-model.md`](docs/specs/002-project-scope/open-source-and-business-model.md)). Its SaaS integrations are all optional (the liveworkspace accounts Worker (sign-in) and Cloudflare Email Service (transactional email), each gated on its own configuration), and the editor runs fully without any of them.

Icon artwork includes Lucide (ISC) and Feather (MIT); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Every third-party work the deployed apps ship is credited, with its licence and notices, on the generated [/licences](https://www.livesites.app/licences) page ([Third-party licences](docs/specs/002-project-scope/third-party-licences.md)).
