// A command's help, from its verbs (each product's docs/specs/015-api/cli.md "Help"): a resource's verbs in a line each,
// and one verb's usage, flags and examples. The top level is the product's own words round `resourceRows`.
import type { AnyVerb } from './verb';
import { fieldsOf, flagOf, keyOf, restName } from '../fields';

type HelpVerb = AnyVerb;
type Resource = { name: string; alias?: string; summary: string };
export type HelpBinding = {
  cli: string;
  resources: readonly Resource[];
  verbsOf: (resource: string) => readonly HelpVerb[];
};

const verbWord = (v: HelpVerb) => v.id.slice(v.id.indexOf('.') + 1);

// A flag name longer than this (an enum's every value) keeps its description beside it, out of the column.
const FLAG_COLUMN_MAX = 28;

export function createHelp({ cli, resources, verbsOf }: HelpBinding) {
  /** Each resource with its verbs, in one column. */
  function resourceRows(): string[] {
    const label = (r: Resource) => (r.alias ? `${r.name} (${r.alias})` : r.name);
    const width = Math.max(...resources.map((r) => label(r).length));
    return resources.map(
      (r) => `  ${label(r).padEnd(width + 2)}${verbsOf(r.name).map(verbWord).join(', ')}`,
    );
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

  function verbHelp(verb: HelpVerb): string {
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

  return { resourceRows, resourceHelp, verbHelp };
}
