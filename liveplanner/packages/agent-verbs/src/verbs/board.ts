// The board verb (docs/specs/026-plan/plan-agents.md "Adding a board"): `board add` puts a Plan board on a tab,
// from a preset or columns by name, through the Plan engine the MCP's add_board shares.
import { z } from 'zod';
import { BOARD_LAYOUTS, CARD_SIZES, PLAN_BOARD_PRESET_IDS } from '@liveplanner/items';
import { defineVerb, VerbRefusal } from '../define';
import { addBoard } from '../plan/add-board';
import { changeBoard, EVERY_TYPE } from '../plan/change-board';
import { projectOf } from './shared';

const csv = (v: string | undefined) =>
  v
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export const boardAdd = defineVerb({
  id: 'board.add',
  summary: 'Add a Plan board',
  description:
    'Puts a Plan board on a tab, beside what it holds: a preset, or columns by name. A column named like one the plan already has shares it.',
  behaviour: 'write',
  input: z.object({
    project: z.string().describe('A name, id prefix or liveplanner URL'),
    tab: z
      .string()
      .optional()
      .describe('The tab id, a tab in Plan; the first tab with a board, else the first tab'),
    preset: z
      .enum(PLAN_BOARD_PRESET_IDS)
      .optional()
      .describe('A ready-made board (default kanban)'),
    title: z.string().optional().describe('The board title'),
    columns: z.string().optional().describe('Column names, comma separated, left to right'),
    types: z.string().optional().describe('The card types it takes, comma separated'),
    layout: z.enum(BOARD_LAYOUTS).optional().describe('columns (the default) or rows'),
  }),
  output: z.object({
    tabId: z.string(),
    elementId: z.string(),
    title: z.string(),
    columns: z.array(z.object({ name: z.string(), status: z.string() })),
    layout: z.enum(BOARD_LAYOUTS),
  }),
  run: async (ctx, input) => {
    const project = await projectOf(ctx, input.project);
    const columns = csv(input.columns);
    const types = csv(input.types);
    const result = await addBoard(
      ctx.api,
      project.id,
      {
        ...(input.tab ? { tabId: input.tab } : {}),
        ...(input.preset ? { preset: input.preset } : {}),
        ...(input.title ? { title: input.title } : {}),
        ...(columns ? { columns } : {}),
        ...(types ? { types } : {}),
        ...(input.layout ? { layout: input.layout } : {}),
      },
      'cli',
    );
    if (!result.ok)
      throw new VerbRefusal({
        status: 400,
        code: result.code,
        message: result.message,
        hint: 'presets: ' + PLAN_BOARD_PRESET_IDS.join(', '),
      });
    return {
      tabId: result.tabId,
      elementId: result.elementId,
      title: result.title,
      columns: result.columns,
      layout: result.layout,
    };
  },
  text: ({ title, columns, layout }) => [
    `+ board ${JSON.stringify(title)}: ${columns.map((c) => c.name).join(' · ')}${layout === 'rows' ? ' (rows)' : ''}`,
  ],
  quiet: ({ elementId }) => [elementId],
  cli: {
    positionals: ['project'],
    examples: [
      'liveplanner board add "Sprint 14" --preset sprint',
      'liveplanner board add 3f9c --columns "Ideas,Doing,Shipped" --title Roadmap --types project --layout rows',
    ],
    prints: '+ board "<title>": <column> · <column> ...',
  },
});

// "Priority descending, Due Date" as Sort Cards levels; "none" (or nothing) is none.
export function sortLevels(
  text: string,
): { field: string; direction?: 'ascending' | 'descending' }[] {
  if (text.trim().toLowerCase() === 'none') return [];
  return csv(text)!.map((part) => {
    const m = /^(.*?)\s+(ascending|descending|asc|desc)$/i.exec(part);
    if (!m) return { field: part };
    return {
      field: m[1]!.trim(),
      direction: m[2]!.toLowerCase().startsWith('desc') ? 'descending' : 'ascending',
    };
  });
}

// `old=new` pairs as change_board's renameColumns: none when none is given.
export function renamesOf(
  pairs: readonly string[] | undefined,
): Record<string, string> | undefined {
  if (!pairs?.length) return undefined;
  const out: Record<string, string> = {};
  for (const pair of pairs) {
    const at = pair.indexOf('=');
    const from = pair.slice(0, at).trim();
    const to = pair.slice(at + 1).trim();
    if (at < 0 || !from || !to)
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: `--rename-columns takes old=new, got ${JSON.stringify(pair)}`,
        hint: 'for example: liveplanner board set <project> <board> --rename-columns "To Do=Backlog"',
      });
    out[from] = to;
  }
  return out;
}

export const boardSet = defineVerb({
  id: 'board.set',
  summary: 'Change a Plan board',
  description:
    "Changes a board's title, columns (a name it has keeps its cards), card types, sort, widgets, cards or swimlanes.",
  behaviour: 'write',
  input: z.object({
    project: z.string().describe('A name, id prefix or liveplanner URL'),
    board: z.string().describe('The board, by title or element id'),
    title: z.string().optional().describe('A new title'),
    columns: z.string().optional().describe('Every column, comma separated'),
    types: z.string().optional().describe('Card types, comma separated; "all"'),
    sort: z
      .string()
      .optional()
      .describe('Up to two fields, comma separated ("Priority desc, Due Date"); "none"'),
    done: z.string().optional().describe('Done columns, comma separated; "none"'),
    addWidgets: z
      .string()
      .optional()
      .describe('Widgets to add, comma separated (count, due, "Budget Sum")'),
    removeWidgets: z.string().optional().describe('Widgets to take off'),
    cardSize: z.enum(CARD_SIZES).optional().describe('One line, or every field'),
    cardFields: z
      .string()
      .optional()
      .describe('Built-in fields its cards show, comma separated; "none"'),
    swimlanes: z.string().optional().describe('none, assignee, type, priority, status or a field'),
    renameColumns: z
      .array(z.string())
      .optional()
      .describe('old=new, keeping its cards and WIP limit; repeatable'),
  }),
  output: z.object({
    elementId: z.string(),
    title: z.string(),
    columns: z.array(
      z.object({ name: z.string(), status: z.string(), done: z.literal(true).optional() }),
    ),
    takes: z.union([z.array(z.string()), z.literal('every type')]),
    cardSize: z.string(),
    cardFields: z.array(z.string()),
    sortBy: z.array(z.string()),
    widgets: z.array(z.string()),
  }),
  run: async (ctx, input) => {
    const renameColumns = renamesOf(input.renameColumns);
    const project = await projectOf(ctx, input.project);
    const columns = csv(input.columns);
    const types = input.types?.trim().toLowerCase() === 'all' ? EVERY_TYPE : csv(input.types);
    const doneColumns = input.done?.trim().toLowerCase() === 'none' ? [] : csv(input.done);
    const add = csv(input.addWidgets);
    const remove = csv(input.removeWidgets);
    const cardFields =
      input.cardFields?.trim().toLowerCase() === 'none' ? [] : csv(input.cardFields);
    const result = await changeBoard(
      ctx.api,
      project.id,
      {
        board: input.board,
        ...(input.title ? { title: input.title } : {}),
        ...(columns ? { columns } : {}),
        ...(types ? { types } : {}),
        ...(input.sort !== undefined ? { sortBy: sortLevels(input.sort) } : {}),
        ...(doneColumns ? { doneColumns } : {}),
        ...(add || remove ? { widgets: { add, remove } } : {}),
        ...(input.cardSize ? { cardSize: input.cardSize } : {}),
        ...(cardFields ? { cardFields } : {}),
        ...(input.swimlanes !== undefined ? { swimlanes: input.swimlanes } : {}),
        ...(renameColumns ? { renameColumns } : {}),
      },
      'cli',
    );
    if (!result.ok)
      throw new VerbRefusal({
        status: result.code === 'board_unknown' ? 404 : 400,
        code: result.code,
        message: result.message,
        hint: 'list the boards with: liveplanner item ls <project>',
      });
    return {
      elementId: result.elementId,
      title: result.title,
      columns: result.columns,
      takes: result.takes,
      cardSize: result.cardSize,
      cardFields: result.cardFields,
      sortBy: result.sortBy,
      widgets: result.widgets,
    };
  },
  text: ({ title, columns, takes, sortBy, widgets }) => [
    `~ board ${JSON.stringify(title)}: ${columns.map((c) => `${c.name}${c.done ? ' ✓' : ''}`).join(' · ')} (takes ${
      takes === 'every type' ? takes : takes.length ? takes.join(', ') : 'no type'
    })${sortBy.length ? `, sorted by ${sortBy.join(', then ')}` : ''}`,
    `  widgets: ${widgets.length ? widgets.join(' · ') : 'none'}`,
  ],
  quiet: ({ elementId }) => [elementId],
  cli: {
    positionals: ['project', 'board'],
    examples: [
      'liveplanner board set 3f9c Roadmap --columns "Now,Next,Done" --sort "Priority desc"',
      'liveplanner board set 3f9c Kanban --rename-columns "To Do=Backlog" --swimlanes assignee',
    ],
    prints: '~ board "<title>": its columns and types, then its widgets',
  },
});

// The board's layout and Rows' settings (docs/specs/026-plan/board-layouts.md "Agents"), through change_board.
export const boardLayout = defineVerb({
  id: 'board.layout',
  summary: 'Set a Plan board’s layout',
  description:
    "Sets a board's layout, columns or rows, and Rows' sections, row fields and tick circles, kept while it shows columns.",
  behaviour: 'write',
  input: z.object({
    project: z.string().describe('A name, id prefix or liveplanner URL'),
    board: z.string().describe('The board, by title or element id'),
    layout: z.enum(BOARD_LAYOUTS).optional().describe('columns or rows'),
    sections: z.string().optional().describe('column, assignee, type, priority or a field'),
    rowFields: z
      .string()
      .optional()
      .describe('The fields each row lines up, comma separated, or none'),
    ticks: z.enum(['on', 'off']).optional().describe('Tick circles on or off'),
    tickColumn: z.string().optional().describe('The done column a tick moves a card to'),
  }),
  output: z.object({
    elementId: z.string(),
    title: z.string(),
    layout: z.enum(BOARD_LAYOUTS),
    rows: z.object({
      sections: z.string(),
      rowFields: z.array(z.string()),
      tickCircles: z.boolean(),
      tickColumn: z.string().nullable(),
    }),
  }),
  run: async (ctx, input) => {
    const project = await projectOf(ctx, input.project);
    // "none" is what an answer with no row fields prints, as `board set --card-fields none` takes it.
    const rowFields = input.rowFields?.trim().toLowerCase() === 'none' ? [] : csv(input.rowFields);
    const result = await changeBoard(
      ctx.api,
      project.id,
      {
        board: input.board,
        ...(input.layout ? { layout: input.layout } : {}),
        ...(input.sections !== undefined ? { sections: input.sections } : {}),
        ...(rowFields ? { rowFields } : {}),
        ...(input.ticks ? { tickCircles: input.ticks === 'on' } : {}),
        ...(input.tickColumn !== undefined ? { tickColumn: input.tickColumn } : {}),
      },
      'cli',
    );
    if (!result.ok)
      throw new VerbRefusal({
        status: result.code === 'board_unknown' ? 404 : 400,
        code: result.code,
        message: result.message,
        hint: 'list the boards with: liveplanner item ls <project>',
      });
    return {
      elementId: result.elementId,
      title: result.title,
      layout: result.layout,
      rows: result.rows,
    };
  },
  text: ({ title, layout, rows }) => [
    `~ board ${JSON.stringify(title)}: ${layout}`,
    `  rows: sections by ${rows.sections}; fields ${rows.rowFields.join(' · ') || 'none'}; ticks ${
      rows.tickCircles ? `to ${rows.tickColumn}` : 'off'
    }`,
  ],
  quiet: ({ elementId }) => [elementId],
  cli: {
    positionals: ['project', 'board'],
    examples: [
      'liveplanner board layout 3f9c Sprint --layout rows --sections App',
      'liveplanner board layout 3f9c Reminders --row-fields "Due Date,Repeats" --ticks off',
    ],
    prints: '~ board "<title>": its layout, then Rows\' settings',
  },
});

export const boardVerbs = [boardAdd, boardSet, boardLayout];
