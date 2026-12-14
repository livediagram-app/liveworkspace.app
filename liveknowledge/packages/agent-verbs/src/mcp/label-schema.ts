// The label tools' input and output shapes (docs/specs/024-agents/knowledgebase-for-agents.md "Labels for agents";
// blueprint docs/specs/030-knowledgebase/blueprints/page-labels.md "Interfaces and contracts"): list_labels,
// change_labels and label_page, and the `labels` create_page, write_page and create_document take. A label is named by
// its name, ignoring case, with a person's rules: 1 to 40 characters, no comma, unique ignoring case, at most 100 a
// knowledgebase and 10 a page.
import { z } from 'zod';
import { LABEL_NAME_MAX, MAX_KNOWLEDGEBASE_LABELS, MAX_PAGE_LABELS } from '@liveknowledge/document';

const documentId = z.string().describe('The knowledgebase id (from find_documents).');
const next = z.string().describe('The tool to call next for more, and with what.');
const labelName = z
  .string()
  .min(1)
  .max(LABEL_NAME_MAX)
  .describe(`A label’s name, ignoring case: 1 to ${LABEL_NAME_MAX} characters, no comma.`);
const colour = z
  .string()
  .min(1)
  .max(20)
  .describe(
    'A standard colour’s name (blue, green, orange, violet, teal, pink, red, yellow, grey and the rest) or #rrggbb.',
  );

/** The labels a page is written with, by name: those the knowledgebase lacks are made. */
export const labelNamesInput = z
  .array(labelName)
  .min(1)
  .max(MAX_PAGE_LABELS)
  .optional()
  .describe(
    `Labels to put on the page, by name (for example ["Dinner", "Vegan"]), at most ${MAX_PAGE_LABELS} a page. A ` +
      'label the knowledgebase does not have yet is made, with the next unused colour.',
  );

/** The labels a page carries after a write, by name. */
export const pageLabelNames = z
  .array(z.string())
  .optional()
  .describe('The labels the page carries now, by name; absent when the write named none.');

const labelRow = z.object({
  name: z.string().describe('The label’s name.'),
  colour: z.string().describe('Its colour: a standard colour’s name or #rrggbb.'),
  pages: z.number().describe('How many pages carry it.'),
});

export const listLabelsShape = { documentId };
export const listLabelsOutput = {
  count: z.number().describe('How many labels the knowledgebase has.'),
  labels: z.array(labelRow).describe('Every label, most used first.'),
  next,
};

const makeChange = z
  .object({ make: labelName, colour: colour.optional() })
  .describe('Make a label (no colour: the next unused one).');
const renameChange = z
  .object({ rename: labelName, to: labelName })
  .describe('Rename a label; every page carrying it shows the new name.');
const recolourChange = z
  .object({ recolour: labelName, colour })
  .describe('Give a label another colour.');
const deleteChange = z
  .object({ delete: labelName })
  .describe('Delete a label: it comes off every page; no page’s writing changes.');

/** One change to the knowledgebase's labels, as change_labels and the CLI's `labels` take it. */
export const labelChange = z.union([makeChange, renameChange, recolourChange, deleteChange]);
export type LabelChangeInput = z.infer<typeof labelChange>;

export const changeLabelsShape = {
  documentId,
  changes: z
    .array(labelChange)
    .min(1)
    .max(MAX_KNOWLEDGEBASE_LABELS)
    .describe(
      'The changes, made in order: { make, colour? }, { rename, to }, { recolour, colour } or { delete }, each ' +
        'naming a label by its name. A change that is refused stops the rest; those before it stand.',
    ),
};
export const changeLabelsOutput = {
  done: z.array(z.string()).describe('What each change did, in words, in order.'),
  labels: z.array(labelRow).describe('Every label now, most used first.'),
  next,
};

export const labelPageShape = {
  documentId,
  page: z
    .string()
    .min(1)
    .describe('The page: its id, or its title when one page alone has that title.'),
  add: z
    .array(labelName)
    .min(1)
    .max(MAX_KNOWLEDGEBASE_LABELS)
    .optional()
    .describe(
      'Labels to put on the page, by name. A label the knowledgebase does not have yet is made, with the next ' +
        `unused colour. A page carries at most ${MAX_PAGE_LABELS}.`,
    ),
  remove: z
    .array(labelName)
    .min(1)
    .max(MAX_KNOWLEDGEBASE_LABELS)
    .optional()
    .describe('Labels to take off the page, by name. Taken off before add puts any on.'),
};
export const labelPageOutput = {
  page: z.string().describe('The page id.'),
  title: z.string().describe('The page title.'),
  labels: z.array(z.string()).describe('The labels the page carries now, by name, in its order.'),
  made: z.array(z.string()).describe('The labels this call made, by name.'),
  next,
};
