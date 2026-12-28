// The sheet verbs (docs/specs/029-sheets/sheet-store.md "Agents"): list a project's sheets, read one's cells by A1,
// set cells (or a CSV from a file or stdin), put a new Sheet on a tab, and insert or delete rows and columns, through
// the sheet engine the MCP's list_sheets, read_sheet, change_sheet and add_sheet share. Sheets are named by title
// or id, cells by A1, rows by number and columns by letter.
import { z } from 'zod';
import { parseCsv } from '@liveplanner/sheets';
import { defineVerb, VerbRefusal, type Verb, type VerbContext } from '../define';
import { addSheet } from '../sheets/add-sheet';
import { changeSheet } from '../sheets/change-sheet';
import { listSheets } from '../sheets/sheet-listing';
import { readSheet } from '../sheets/read-sheet';
import { cellsCsv } from '../sheets/cells-csv';
import type { SheetChange } from '../sheets/sheet-change-build';
import { changeSheetShape } from '../mcp/sheet-schema';
import { designArg } from '../mcp/sheet-schema-args';
import { columns, jsonFileOf, projectOf } from './shared';

const projectArg = z.string().describe('A name, id prefix or liveplanner URL');
const sheetArg = z.string().describe('The sheet, by title or id');
const LS_HINT = 'list the sheets with: liveplanner sheet ls <project>';

// A CSV longer or wider than a sheet, said on stderr once its rows are written.
const CSV_CUT = 'the CSV was cut at 10,000 rows or 200 columns';

const refusal = (code: string, message: string) =>
  new VerbRefusal({ status: code === 'sheet_not_found' ? 404 : 400, code, message, hint: LS_HINT });

const changeOutput = z.object({
  sheetId: z.string(),
  title: z.string(),
  applied: z.array(z.string()),
  rev: z.number().nullable(),
});

// Changes through the engine, a refusal as the verb's.
async function changeVia(
  ctx: VerbContext,
  projectRef: string,
  sheet: string,
  changes: SheetChange[],
): Promise<z.infer<typeof changeOutput>> {
  const project = await projectOf(ctx, projectRef);
  const result = await changeSheet(ctx.api, project.id, { sheet, changes }, 'cli');
  // A refusal stops the rest; the changes before it went through, and say so.
  if (result.refusal)
    throw new VerbRefusal({
      status: result.refusal.code === 'sheet_not_found' ? 404 : 400,
      code: result.refusal.code,
      message: result.refusal.message,
      lines: result.applied.length
        ? ['applied before it:', ...result.applied.map((l) => `  ${l}`)]
        : [],
      hint: LS_HINT,
    });
  return { sheetId: result.sheetId, title: result.title, applied: result.applied, rev: result.rev };
}

const changeText = ({ title, applied }: z.infer<typeof changeOutput>) =>
  applied.map((line) => `~ sheet ${JSON.stringify(title)}: ${line}`);

export const sheetLs = defineVerb({
  id: 'sheet.ls',
  summary: "List a plan's sheets",
  description:
    'Lists the sheets on the tabs of a plan: title, tab, the range in use and the id, one a line.',
  behaviour: 'read',
  input: z.object({ project: projectArg, tab: z.string().optional().describe('Only this tab id') }),
  output: z.object({
    sheets: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        tabId: z.string(),
        tabName: z.string(),
        rows: z.number(),
        cols: z.number(),
        filled: z.string().nullable(),
        elementId: z.string().nullable(),
      }),
    ),
  }),
  run: async (ctx, input) => {
    const project = await projectOf(ctx, input.project);
    return listSheets(ctx.api, project.id, input.tab);
  },
  text: ({ sheets }) =>
    sheets.length
      ? columns(sheets.map((s) => [s.title, s.tabName, s.filled ?? 'empty', s.id]))
      : ['no sheets'],
  quiet: ({ sheets }) => sheets.map((s) => s.id),
  listKey: 'sheets',
  cli: {
    positionals: ['project'],
    examples: ['liveplanner sheet ls "Budget 2027"', 'liveplanner sheet ls 3f9c --tab tab-one'],
    prints: '<title>  <tab>  <range in use>  <id>, one sheet a line',
  },
});

export const sheetGet = defineVerb({
  id: 'sheet.get',
  summary: "Read a sheet's cells",
  description:
    "Prints a range's non-empty cells (the range in use by default), one a line: the cell, its input as typed and, for a formula, what it works out to.",
  behaviour: 'read',
  input: z.object({
    project: projectArg,
    sheet: sheetArg,
    range: z.string().optional().describe('A cell or range in A1 form, like A1:D20'),
    csv: z
      .boolean()
      .optional()
      .describe(
        'Print the range as CSV instead: every row, the values as shown (what sheet add --csv reads)',
      ),
  }),
  output: z.object({
    title: z.string(),
    range: z.string(),
    // The range as CSV, under --csv.
    csv: z.string().optional(),
    cells: z.array(
      z.object({
        at: z.string(),
        input: z.string(),
        value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
        display: z.string(),
      }),
    ),
    note: z.string().optional(),
  }),
  run: async (ctx, input) => {
    const project = await projectOf(ctx, input.project);
    const read = await readSheet(ctx.api, project.id, {
      sheet: input.sheet,
      ...(input.range ? { range: input.range } : {}),
      ...(input.csv ? { whole: true } : {}),
    });
    if (!read.ok) throw refusal(read.code, read.message);
    return {
      title: read.title,
      range: read.range,
      cells: read.cells,
      ...(read.note ? { note: read.note } : {}),
      ...(input.csv ? { csv: cellsCsv(read.range, read.cells) } : {}),
    };
  },
  text: ({ cells, note, csv }) =>
    csv !== undefined
      ? csv.split('\r\n').slice(0, -1)
      : [
          ...columns(
            cells.map((c) => [
              c.at,
              c.input.startsWith('=') || !c.input ? `${c.input}  → ${c.display}` : c.input,
            ]),
          ),
          ...(note ? [note] : []),
        ],
  quiet: ({ cells }) => cells.map((c) => c.display),
  listKey: 'cells',
  cli: {
    positionals: ['project', 'sheet', 'range'],
    examples: [
      'liveplanner sheet get "Budget 2027" Costs',
      'liveplanner sheet get 3f9c Costs B2:D40 --csv > costs.csv',
    ],
    prints:
      '<cell>  <input>, and → <value> after a formula, one cell a line; under --csv, the rows as CSV',
  },
});

export const sheetSet = defineVerb({
  id: 'sheet.set',
  summary: 'Set cells of a sheet',
  description:
    'Writes values across a row from a cell, or the rows of a CSV file (stdin with --csv -) from it, read as typed: a leading = is a formula.',
  behaviour: 'destructive',
  input: z.object({
    project: projectArg,
    sheet: sheetArg,
    at: z.string().describe('The first cell, in A1 form'),
    // None when --csv gives the rows instead.
    values: z.array(z.string()).default([]).describe('Values for the row, left to right'),
    csv: z.string().optional().describe('A CSV file to write from the cell, or - for stdin'),
  }),
  output: changeOutput,
  run: async (ctx, input) => {
    const parsed = input.csv !== undefined ? parseCsv(await ctx.readInput(input.csv)) : null;
    const rows = parsed?.rows ?? [input.values];
    if (!rows.length || rows.every((r) => r.length === 0))
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'nothing to write: give values after the cell, or --csv <file>',
        hint: 'for example: liveplanner sheet set Budget Costs B2 1200 =B2*12',
      });
    const out = await changeVia(ctx, input.project, input.sheet, [
      { op: 'set', at: input.at, rows },
    ]);
    if (parsed?.truncated) ctx.notice(CSV_CUT);
    return out;
  },
  text: changeText,
  quiet: ({ sheetId }) => [sheetId],
  cli: {
    positionals: ['project', 'sheet', 'at', '...values'],
    examples: [
      'liveplanner sheet set "Budget 2027" Costs B2 1200 =B2*12',
      'cat costs.csv | liveplanner sheet set 3f9c Costs A1 --csv -',
    ],
    prints: '~ sheet "<title>": set <range>',
  },
});

export const sheetAdd = defineVerb({
  id: 'sheet.add',
  summary: 'Put a new Sheet on a tab',
  description:
    'Puts a new Sheet beside what a tab holds, titled uniquely on the tab, blank or filled from a CSV file (or stdin) from A1.',
  behaviour: 'write',
  input: z.object({
    project: projectArg,
    tab: z
      .string()
      .optional()
      .describe('The tab id, a tab in Plan; the first tab with a sheet, else the first tab'),
    title: z.string().optional().describe('The title (made unique on the tab)'),
    csv: z.string().optional().describe('A CSV file to fill it from, or - for stdin'),
    design: z
      .string()
      .optional()
      .describe('Or a JSON file of a design (heading, blocks), laid out as a template is'),
  }),
  output: z.object({
    tabId: z.string(),
    sheetId: z.string(),
    elementId: z.string(),
    title: z.string(),
    filled: z.string().nullable(),
    laidOut: z.string().optional(),
  }),
  run: async (ctx, input) => {
    if (input.csv !== undefined && input.design !== undefined)
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: 'give --csv or --design, not both',
        hint: 'liveplanner sheet add <project> --design design.json',
      });
    const design =
      input.design !== undefined
        ? await jsonFileOf(
            ctx,
            input.design,
            designArg,
            'the file is not a sheet design',
            'for example: {"heading":"Budget","blocks":[{"kind":"table","head":["Item","Cost"],"rows":[["Rent",1200]]}]}',
          )
        : undefined;
    const project = await projectOf(ctx, input.project);
    const csv = input.csv !== undefined ? await ctx.readInput(input.csv) : undefined;
    const result = await addSheet(
      ctx.api,
      project.id,
      {
        ...(input.tab ? { tabId: input.tab } : {}),
        ...(input.title ? { title: input.title } : {}),
        ...(csv !== undefined ? { csv } : {}),
        ...(design ? { design } : {}),
      },
      'cli',
    );
    if (!result.ok) throw refusal(result.code, result.message);
    if (result.truncated) ctx.notice(CSV_CUT);
    const { tabId, sheetId, elementId, title, filled, laidOut } = result;
    return { tabId, sheetId, elementId, title, filled, ...(laidOut ? { laidOut } : {}) };
  },
  text: ({ title, filled, laidOut }) => [
    `+ sheet ${JSON.stringify(title)}${filled ? `: ${filled}` : ''}`,
    ...(laidOut ? [laidOut] : []),
  ],
  quiet: ({ sheetId }) => [sheetId],
  cli: {
    positionals: ['project'],
    examples: [
      'liveplanner sheet add 3f9c --tab tab-one --csv costs.csv',
      'liveplanner sheet add "Budget 2027" --title Costs --design costs.json',
    ],
    prints: '+ sheet "<title>": <range filled>',
  },
});

// Any of change_sheet's changes from a file, in order: design, clear, format, border, merge, resize, sort, freeze,
// filter, validation, conditional formats and charts beside the cells and the rows and columns the verbs above set.
export const sheetApply = defineVerb({
  id: 'sheet.apply',
  summary: 'Change a sheet from a file',
  description:
    'Applies sheet changes from a JSON file (or stdin, with -f -), in order, each seeing the sheet as the ones ' +
    'before it left it: set, design, clear, format, border, merge, unmerge, resize, rename, sort, freeze, filter, ' +
    'validate (a dropdown or checkbox too), conditional_format, chart, insert_rows, insert_cols, delete_rows and ' +
    'delete_cols, with their clear_ ops. Each names its cells by A1 ("at" or "range"). A refused change stops the rest.',
  behaviour: 'destructive',
  input: z.object({
    project: projectArg,
    sheet: sheetArg,
    file: z.string().describe('The JSON file of changes, or - for stdin'),
  }),
  output: changeOutput,
  run: async (ctx, input) => {
    const changes = await jsonFileOf(
      ctx,
      input.file,
      changeSheetShape.changes,
      'the file is not a list of sheet changes',
      'for example: [{"op":"format","range":"A1:D1","format":{"bold":true}},{"op":"freeze","rows":1}]',
    );
    return changeVia(ctx, input.project, input.sheet, changes);
  },
  text: changeText,
  quiet: ({ sheetId }) => [sheetId],
  cli: {
    positionals: ['project', 'sheet'],
    flags: { file: { short: 'f' } },
    examples: [
      'liveplanner sheet apply "Budget 2027" Costs -f changes.json',
      'echo \'[{"op":"freeze","rows":1}]\' | liveplanner sheet apply 3f9c Costs -f -',
    ],
    prints: '~ sheet "<title>": <what changed>, one change a line',
  },
});

// Inserting or deleting rows or columns: one change a call.
function axisVerb(
  id: string,
  summary: string,
  description: string,
  where: z.ZodType<string>,
  build: (input: { where: string; count?: string; after?: boolean }) => SheetChange,
  examples: [string, string],
): Verb {
  const inserts = id.includes('insert');
  return defineVerb({
    id,
    summary,
    description,
    behaviour: inserts ? 'write' : 'destructive',
    input: z.object({
      project: projectArg,
      sheet: sheetArg,
      where,
      ...(inserts
        ? {
            count: z.string().optional().describe('How many (default 1)'),
            after: z.boolean().optional().describe('After it rather than before'),
          }
        : {}),
    }),
    output: changeOutput,
    run: async (ctx, input) => {
      const {
        project: projectRef,
        sheet,
        ...rest
      } = input as { project: string; sheet: string; where: string };
      const count = (rest as { count?: string }).count;
      if (count !== undefined && (!/^[1-9][0-9]{0,3}$/.test(count) || Number(count) > 1000))
        throw new VerbRefusal({
          status: 400,
          code: 'usage',
          message: `--count takes 1 to 1000, got ${JSON.stringify(count)}`,
          hint: examples[1],
        });
      return changeVia(ctx, projectRef, sheet, [build(rest)]);
    },
    text: changeText,
    quiet: ({ sheetId }) => [sheetId],
    cli: {
      positionals: ['project', 'sheet', 'where'],
      examples,
      prints: '~ sheet "<title>": <what changed>',
    },
  });
}

const side = (after?: boolean) => (after ? 'after' : 'before');
const count = (c?: string) => (c ? Number(c) : 1);

export const sheetInsertRows = axisVerb(
  'sheet.insert-rows',
  'Insert rows into a sheet',
  'Inserts rows before (or with --after, after) a row, by number; formulas keep reading the cells they read.',
  z.string().describe('The row number'),
  (i) => ({ op: 'insert_rows', at: Number(i.where), count: count(i.count), side: side(i.after) }),
  [
    'liveplanner sheet insert-rows Budget Costs 4',
    'liveplanner sheet insert-rows 3f9c Costs 4 --count 3 --after',
  ],
);

export const sheetInsertCols = axisVerb(
  'sheet.insert-cols',
  'Insert columns into a sheet',
  'Inserts columns before (or with --after, after) a column, by letter; formulas keep reading the cells they read.',
  z.string().describe('The column letter'),
  (i) => ({ op: 'insert_cols', at: i.where, count: count(i.count), side: side(i.after) }),
  [
    'liveplanner sheet insert-cols Budget Costs C',
    'liveplanner sheet insert-cols 3f9c Costs C --count 2 --after',
  ],
);

export const sheetRmRows = axisVerb(
  'sheet.rm-rows',
  'Delete rows from a sheet',
  'Deletes a row or a span of rows ("3:5") and their cells; a formula reading a deleted cell reads #REF!.',
  z.string().describe('A row number or span, like 3:5'),
  (i) => ({ op: 'delete_rows', rows: i.where }),
  ['liveplanner sheet rm-rows Budget Costs 7', 'liveplanner sheet rm-rows 3f9c Costs 3:5'],
);

export const sheetRmCols = axisVerb(
  'sheet.rm-cols',
  'Delete columns from a sheet',
  'Deletes a column or a span of columns ("C:E") and their cells; a formula reading a deleted cell reads #REF!.',
  z.string().describe('A column letter or span, like C:E'),
  (i) => ({ op: 'delete_cols', cols: i.where }),
  ['liveplanner sheet rm-cols Budget Costs D', 'liveplanner sheet rm-cols 3f9c Costs C:E'],
);

export const sheetVerbs: readonly Verb[] = [
  sheetLs,
  sheetGet,
  sheetSet,
  sheetAdd,
  sheetInsertRows,
  sheetInsertCols,
  sheetRmRows,
  sheetRmCols,
  sheetApply,
] as Verb[];
