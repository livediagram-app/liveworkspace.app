// Labels on the command line (docs/specs/024-agents/knowledgebase-for-agents.md "Labels for agents"): `labels` lists
// the knowledgebase's labels, or makes one change (--make, --rename --to, --recolour --colour, --delete) and lists them
// after; `label` puts labels on a page and takes them off by name. The CLI's form of list_labels, change_labels and
// label_page, through the same shared calls (knowledge/labels.ts).
import { z } from 'zod';
import { onceMade } from '@liveworkspace/agent-verbs/part-way';
import { apiRefusalOf } from '../api-refusal';
import { defineVerb, VerbRefusal, type Verb } from '../define';
import { LabelChangeStopped, changeLabels, labelPage, labelRowsOf, listLabels } from '../knowledge';
import type { LabelChangeInput } from '../mcp/label-schema';
import { knowledgebaseOf } from './knowledge';

const docArg = z.string().describe('The knowledgebase: a name, id prefix or liveknowledge URL');

/** A comma separated list of names as given on the command line. */
const namesOf = (text: string | undefined): string[] =>
  (text ?? '')
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);

const usage = (message: string) =>
  new VerbRefusal({
    status: 400,
    code: 'usage',
    message,
    hint: 'liveknowledge labels <kb> [--make <name> [--colour <colour>] | --rename <name> --to <name> | --recolour <name> --colour <colour> | --delete <name>]',
  });

/** The one change the flags ask for, or none to list. */
function changeOf(input: {
  make?: string | undefined;
  rename?: string | undefined;
  to?: string | undefined;
  recolour?: string | undefined;
  colour?: string | undefined;
  delete?: string | undefined;
}): LabelChangeInput | null {
  const asked = [input.make, input.rename, input.recolour, input.delete].filter(
    (v) => v !== undefined,
  );
  if (asked.length > 1) throw usage('labels makes one change a call');
  // A new name or a colour beside no change that takes it: refused, or the list alone would look like it was made.
  if (input.to !== undefined && input.rename === undefined) throw usage('--to goes with --rename');
  if (input.colour !== undefined && input.make === undefined && input.recolour === undefined)
    throw usage('--colour goes with --make or --recolour');
  if (input.make !== undefined)
    return { make: input.make, ...(input.colour ? { colour: input.colour } : {}) };
  if (input.rename !== undefined) {
    if (!input.to) throw usage('--rename takes --to <new name>');
    return { rename: input.rename, to: input.to };
  }
  if (input.recolour !== undefined) {
    if (!input.colour) throw usage('--recolour takes --colour <colour>');
    return { recolour: input.recolour, colour: input.colour };
  }
  if (input.delete !== undefined) return { delete: input.delete };
  return null;
}

const row = z.object({ name: z.string(), colour: z.string(), pages: z.number() });

export const labels = defineVerb({
  id: 'labels',
  summary: 'List the labels, or make, rename, recolour or delete one',
  description:
    'Prints the knowledgebase’s labels, most used first, each with its colour and how many pages carry it. With --make, --rename --to, --recolour --colour or --delete it makes that one change first, by name, with a person’s rules (1 to 40 characters, no comma, unique ignoring case, at most 100). Changing labels needs the suggest scope, at every AI Editing level.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    make: z.string().optional().describe('Make a label with this name'),
    rename: z.string().optional().describe('Rename the label of this name (with --to)'),
    to: z.string().optional().describe('The new name, with --rename'),
    recolour: z.string().optional().describe('Recolour the label of this name (with --colour)'),
    colour: z
      .string()
      .optional()
      .describe('A standard colour’s name or #rrggbb, with --make or --recolour'),
    delete: z.string().optional().describe('Delete the label of this name from every page'),
  }),
  output: z.object({ done: z.array(z.string()), labels: z.array(row) }),
  run: async (ctx, input) => {
    const change = changeOf(input);
    const id = await knowledgebaseOf(ctx, input.doc);
    let done: string[] = [];
    if (change) {
      try {
        done = await changeLabels(ctx.api, id, [change]);
      } catch (error) {
        if (!(error instanceof LabelChangeStopped)) throw error;
        throw new VerbRefusal({
          status: 400,
          code: 'label_refused',
          message: error.message,
          hint: `list the labels with: liveknowledge labels ${JSON.stringify(input.doc)}`,
        });
      }
    }
    const read = () => listLabels(ctx.api, id);
    const labels = done.length
      ? await onceMade(
          {
            made: 'the change',
            left: 'the labels could not be read back',
            hint: `list the labels with: liveknowledge labels ${JSON.stringify(input.doc)}`,
          },
          apiRefusalOf,
          read,
        )
      : await read();
    return { done, labels: labelRowsOf(labels) };
  },
  text: ({ done, labels: rows }) => [
    ...done.map((line) => `+ ${line}`),
    ...(rows.length === 0
      ? ['no labels']
      : rows.map(
          (l) => `${l.name} · ${l.colour} · ${l.pages} ${l.pages === 1 ? 'page' : 'pages'}`,
        )),
  ],
  quiet: ({ labels: rows }) => rows.map((l) => l.name),
  cli: {
    positionals: ['doc'],
    examples: [
      'liveknowledge labels Recipes',
      'liveknowledge labels Recipes --make Vegan --colour green',
    ],
    prints: 'what changed, then each label, its colour and its page count',
  },
});

export const label = defineVerb({
  id: 'label',
  summary: 'Put labels on a page or take them off',
  description:
    'Puts labels on a page (--add) and takes them off (--remove), by name, comma separated: a label the knowledgebase does not have yet is made, with the next unused colour. A page carries at most 10. Changes none of the page’s writing; needs the suggest scope, at every AI Editing level.',
  behaviour: 'write',
  input: z.object({
    doc: docArg,
    page: z.string().describe('The page: its id, or its title when one page alone has it'),
    add: z.string().optional().describe('Labels to put on, by name, comma separated'),
    remove: z.string().optional().describe('Labels to take off, by name, comma separated'),
  }),
  output: z.object({
    page: z.string(),
    title: z.string(),
    labels: z.array(z.string()),
    made: z.array(z.string()),
  }),
  run: async (ctx, input) => {
    const add = namesOf(input.add);
    const remove = namesOf(input.remove);
    if (add.length + remove.length === 0)
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'label takes --add, --remove or both',
        hint: 'liveknowledge label <kb> <page> --add Dinner,Vegan --remove Lunch',
      });
    const id = await knowledgebaseOf(ctx, input.doc);
    const answer = await labelPage(ctx.api, id, input.page, { add, remove });
    return {
      page: answer.page.id,
      title: answer.page.title,
      labels: answer.labels,
      made: answer.made.map((l) => l.name),
    };
  },
  text: (o) => [
    `~ "${o.title}" (${o.page}) · ${o.labels.length ? o.labels.join(', ') : 'no labels'}`,
    ...(o.made.length ? [`+ made ${o.made.join(', ')}`] : []),
  ],
  quiet: (o) => o.labels,
  cli: {
    positionals: ['doc', 'page'],
    examples: [
      'liveknowledge label Recipes "Lentil Soup" --add Dinner,Vegan',
      'liveknowledge label Recipes "Lentil Soup" --remove Lunch',
    ],
    prints: 'the page and the labels it carries now',
  },
});

export const labelVerbs: readonly Verb[] = [labels, label] as Verb[];
