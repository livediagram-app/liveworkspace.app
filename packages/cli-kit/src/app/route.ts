// Which verb a command line names (each product's docs/specs/015-api/blueprints/cli.md "One command, start to end" step 1):
// a resource and a verb, or a top-level verb; aliases resolved; unknown words refused with a suggestion.

import { CliError } from '../cli-error';
import { didYouMean } from '../did-you-mean';
import { EXIT } from '../exit-codes';
import type { CliProduct } from '../product';

// A product's verbs as its agent-verbs' `catalogue.ts` lists them.
export type Catalogue<Verb extends { id: string }> = {
  COMMAND_ALIASES: Readonly<Record<string, string>>;
  RESOURCE_ALIASES: Readonly<Record<string, string>>;
  RESOURCES: readonly { name: string }[];
  TOP_LEVEL: readonly string[];
  /** Commands the product no longer has (`tab.add`, or a resource), each refused with why and what to run instead. */
  RETIRED_VERBS?: Readonly<Record<string, { message: string; hint: string }>>;
  verbById: (id: string) => Verb | undefined;
  verbsOf: (resource: string) => readonly Verb[];
};

export type Routed<Verb> =
  | { kind: 'top' }
  | { kind: 'resource'; resource: string }
  | { kind: 'verb'; verb: Verb; rest: string[] };

export function createRoute<Verb extends { id: string }>(
  product: Pick<CliProduct, 'name'>,
  catalogue: Catalogue<Verb>,
) {
  const { COMMAND_ALIASES, RESOURCE_ALIASES, RESOURCES, TOP_LEVEL, verbById, verbsOf } = catalogue;
  const RESOURCE_NAMES = RESOURCES.map((r) => r.name);

  function refuseRetired(command: string): void {
    const retired =
      catalogue.RETIRED_VERBS && Object.hasOwn(catalogue.RETIRED_VERBS, command)
        ? catalogue.RETIRED_VERBS[command]
        : undefined;
    if (retired) throw new CliError({ exit: EXIT.usage, code: 'usage', ...retired });
  }

  return function route(words: readonly string[]): Routed<Verb> {
    const [first, second, ...rest] = words;
    if (first === undefined) return { kind: 'top' };
    const top = TOP_LEVEL.find((t) => t === first);
    if (top) return { kind: 'verb', verb: verbById(top)!, rest: words.slice(1) };
    refuseRetired(first);
    // Own keys only: `constructor` is no alias, resource or command.
    const aliased = Object.hasOwn(COMMAND_ALIASES, first) ? COMMAND_ALIASES[first] : undefined;
    if (aliased) return { kind: 'verb', verb: verbById(aliased)!, rest: words.slice(1) };
    const resource = Object.hasOwn(RESOURCE_ALIASES, first) ? RESOURCE_ALIASES[first]! : first;
    if (!RESOURCE_NAMES.includes(resource)) {
      const near = didYouMean(first, [
        ...RESOURCE_NAMES,
        ...TOP_LEVEL,
        ...Object.keys(COMMAND_ALIASES),
      ]);
      throw new CliError({
        exit: EXIT.usage,
        code: 'usage',
        message: `unknown command "${first}"`,
        ...(near ? { lines: [`did you mean: ${near}`] } : {}),
        hint: `${product.name} --help`,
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
      hint: `${product.name} ${resource} --help`,
    });
  };
}
