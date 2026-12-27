// A verb's words and flags into its input (each product's blueprint "One command" step 2), for every product CLI:
// positionals in the verb's order, every other input key a `--kebab-case` flag, then the verb's schema. An unknown
// flag or a missing argument is a usage error (exit 2).

import { parseArgs } from 'node:util';
import type { z } from 'zod';
import { CliError } from './cli-error';
import { EXIT } from './exit-codes';
import { fieldsOf, flagOf, keyOf, restName, type Field } from './fields';

/** What parsing reads of a verb: its id, its input schema, and its command-line shape. */
export type ParsableVerb = {
  id: string;
  input: z.ZodObject;
  cli?: {
    positionals?: readonly string[];
    flags?: Readonly<Record<string, { short?: string } | undefined>>;
  };
};

// The arrow an edit operation draws between two elements (`connect a -> b`): a word, never a flag.
const ARROW = '->';
// A word that starts with a dash and can be no flag: a negative number (`-5`), a Markdown list (`- one`), front matter
// (`---`), or a sentence (`--force is on`). It is what the person wrote, for a flag or in its place among the words.
const DASHED_VALUE = /^(?:-[\s\d.]|--[\s-]|--[^=\s]*\s)/;
// Marks a word parseArgs must not read as a flag; no argument can hold a NUL of its own.
const LITERAL = '\0';
const asLiteral = (word: string) =>
  word === ARROW || DASHED_VALUE.test(word) ? `${LITERAL}${word}` : word;
const asWritten = (word: string) => (word.startsWith(LITERAL) ? word.slice(1) : word);
// A list flag's next words while they are `key=value` pairs: `--fields a=1 b=2` is `--fields a=1 --fields b=2`.
const PAIR = /^[^-=\s][^=\s]*=/;

const usage = (cli: string, verb: ParsableVerb, message: string) =>
  new CliError({
    exit: EXIT.usage,
    code: 'usage',
    message,
    hint: `${cli} ${verb.id.replace('.', ' ')} --help`,
  });

const shortOf = (verb: ParsableVerb, key: string) => verb.cli?.flags?.[key]?.short;

// node:util parseArgs names the offending flag in quotes ('-f, --file <value>' for a short one): one the verb does
// not take, a valued flag without its value, or a switch given one.
function flagError(
  cli: string,
  verb: ParsableVerb,
  fields: readonly Field[],
  err: unknown,
): CliError {
  const flag = /'(-{1,2}[\w-]+)/.exec(String(err))?.[1] ?? String(err);
  const field = fields.find((f) => flagOf(f.key) === flag || `-${shortOf(verb, f.key)}` === flag);
  if (!field) return usage(cli, verb, `unknown flag ${flag} for "${verb.id.replace('.', ' ')}"`);
  const name = flagOf(field.key);
  return usage(
    cli,
    verb,
    field.kind === 'boolean' ? `${name} takes no value` : `${name} needs a value`,
  );
}

// The words as parseArgs should read them: each list flag's trailing `key=value` pairs given the flag again, and each
// word that only looks like a flag (the arrow, DASHED_VALUE) marked so it stays in its place.
function normalised(words: readonly string[], listFlags: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    if (word === '--') {
      out.push(...words.slice(i));
      break;
    }
    out.push(asLiteral(word));
    if (listFlags.has(word) && i + 1 < words.length) {
      out.push(asLiteral(words[++i]!));
      while (i + 1 < words.length && PAIR.test(words[i + 1]!)) out.push(word, words[++i]!);
    }
  }
  return out;
}

export function parseVerbArgs(cli: string, verb: ParsableVerb, words: readonly string[]): unknown {
  const positionals = verb.cli?.positionals ?? [];
  const positionalKeys = positionals.map(keyOf);
  const rest = positionals.length > 0 && restName(positionals.at(-1)!) !== null;
  const fields = fieldsOf(verb.input).filter((f) => !positionalKeys.includes(f.key));
  const options = Object.fromEntries(
    fields.map((f) => {
      const short = shortOf(verb, f.key);
      return [
        flagOf(f.key).slice(2),
        {
          type: f.kind === 'boolean' ? ('boolean' as const) : ('string' as const),
          ...(f.kind === 'list' ? { multiple: true } : {}),
          ...(short ? { short } : {}),
        },
      ];
    }),
  );
  const listFlags = new Set(fields.filter((f) => f.kind === 'list').map((f) => flagOf(f.key)));
  // `--no-<flag>` turns a switch off (`--no-require-sign-in`), the last of the two forms given winning; read here, as
  // parseArgs takes it only from Node 22.4.
  const switches = new Map(
    fields
      .filter((f) => f.kind === 'boolean')
      .map((f) => [`--no-${flagOf(f.key).slice(2)}`, f.key]),
  );
  const off = new Map<string, number>();
  const end = words.indexOf('--');
  const kept = words.filter((word, i) => {
    const key = (end === -1 || i < end) && switches.get(word);
    if (key) off.set(key, i);
    return !key;
  });
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: normalised(kept, listFlags),
      options,
      strict: true,
      allowPositionals: true,
    });
  } catch (err) {
    throw flagError(cli, verb, fields, err);
  }
  const given = parsed.positionals.map(asWritten);
  if (!rest && given.length > positionals.length)
    throw usage(cli, verb, `unexpected "${given[positionals.length]}"`);
  const input: Record<string, unknown> = {};
  positionalKeys.forEach((key, i) => {
    const isRest = rest && i === positionalKeys.length - 1;
    const value = isRest ? given.slice(i) : given[i];
    if (isRest ? (value as string[]).length > 0 : value !== undefined) input[key] = value;
  });
  for (const field of fields) {
    const value = parsed.values[flagOf(field.key).slice(2)];
    if (value === undefined) continue;
    input[field.key] = Array.isArray(value)
      ? value.map((v) => asWritten(String(v)))
      : typeof value === 'string'
        ? asWritten(value)
        : value;
  }
  for (const [key, at] of off) {
    const on = words.lastIndexOf(flagOf(key));
    if (on < at) input[key] = false;
  }
  const checked = verb.input.safeParse(input);
  if (!checked.success) {
    const issue = checked.error.issues[0]!;
    const key = String(issue.path[0]);
    const position = positionals[positionalKeys.indexOf(key)];
    const name = position ? (restName(position) ? `<${key}…>` : `<${key}>`) : flagOf(key);
    throw usage(
      cli,
      verb,
      input[key] === undefined ? `missing ${name}` : `${name}: ${issue.message}`,
    );
  }
  return checked.data;
}
