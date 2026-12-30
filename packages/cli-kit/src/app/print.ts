// What a verb prints on stdout (each product's docs/specs/015-api/cli.md "Output"): its compact text by default, JSON with
// --json (fields picked with --json=a,b, of each list item for a list verb), refs or ids with -q.

import { isRecord } from '@liveworkspace/model-core/is-record';
import { CliError } from '../cli-error';
import { EXIT } from '../exit-codes';
import type { AnyVerb } from './verb';

type PrintMode = { json: boolean; fields?: string[]; quiet: boolean };

function pick(value: unknown, fields: readonly string[]): unknown {
  if (!isRecord(value)) return value;
  const unknown = fields.filter((f) => !(f in value));
  if (unknown.length)
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: `unknown field ${unknown[0]} for --json`,
      lines: [`fields: ${Object.keys(value).join(', ')}`],
    });
  return Object.fromEntries(fields.map((f) => [f, value[f]]));
}

export function render(
  verb: Pick<AnyVerb, 'text' | 'json' | 'quiet' | 'listKey'>,
  output: unknown,
  mode: PrintMode,
): string {
  if (mode.quiet && verb.quiet) return lines(verb.quiet(output));
  if (mode.json || !verb.text) {
    const value = verb.json ? verb.json(output) : output;
    // A verb that streamed its JSON as it ran (`watch`) has nothing left to print.
    if (value === undefined) return '';
    if (!mode.fields) return `${JSON.stringify(value)}\n`;
    const list = verb.listKey && isRecord(value) ? value[verb.listKey] : undefined;
    const picked = Array.isArray(list)
      ? {
          ...(value as Record<string, unknown>),
          [verb.listKey!]: list.map((item) => pick(item, mode.fields!)),
        }
      : pick(value, mode.fields);
    return `${JSON.stringify(picked)}\n`;
  }
  return lines(verb.text(output));
}

const lines = (text: readonly string[]) =>
  text.map((line) => (line.endsWith('\n') ? line : `${line}\n`)).join('');
