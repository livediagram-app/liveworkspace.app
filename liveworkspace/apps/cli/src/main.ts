// The one CLI's own words (docs/specs/023-cli/cli.md "Commands"): `liveworkspace <app> …` runs that app's CLI with the
// rest of the words; `--help`, `--version`, and `auth`, `skill` and `telemetry` for every app at once, it answers
// itself. An app's own command (`livediagram …`) is `liveworkspace diagram …`.

import { CliError, formatError } from '@liveworkspace/cli-kit/cli-error';
import { didYouMean } from '@liveworkspace/cli-kit/did-you-mean';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { SUITE } from '@liveworkspace/cli-kit/suite';
import { APPS, appOf, type AppEntry, type AppSpec } from './apps';
import { find } from './find';
import { imageRoute } from './image';

export type SuiteDeps = {
  // The suite's own output (help, version, errors).
  io: CliIo;
  // The io an app's CLI runs on: its own nodeIo for real, a fake in tests.
  appIo: (entry: AppEntry) => CliIo;
  apps?: readonly AppSpec[];
};

const HELP_WORDS = new Set(['--help', '-h', 'help']);

// `auth` signs in for every app through livediagram's host; `telemetry` writes the one config.toml every app reads.
const SHARED_THROUGH_DIAGRAM = new Set(['auth', 'telemetry']);

export function topHelp(apps: readonly AppSpec[] = APPS): string {
  const width = Math.max(...apps.map((app) => app.id.length)) + 2;
  const cmdWidth = Math.max(...apps.map((app) => app.command.length)) + 2;
  const start: [string, string][] = [
    [`${SUITE.name} auth login`, 'sign in once, for every app'],
    [`${SUITE.name} diagram --help`, "one app's commands"],
    [`${SUITE.name} find <words…>`, 'search every app, as refs (plan:<id>) any app takes'],
    [`${SUITE.name} image get <ref> <picture>`, "save a picture any app's item holds"],
    [`${SUITE.name} skill install --to ~/.claude/skills`, "every app's agent skill"],
    [`${SUITE.envPrefix}_TOKEN=lwt_…`, 'a token for CI and agents'],
  ];
  const startWidth = Math.max(...start.map(([line]) => line.length)) + 2;
  return [
    `${SUITE.name} ${SUITE.version}: every liveworkspace app from the terminal.`,
    '',
    `usage: ${SUITE.name} <app> <command…>, or the app's own command: livediagram <command…>`,
    '',
    'apps:',
    ...apps.map((app) => `  ${app.id.padEnd(width)}${app.command.padEnd(cmdWidth)}${app.summary}`),
    '',
    'start:',
    ...start.map(([line, what]) => `  ${line.padEnd(startWidth)}${what}`),
    '',
    `docs: ${SUITE.guide}`,
    '',
  ].join('\n');
}

async function runApp(app: AppSpec, words: string[], deps: SuiteDeps): Promise<number> {
  const entry = await app.load();
  return entry.run(words, deps.appIo(entry) as never);
}

// Each app in turn, the first failure's code.
async function runEvery(words: string[], deps: SuiteDeps, apps: readonly AppSpec[]) {
  let code = 0;
  for (const app of apps) {
    const exit = await runApp(app, words, deps);
    if (code === 0) code = exit;
  }
  return code;
}

// The flags that take the next word as their value, so a word after one is no app (cli-kit globals.ts).
const VALUED_FLAGS = new Set(['--host', '--profile']);

// Where the first word that is not a flag (or a flag's value) stands: `--json diagram ls` names diagram.
function firstWordAt(argv: readonly string[]): number {
  for (let i = 0; i < argv.length; i++) {
    const word = argv[i]!;
    if (!word.startsWith('-')) return i;
    if (VALUED_FLAGS.has(word)) i += 1;
  }
  return argv.length;
}

export async function runSuite(argv: readonly string[], deps: SuiteDeps): Promise<number> {
  const apps = deps.apps ?? APPS;
  const at = firstWordAt(argv);
  // Flags before the app's word are the app's, as they are after it.
  const leading = argv.slice(0, at);
  const first = argv[at];
  const rest = [...leading, ...argv.slice(at + 1)];
  const json = argv.some((word) => word === '--json' || word.startsWith('--json='));
  try {
    if (first === undefined) {
      // Flags alone: the version when asked, else the suite's help.
      const version = leading.some((w) => w === '--version' || w === '-V');
      deps.io.stdout(version ? `${SUITE.version}\n` : topHelp(apps));
      return EXIT.done;
    }
    // `help` alone is the suite's help; `help <app> …` is that app's.
    if (HELP_WORDS.has(first)) {
      // The app it names is the first word that is no flag's value (`--profile local help diagram`).
      const namedAt = firstWordAt(rest);
      const named = rest[namedAt];
      const helped = named === undefined ? null : appOf(named, apps);
      if (!helped) {
        deps.io.stdout(topHelp(apps));
        return EXIT.done;
      }
      const after = rest.filter((_, i) => i !== namedAt);
      return await runApp(helped, [...after, '--help'], deps);
    }
    const app = appOf(first, apps);
    if (app) return await runApp(app, rest, deps);
    if (SHARED_THROUGH_DIAGRAM.has(first)) return await runApp(apps[0]!, [first, ...rest], deps);
    if (first === 'skill') return await runEvery([first, ...rest], deps, apps);
    if (first === 'find') return await find(rest, { ...deps, apps });
    if (first === 'image') {
      const routed = imageRoute(rest, apps);
      return await runApp(routed.app, routed.words, deps);
    }
    const ids = apps.map((a) => a.id);
    const near = didYouMean(first, ids);
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: `${first} is not an app; the apps are ${ids.join(', ')}`,
      hint: near
        ? `${SUITE.name} ${near} ${rest.join(' ')}`.trim()
        : `${SUITE.name} diagram ${[first, ...rest].join(' ')}`,
    });
  } catch (err) {
    if (!(err instanceof CliError)) throw err;
    deps.io.stderr(formatError(err.failure, json));
    return err.failure.exit;
  }
}
