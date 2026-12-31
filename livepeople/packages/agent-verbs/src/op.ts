// One thing an assistant or a script can do, said once (livepeople/docs/specs/015-api/mcp.md): the MCP registers it as a
// tool and the CLI runs it as a command.
import { z } from 'zod';
import type { ApiClient } from '@liveworkspace/api-client';
import {
  defineVerb,
  VerbRefusal,
  type CliProjection,
  type Verb,
  type VerbBehaviour,
} from '@liveworkspace/agent-verbs/define';
import { mcpTool, type McpToolVerb } from '@liveworkspace/agent-verbs/mcp/tool';
import { resolvePerson } from './product';

export type OpContext = {
  api: ApiClient;
  now: () => number;
  newId: () => string;
  /** The livepeople it works on, for links: `https://www.livepeople.app`. */
  host: string;
};
export type Answer = Record<string, unknown>;

type Cli<S extends z.ZodRawShape> = CliProjection & {
  text: (answer: Answer) => string[];
  /** What `-q` prints. */
  quiet?: (answer: Answer) => string[];
  /** Inputs that read better by another name as a flag: a list's, given one at a time. */
  called?: Partial<Record<keyof S & string, string>>;
  /** Inputs a command line can't write: other flags in their place, and what they mean. */
  instead?: {
    drop: readonly (keyof S & string)[];
    flags: z.ZodRawShape;
    read: (flags: Record<string, unknown>) => Record<string, unknown>;
  };
};

export type OpSpec<S extends z.ZodRawShape> = {
  tool: string;
  /** The command: `record.add`. */
  verb: string;
  title: string;
  description: string;
  behaviour: VerbBehaviour;
  idempotent?: true;
  input: S;
  /** The keys of the answer, each described. */
  output: z.ZodRawShape;
  run: (ctx: OpContext, input: z.infer<z.ZodObject<S>>) => Promise<Answer>;
  cli: Cli<S>;
};

export type Op = {
  tool: McpToolVerb;
  verb: Verb;
  run: (ctx: OpContext, input: Record<string, unknown>) => Promise<Answer>;
};

/** A mistake in what was asked, in words. */
export const refuse = (message: string, code = 'usage', status = 400) =>
  new VerbRefusal({ status, code, message, hint: '' });

type Def = { type: string; innerType?: z.ZodType };
const defOf = (schema: z.ZodType) => (schema as unknown as { _zod: { def: Def } })._zod.def;

/** How a field is typed at a command line, where every value is words: a number is read from them, and nothing between
 *  the quotes clears what may be cleared. */
function flagOf(schema: z.ZodType): z.ZodType {
  let inner = schema;
  let [optional, nullable] = [false, false];
  let { description } = schema;
  for (let def = defOf(inner); def.innerType; def = defOf(inner)) {
    optional ||= def.type !== 'nullable';
    nullable ||= def.type === 'nullable';
    inner = def.innerType;
    description ??= inner.description;
  }
  const number = defOf(inner).type === 'number';
  if (!number && !nullable) return schema;
  const flag = nullable
    ? z.string().refine((text) => !number || /^\d*$/.test(text), 'Give a whole number')
    : z.coerce.number();
  const options = inner instanceof z.ZodEnum ? `: ${inner.options.join(', ')}` : '';
  const said = flag.describe(
    `${description ?? ''}${options}${nullable ? '. Give "" to clear it' : ''}`,
  );
  return optional ? said.optional() : said;
}

function valueOf(schema: z.ZodType, value: unknown): unknown {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  if (value === '') return null;
  return typeof value === 'string' && value !== '' ? Number(value) : value;
}

const PERSON = z.string().describe('A name, the start of an id, or a link');

export function defineOp<S extends z.ZodRawShape>(spec: OpSpec<S>): Op {
  const { tool, verb, title, description, behaviour, idempotent, input, output, cli } = spec;
  const run = spec.run as Op['run'];
  const { text, quiet, instead, called = {}, ...projection } = cli;
  const nameOf = (key: string) => (called as Record<string, string | undefined>)[key] ?? key;
  const typed = Object.entries(input as unknown as Record<string, z.ZodType>).filter(
    ([key]) => key !== 'personId' && !instead?.drop.includes(key),
  );
  const flags: Record<string, z.ZodType> = Object.fromEntries(
    typed.map(([key, schema]) => [nameOf(key), flagOf(schema)]),
  );
  Object.assign(flags, instead?.flags);
  const named = input.personId as z.ZodType | undefined;
  if (named) flags.person = named.safeParse(undefined).success ? PERSON.optional() : PERSON;
  return {
    tool: mcpTool(tool, {
      behaviour,
      ...(idempotent ? { idempotent } : {}),
      title,
      description,
      inputSchema: input,
      outputSchema: output,
    }),
    run,
    verb: defineVerb({
      id: verb,
      summary: title,
      description,
      behaviour,
      input: z.object(flags),
      output: z.object(output),
      cli: projection,
      text: (answer) => text(answer),
      ...(quiet ? { quiet: (answer: Answer) => quiet(answer) } : {}),
      run: async (ctx, given) => {
        const { person, ...rest } = given as Record<string, unknown> & { person?: string };
        const values = Object.fromEntries(
          typed
            .filter(([key]) => rest[nameOf(key)] !== undefined)
            .map(([key, schema]) => [key, valueOf(schema, rest[nameOf(key)])]),
        );
        const personId =
          person === undefined
            ? {}
            : { personId: (await resolvePerson(ctx.api, person, ctx.host, ctx.log)).id };
        return run(ctx, { ...values, ...instead?.read(rest), ...personId });
      },
    }),
  };
}

/** The one of `rows` that `given` names: by id, by the start of its id, or by its exact words. */
export function pick<T extends { id: string }>(
  rows: readonly T[],
  given: string,
  what: string,
  wordsOf: (row: T) => string = () => '',
): T {
  const exact = rows.find((row) => row.id === given);
  if (exact) return exact;
  const words = given.trim().toLowerCase();
  const found = rows.filter(
    (row) =>
      (given.length >= 4 && row.id.startsWith(given)) ||
      wordsOf(row).trim().toLowerCase() === words,
  );
  const [only] = found;
  if (only && found.length === 1) return only;
  throw refuse(
    only
      ? `"${given}" is ${found.length} ${what}s here: name one by its id (${found.map((row) => row.id).join(', ')}).`
      : `This person has no ${what} "${given}". Read them to see what is there.`,
    only ? 'ambiguous' : 'not_found',
    only ? 400 : 404,
  );
}
