# One CLI

**Status: built.** One npm package, `liveworkspace` (the workspace package `@liveworkspace/cli`, in `apps/cli`), holds
every app's command line. Each app's commands, verbs
and help stay that app's ([livediagram CLI](../../../../livediagram/docs/specs/015-api/cli.md) and its siblings);
this spec owns what they share: the package, the entry, sign-in, the config, updates and publishing.

## Why one

- **One install, one sign-in.** One `lwt_` token already reaches every app, and the one MCP is one connection. Five
  packages meant five installs, five sign-ins and five update notices for the same account.
- **One release.** One version and one publish, so no app's CLI drifts behind the shared core.
- **Nothing to chase down later.** Only `@livediagram/cli` was ever published. The other four never are. The help centre follows (Work Tracker 1887): every `npm install` it gives names `liveworkspace`, the CLI pages say that one install brings every app's command, each shows `auth login` and `auth status`, and `lib/guards/npm-install-packages.test.ts` fails on an install line naming an unpublished package.

## Commands

| Command                                    | Runs                                                                                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `liveworkspace <app> <words…>`             | That app's CLI with the rest of the words, exactly as its own spec says                                                             |
| `livediagram <words…>`                     | `liveworkspace diagram <words…>`; likewise `liveplanner`, `livedocuments`, `livedesign`, `liveknowledge`, `livesites`, `livemanage` |
| `liveworkspace --help`                     | The apps, one line each, and how to sign in                                                                                         |
| `liveworkspace help <app> [words…]`        | That app's help for those words, as `liveworkspace <app> <words…> --help`                                                           |
| `liveworkspace --version`                  | The package's version                                                                                                               |
| `liveworkspace auth login\|status\|logout` | Sign-in for every app at once (below)                                                                                               |
| `liveworkspace skill install [--to <dir>]` | Every app's agent skill into that skills directory                                                                                  |
| `liveworkspace find <words…> [--kind <k>]` | Every app's files whose names match, one ref a row (below), as the MCP's `find_items`                                               |
| `liveworkspace image get <item> [picture]` | One picture any app's item holds, saved to a file ([Pictures](#pictures)), by that app's CLI                                        |

`<app>` is `diagram`, `plan`, `doc`, `design`, `knowledge`, `site` or `person`, the one MCP's kinds (`knowledgebase` and `kb`
are accepted for `knowledge`, `document` and `docs` for `doc`, `planner` for `plan`, `sites`, `website` and
`websites` for `site`). livesites joined at its launch ([livesites's registration](../../../../livesites/docs/specs/016-platform/platform-registration.md#launch));
its commands are livedesign's fork, their resource named for a site (`liveworkspace site site ls`, `livesites site ls`; the fork's `design` and `doc` still reach it), and `find` lists sites with `site ls`. livemanage's are its own (`liveworkspace person person ls`, `livemanage person ls`:
[its commands](../../../../livemanage/docs/specs/015-api/mcp.md)). An
unknown app is a usage error (exit 2) naming the seven. Flags may come before the app word (`liveworkspace --profile local diagram document ls`):
they are handed on to the app, `--host` and `--profile` with their values. Flags alone print the suite help, or the
version with `--version`. In any app a leading `help` word is `--help` (`livediagram help tab view`).

`find` runs each app's own list (`<noun> ls <words…> --json`) and prints each match as the MCP's ref,
`<kind>:<id>` (`plan:9f2c…`), with its name and app; `--kind` keeps one kind, `-q` prints refs alone, `--json` prints
`{ items: [{ ref, kind, name, app }] }`, and any other flag (`--shared`, `--trash`, `--archived`, `--limit`) goes to every list.
An app that fails prints its error and the rest still print; the exit code is the first failure's. Every app's
commands take a ref of their own kind wherever they take a file, so a ref from `find` or the MCP pastes straight in;
a ref of another kind is a usage error naming its app.

The package installs all eight commands. The app-named ones are shortcuts, so every example in an app's help, guides
and skill (`livediagram tab view …`) runs unchanged.

## Pictures

Every app's CLI has `image get <item> [picture] [-o <file>]`, the MCP's `view_image` for an agent with only a shell:
it saves one picture the item holds to a file (`<picture>.<png|jpg|webp|gif|pdf>` in the working directory by
default), as stored, and prints its path, type, size and pixels. `item` is any
address the app's commands take (a name, an id, a link, a ref of its own kind), or the picture's own link when that
names its item (`https://www.liveplanner.app/api/images/<id>?p=<plan>`, as `item ls` lists it), and then `picture` is
left out. `picture` is the id or that link. The read goes through the app's own picture route
([Media](../006-media/media.md#what-lives-where)) on the profile's host, as the person, so it gets exactly the
pictures they see in the editor: anything else is the route's 404, exit 3 (not found). A link on another host than
the profile's is a usage error naming the host (`--host`), so a token is never sent anywhere a link points.

`liveworkspace image get <item> [picture]` takes a ref (`plan:<id>`, as `find` and the MCP answer) or a picture's
link, and runs that app's `image get` with it, so one command reaches any app's item on that app's host; anything
else is a usage error naming the six forms (`liveworkspace <app> image get`).

`image ls`, `image add` and `image rm`, in the apps that have them, work on the person's own gallery, or a space's:
`image add chart.png --for <file>` files the picture in that file's space, `image ls --for <file>` lists that space's
pictures with the person's own, and `image ls` and `image rm` take `--space <id>`. Only a space's admin removes its
pictures. Each prints which gallery a picture is in ([One AI connection](../021-mcp/mcp.md#whose-gallery-a-picture-is-in)).

## Sign-in

- **One token for every app.** `LIVEWORKSPACE_TOKEN` comes first; an app's own variable (`LIVEDIAGRAM_TOKEN`, …)
  is read after it, so existing CI keeps working. A variable set to the empty string counts as unset, for the token,
  the host and the profile alike. Every sign-in hint names `liveworkspace auth login, or set LIVEWORKSPACE_TOKEN`;
  `auth logout` with a token in the environment names the variable that holds it.
- **One stored sign-in.** `auth login` from any app, or from `liveworkspace`, stores the token for every app. It signs
  in as the `liveworkspace-cli` OAuth client of the one MCP's authorization server
  ([One AI connection](../021-mcp/mcp.md)), whose token is named **liveworkspace CLI**. `liveworkspace auth` acts
  through livediagram's host; an app's `auth` through that app's.
- **Where it is kept.** The system's store under the service `liveworkspace`, else
  `~/.config/liveworkspace/credentials.json` at mode 0600. A sign-in kept by the old `livediagram` package is not
  read: the person signs in once more.

## Hosts and profiles

- Each app talks to its own site by default (`https://www.livediagram.app`, …).
- `--host` and the app's `<APP>_HOST` (`LIVEDIAGRAM_HOST`) point one app elsewhere.
- `~/.config/liveworkspace/config.toml` names profiles. A profile names each app's host by the app's name, and `host`
  for an app it does not name:

  ```toml
  [profiles.local]
  livediagram = "http://localhost:3101"
  liveplanner = "http://localhost:3201"
  ```

  `--profile`, `LIVEWORKSPACE_PROFILE` or the app's `<APP>_PROFILE` choose one. A profile that names no host for the
  app in use is a usage error naming the file.

## Shared settings

One config folder, `~/.config/liveworkspace/`, holds the credentials, `config.toml` (its `telemetry` setting
included) and `update.json`. The usage count's notice is said once for every app, not once an app: it names every
app and how to turn the count off, and its state is `~/.cache/liveworkspace/state.json`. `LIVEWORKSPACE_DEBUG`, `LIVEWORKSPACE_TELEMETRY` and `LIVEWORKSPACE_NO_UPDATE_CHECK`
apply to every app; each app's own names (`LIVEDIAGRAM_DEBUG`, …) keep working beside them.

## Files from `api`

`api` prints an answer by its `Content-Type`:

- **Text** (`text/*`, JSON with `application/json` or `+json`, XML with `+xml` too, SVG, JavaScript) prints as text,
  with a final newline.
- **Anything else is a file** (a picture, a PDF, a zip): its bytes are written to stdout as they came, nothing added,
  so `api GET /images/<id> > photo.png` is the original. The command waits for stdout to take them all, so a slow
  pipe never cuts the end off.
- **No `Content-Type`**: text when the bytes are valid UTF-8, else a file.
- **A terminal is never sprayed.** With a terminal on stdout a file prints nothing: a usage error (exit 2) names its
  type and size ("That is a file (image/png, 48 KB), not text") and hints the same command with `> file`.
- `--json`, with or without fields, refuses a file the same way. `-q` changes nothing.
- An error answer (status 400 and up) prints as text whatever its type, and sets the exit code.

## Every app's requests

- **A rate limit is waited out.** A `429` answer with `rate_limited` is tried again after 5, 15 and 30 seconds
  (a `Retry-After` the host sends is honoured, up to a minute), saying so on stderr each time; the fourth is the
  command's failure (exit 6). Other 429s (an AI quota) are not retried. Bulk commands (`export --all`) keep their own
  longer wait on top.
- **An upload gets the time its size needs.** A request has 30 seconds to be answered. One that sends something (a
  picture, a file, an import) has as much longer as its size takes at 1 Mbit/s, up to 2 minutes in all. One that runs
  out says the upload was too slow, how big it was and how long it had (exit 7), rather than that the host could not
  be reached.
- **A value may start with a dash.** A negative number (`-5`), a Markdown list (`"- one"`), front matter or a sentence
  is read as written, as a word or as a flag's value. A single word shaped like a flag (`--draft`) is one: give it as
  `--title=--draft`, or after `--`.
- **A closed pipe ends quietly.** Output piped into a reader that stops early (`| head`) ends the command with exit
  141, as a shell tool does, never a stack trace.

## The CLI docs

How to use the CLI is written in one place: the help centre, under `/help/developers/cli/` (on
<https://www.liveworkspace.app/help/developers/cli/>, and in each app's help in that app's words). Its pages change in
the same pull request as the commands they describe, so they ship with the release, and a help test fails when a
command has no page that names it. The repository's READMEs say how to develop the CLI and link to the help centre
for how to use it.

- `liveworkspace --help` ends with `docs:` and the overview's address (`SUITE.guide` in `@liveworkspace/cli-kit/suite`).
- Each app's top-level help ends with `Guide:` and its own page in its own help centre (`appGuidePage(app)`):
  `/help/developers/cli/`, or `/help/developers/liveknowledge-cli/` for liveknowledge.
- A network failure's hint links the Troubleshooting page (`guidePage('troubleshooting')`).

## Updates

- The update check asks npm for `liveworkspace` and names `npm i -g liveworkspace`.
- An app's API may set a floor for writes (`cli.minVersion`); it is compared with the package's version. The package
  starts at 0.4.0, above every version `@livediagram/cli` published, so a floor set for the old package still means
  what it meant.

## Publishing

- **Deploy Production publishes it.** After the Workers are live, a job builds the package and compares it with what
  npm holds. Only a real change is published, so a deploy that touched no CLI code publishes nothing.
- **Versions.** A change is published as the next patch above npm's `latest`. A higher version in
  `apps/cli/package.json` (a minor or major step, made in a pull request) is published as written.
- **No secret.** npm trusted publishing: GitHub's OIDC proves the workflow, and each release carries npm provenance.
  The very first publish of a package cannot use it (npm configures it on a package that exists), so the owner
  publishes 0.4.0 once by hand with the same script, then turns on trusted publishing for this repository's
  `deploy-production.yml`.
- **The name.** Unscoped, so `npx liveworkspace …` runs the `liveworkspace` command: npx picks a package's command by
  the package's name, and a scoped name (`@liveworkspace/cli`) would match none of the six.
- **Old package.** `@livediagram/cli` is deprecated on npm with a message naming `liveworkspace`. Its versions
  stay installable. The old package and the new one both install a `livediagram` command, so a person uninstalls the
  old one first; the deprecation message says so.
