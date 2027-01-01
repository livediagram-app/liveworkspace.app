// The three help levels (each product's docs/specs/015-api/cli.md "Help"): top, resource and verb, from the product's
// catalogue, each within its token budget. The top level's own words, its grouped rows and its examples are the
// product's (its `help/help.ts`).

import { fieldsOf, flagOf, keyOf, restName } from '../fields';
import { appGuidePage } from '../suite';
import type { AnyVerb } from './verb';

export type HelpBinding<V extends AnyVerb> = {
  // The command (`PRODUCT.name`).
  cli: string;
  resources: readonly { name: string; summary: string; alias?: string }[];
  verbsOf: (resource: string) => readonly V[];
  // The command words that name a verb directly, by its id: `apply (edit)`.
  aliases: Readonly<Record<string, string>>;
  top: {
    // What the CLI does, then how a command reads; any lines of its own before the resources.
    intro: readonly string[];
    // Top-level verbs that belong together share a line after the resource row they follow (blueprint "Help", final
    // copy, CLI82).
    grouped: readonly { words: readonly string[]; after: string; summary: string }[];
    // The commands a first read needs least are only named, on one line; `alsoNamed` go first on it, and are still
    // listed as rows when they are resources.
    namedOnly: readonly string[];
    alsoNamed: readonly string[];
    // What `<doc>` stands for.
    reference: string;
    // `Start`: a command and what it does, in one column.
    start: readonly string[];
  };
};

// A flag name longer than this (an enum's every value) keeps its description beside it, out of the column.
const FLAG_COLUMN_MAX = 28;

const verbWord = (v: AnyVerb) => v.id.slice(v.id.indexOf('.') + 1);

export function createHelp<V extends AnyVerb>({
  cli,
  resources,
  verbsOf,
  aliases,
  top,
}: HelpBinding<V>) {
  // A verb's word, with the command word that names it directly: `apply (edit)`.
  const verbWithAlias = (v: V) => {
    const alias = Object.entries(aliases).find(([, id]) => id === v.id)?.[0];
    return alias ? `${verbWord(v)} (${alias})` : verbWord(v);
  };

  function topHelp(): string {
    const label = (r: { name: string; alias?: string }) =>
      `${r.name}${r.alias ? ` (${r.alias})` : ''}`;
    const rows = resources.filter((r) => !top.namedOnly.includes(r.name));
    const groupLabel = (g: { words: readonly string[] }) => g.words.join(', ');
    const width = Math.max(
      ...rows.map((r) => label(r).length),
      ...top.grouped.map((g) => groupLabel(g).length),
    );
    const pad = (s: string) => s.padEnd(width + 2);
    return [
      ...top.intro,
      '',
      ...rows.flatMap((r) => [
        `  ${pad(label(r))}${verbsOf(r.name).map(verbWithAlias).join(', ')}`,
        ...top.grouped
          .filter((g) => g.after === r.name)
          .map((g) => `  ${pad(groupLabel(g))}${g.summary}`),
      ]),
      `  ${[...top.alsoNamed, ...top.namedOnly].join(', ')}`,
      '',
      top.reference,
      'stdout is data, hints stderr; --json (=a,b picks fields), -q refs only.',
      'Exit 0 done, 1 refused, 2 usage, 3 not found, 4 auth, 5 conflict, 6 rate limit, 7 network.',
      '',
      'Start',
      ...top.start.map((line) => `  ${line}`),
      '',
      'Sign in: auth login, or LIVEWORKSPACE_TOKEN. Never prompts.',
      `More: ${cli} <resource> --help, ${cli} guide <topic>`,
      `Guide: ${appGuidePage(cli)}`,
      '',
    ].join('\n');
  }

  function resourceHelp(resource: string): string {
    const entry = resources.find((r) => r.name === resource)!;
    const verbs = verbsOf(resource);
    const width = Math.max(...verbs.map((v) => verbWord(v).length));
    return [
      `${cli} ${resource}: ${entry.summary}`,
      '',
      ...verbs.map((v) => `  ${verbWord(v).padEnd(width + 2)}${v.summary}`),
      '',
      `More: ${cli} ${resource} <verb> --help`,
      '',
    ].join('\n');
  }

  function verbHelp(verb: V): string {
    const command = verb.id.includes('.') ? verb.id.replace('.', ' ') : verb.id;
    const positionals = verb.cli?.positionals ?? [];
    const keys = positionals.map(keyOf);
    const fields = fieldsOf(verb.input);
    const shown = (p: string) => {
      const key = keyOf(p);
      if (restName(p)) return `<${key}…>`;
      return fields.find((f) => f.key === key)?.required ? `<${key}>` : `[${key}]`;
    };
    const usage = [
      `${cli} ${command}`,
      ...positionals.map(shown),
      ...(fields.some((f) => !keys.includes(f.key)) ? ['[flags]'] : []),
    ].join(' ');
    const named = fields
      .filter((f) => !keys.includes(f.key))
      .map((f) => {
        const short = verb.cli?.flags?.[f.key]?.short;
        const name = `${short ? `-${short}, ` : ''}${flagOf(f.key)}${f.kind === 'boolean' ? '' : ` <${f.values ? f.values.join('|') : f.kind === 'number' ? 'n' : 'text'}>`}`;
        return { name, description: f.description };
      });
    // The descriptions in one column, past the longest name that is not a long list of values.
    const column = Math.max(
      0,
      ...named.map((f) => f.name.length).filter((n) => n <= FLAG_COLUMN_MAX),
    );
    const flags = named.map(({ name, description }) => `  ${name.padEnd(column)}  ${description}`);
    return [
      verb.description,
      '',
      `Usage: ${usage}`,
      ...(flags.length ? ['', 'Flags', ...flags] : []),
      ...(verb.cli
        ? [
            '',
            'Examples',
            ...verb.cli.examples.map((e) => `  ${e}`),
            '',
            `Prints: ${verb.cli.prints}`,
          ]
        : []),
      '',
    ].join('\n');
  }

  return { topHelp, resourceHelp, verbHelp };
}
