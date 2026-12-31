# liveworkspace

The command line for [liveworkspace](https://www.liveworkspace.app): read, build, edit and discuss your diagrams,
plans, docs, designs, knowledgebases, sites and people from a terminal, built first for coding agents and second for scripts.

```bash
npx liveworkspace --help
```

or install it, which gives you the `liveworkspace` command and each app's own:

```bash
npm install -g liveworkspace
liveworkspace --help
```

| App           | Command           | Same as                     |
| ------------- | ----------------- | --------------------------- |
| livediagram   | `livediagram …`   | `liveworkspace diagram …`   |
| liveplanner   | `liveplanner …`   | `liveworkspace plan …`      |
| livedocuments | `livedocuments …` | `liveworkspace doc …`       |
| livedesign    | `livedesign …`    | `liveworkspace design …`    |
| liveknowledge | `liveknowledge …` | `liveworkspace knowledge …` |
| livesites     | `livesites …`     | `liveworkspace site …`      |
| livepeople    | `livepeople …`    | `liveworkspace person …`    |

Coming from `@livediagram/cli`? Run `npm uninstall -g @livediagram/cli` first: both install a `livediagram` command.

## Sign in

```bash
liveworkspace auth login            # through your browser, once for every app
export LIVEWORKSPACE_TOKEN=lwt_...  # or a token, for CI and agents
```

## Documentation

Everything else, from your first commands to scripting, exit codes and troubleshooting, is in the help centre:
**[liveworkspace CLI docs](https://www.liveworkspace.app/help/developers/cli/)**. Each app's own commands are in its
help: [livediagram](https://www.livediagram.app/help/developers/cli/),
[liveplanner](https://www.liveplanner.app/help/developers/cli/),
[livedocuments](https://www.livedocuments.app/help/developers/cli/),
[livedesign](https://www.livedesign.app/help/developers/cli/),
[liveknowledge](https://www.liveknowledge.app/help/developers/liveknowledge-cli/),
[livesites](https://www.livesites.app/help/developers/cli/),
[livepeople](https://www.livepeople.app/help/developers/cli/). In a terminal, `<app> --help` and `<app> guide <topic>`
say the same.

## Privacy

The CLI counts which commands succeed (the command's name only: never arguments, documents or hosts). Turn it off with
`liveworkspace telemetry off`, `LIVEWORKSPACE_TELEMETRY=0` or `DO_NOT_TRACK=1`.

MIT licensed. The notices of bundled packages are in `THIRD_PARTY_LICENSES`.
