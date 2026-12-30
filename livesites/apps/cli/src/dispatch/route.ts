// Which verb a command line names (docs/specs/015-api/blueprints/cli.md "One command, start to end" step 1):
// a resource and a verb, or a top-level verb; aliases resolved; unknown words refused with a suggestion, and a verb a
// site no longer has (RETIRED_VERBS) refused in its own words.

import {
  RESOURCE_ALIASES,
  RESOURCES,
  RETIRED_VERBS,
  TOP_LEVEL,
  verbById,
  verbsOf,
  type Verb,
} from '@livesites/agent-verbs';
import { CliError } from '../output/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';
import { didYouMean } from '@liveworkspace/cli-kit/did-you-mean';

type Routed =
  | { kind: 'top' }
  | { kind: 'resource'; resource: string }
  | { kind: 'verb'; verb: Verb; rest: string[] };

const RESOURCE_NAMES = RESOURCES.map((r) => r.name);

// A command a site no longer has (`element`: a site is made of sections; `tab add`: it has one tab) says why and what
// to run instead.
function refuseRetired(command: string): void {
  const retired = Object.hasOwn(RETIRED_VERBS, command) ? RETIRED_VERBS[command] : undefined;
  if (retired)
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: retired.message,
      hint: retired.hint,
    });
}

export function route(words: readonly string[]): Routed {
  const [first, second, ...rest] = words;
  if (first === undefined) return { kind: 'top' };
  const top = TOP_LEVEL.find((t) => t === first);
  if (top) return { kind: 'verb', verb: verbById(top)!, rest: words.slice(1) };
  refuseRetired(first);
  // Own keys only: `constructor` is no alias, resource or command.
  const resource = Object.hasOwn(RESOURCE_ALIASES, first) ? RESOURCE_ALIASES[first]! : first;
  if (!RESOURCE_NAMES.includes(resource)) {
    const near = didYouMean(first, [...RESOURCE_NAMES, ...TOP_LEVEL]);
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: `unknown command "${first}"`,
      ...(near ? { lines: [`did you mean: ${near}`] } : {}),
      hint: 'livesites --help',
    });
  }
  if (second === undefined) return { kind: 'resource', resource };
  const verb = verbById(`${resource}.${second}`);
  if (verb) return { kind: 'verb', verb, rest };
  refuseRetired(`${resource}.${second}`);
  const near = didYouMean(
    second,
    verbsOf(resource).map((v) => v.id.slice(resource.length + 1)),
  );
  throw new CliError({
    exit: EXIT.usage,
    code: 'usage',
    message: `unknown verb "${second}" for "${resource}"`,
    ...(near ? { lines: [`did you mean: ${near}`] } : {}),
    hint: `livesites ${resource} --help`,
  });
}
