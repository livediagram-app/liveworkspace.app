// How each core verb is listed (liveworkspace/docs/specs/021-mcp/mcp.md "Three layers"): its name, description, input
// schema and annotations. core.ts runs them, and is what the rest of the Worker imports.
import { FOLDER_WORDS, SPACE_WORDS } from '@liveworkspace/agent-verbs/mcp/place-schema';
import { CREATE_KINDS, KINDS } from './apps';
import type { ListedTool } from './catalogue';
import { LIST_FOLDERS_TOOL, MOVE_ITEM_TOOL } from './folder-tools';
import { VIEW_IMAGE_TOOL } from './view-image';

const REF = {
  type: 'string',
  description:
    'The item’s ref, "<kind>:<id>" (such as "diagram:Ab3dE"), as find_items or create_item answer it, or a share link’s address.',
};

const KIND_LIST =
  'diagram (livediagram), doc (livedocuments: slide decks, articles, infographics), plan (liveplanner: boards of ' +
  'cards, sheets, forms, dashboards), design (livedesign: logos, social posts, mockups), knowledgebase ' +
  '(liveknowledge: a team wiki), site (livesites: a website of pages), person (livemanage: private notes on someone you work with)';

const APP_TOOL_INPUT = {
  type: 'object',
  properties: {
    tool: { type: 'string', description: 'The tool’s name, as list_app_tools gives it.' },
    arguments: { type: 'object', description: 'Its arguments, as its input schema says.' },
    ref: {
      type: 'string',
      description:
        'The item it works on, as a ref ("plan:<id>") or a share link’s address: it goes in as the tool’s own id argument, so that can be left out.',
    },
  },
  required: ['tool'],
  additionalProperties: false,
};

export const CORE_TOOLS: readonly ListedTool[] = [
  {
    name: 'find_items',
    title: 'Find items',
    description:
      'Find the person’s items by name across their liveworkspace apps: ' +
      KIND_LIST +
      '. Answers each match with its ref ("diagram:<id>"), which every other tool takes. Pass kind to look in one ' +
      'app only; where "shared" for what other people shared with the person, "archived" or "trash" to look there. Not for what a knowledgebase says: for that, ' +
      'search_knowledge_pages (list_app_tools with kind "knowledgebase").',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Words in the item’s name. Left out: the most recent.',
        },
        kind: { type: 'string', enum: [...KINDS], description: 'Only this kind of item.' },
        where: {
          type: 'string',
          enum: ['library', 'shared', 'archived', 'trash'],
          description:
            'Where to look: the library (default: the person’s own and their spaces’ items), items others shared with the person by link, archived items, or the Trash.',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 50,
          description: 'At most this many per app (default 20).',
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'read_item',
    title: 'Read an item',
    description:
      'Read one item by its ref: a diagram’s, doc’s, plan’s, design’s or site’s tabs and what is on them; ' +
      'a knowledgebase’s page tree; a person’s details and records, which are private notes. For more detail use the kind’s own tools from list_app_tools: a plan’s ' +
      'cards (list_cards), a sheet’s cells (read_sheet), a knowledgebase page (read_knowledge_page).',
    inputSchema: {
      type: 'object',
      properties: {
        ref: REF,
        tabId: {
          type: 'string',
          description: 'Only this tab (not for a knowledgebase or a person).',
        },
      },
      required: ['ref'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'create_item',
    title: 'Create an item',
    description:
      'Make a new item: a diagram, a slide deck, an article, an infographic, a plan, a design, a knowledgebase, a site or a person. ' +
      'It starts blank (a plan from the kanban template), or from a template (each kind’s list_*_templates tool lists them; list_app_tools). ' +
      'It goes in the folder or space given, else the person’s default folder or the top of their own space. ' +
      'Answers its ref and where it is. To fill it (boxes and arrows, slides, article text, cards, pages) use the kind’s editing ' +
      'tools: list_app_tools.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: {
          type: 'string',
          enum: Object.keys(CREATE_KINDS),
          description:
            'What to make. A deck, an article and an infographic are docs (livedocuments).',
        },
        name: { type: 'string', description: 'Its name. Keep it short: at most 60 characters.' },
        template: {
          type: 'string',
          description: 'Start from this template kind instead (not for a knowledgebase page tree).',
        },
        theme: {
          type: 'string',
          description: 'A preset theme id (not for a knowledgebase or a person).',
        },
        style: {
          type: 'string',
          description:
            'A doc or diagram only: its whole look in one choice, "auto" to suit its name, or a recipe: for a doc ' +
            'such as formal-report, product-pitch, keynote, technical, workshop (livedocuments://guide/styles), for a ' +
            'diagram such as architecture, process, business, mind-map, workshop (livediagram://guide/styles). A theme ' +
            'given wins over the recipe’s. A diagram left without one is dressed to suit its name.',
        },
        font: {
          type: 'string',
          description: 'A doc or diagram only: its typeface, such as inter, lora, poppins.',
        },
        folder: { type: 'string', description: FOLDER_WORDS },
        space: { type: 'string', description: SPACE_WORDS },
      },
      required: ['kind', 'name'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
  {
    name: 'share_item',
    title: 'Share an item',
    description:
      'Make or change an item’s share link: what it grants ("participate" by default, or "view", "edit") and ' +
      'when it stops working. Answers the link. Not a person: only a human shares one.',
    inputSchema: {
      type: 'object',
      properties: {
        ref: REF,
        role: {
          type: 'string',
          enum: ['participate', 'view', 'edit'],
          description: 'What the link grants: "participate" (default), "view" or "edit".',
        },
        expiry: {
          type: 'string',
          enum: ['never', 'week', 'month', 'sixMonths'],
          description: 'When the link stops working: "never" (default).',
        },
      },
      required: ['ref'],
      additionalProperties: false,
    },
    // A link opens the item to anyone who has it (an edit link to change or delete it), so a client asks first.
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  {
    name: 'rename_item',
    title: 'Rename an item',
    description: 'Rename an item by its ref.',
    inputSchema: {
      type: 'object',
      properties: { ref: REF, name: { type: 'string', description: 'The new name.' } },
      required: ['ref', 'name'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  LIST_FOLDERS_TOOL,
  MOVE_ITEM_TOOL,
  {
    name: 'style_item',
    title: 'Restyle an item',
    description:
      'Change an item’s theme (and font, finish) at any time, on one tab or all; colours set by hand stay. ' +
      'A doc or diagram also takes a whole look. A person has a colour and a backdrop instead: style_person.',
    inputSchema: {
      type: 'object',
      properties: {
        ref: REF,
        tab: { type: 'string', description: 'One tab’s id; every tab when left out.' },
        theme: { type: 'string', description: 'A preset theme id.' },
        font: { type: 'string', description: 'A font id.' },
        finish: {
          type: 'string',
          enum: ['flexible', 'professional', 'sketch', 'marker'],
          description: 'How shapes are drawn (not a knowledgebase).',
        },
        style: {
          type: 'string',
          description: 'A doc or diagram only: a whole look, as create_item’s, or "auto".',
        },
      },
      required: ['ref'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: 'trash_item',
    title: 'Move an item to the Trash',
    description: 'Move an item to the Trash. restore_item brings it back.',
    inputSchema: {
      type: 'object',
      properties: { ref: REF },
      required: ['ref'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  {
    name: 'restore_item',
    title: 'Restore an item',
    description: 'Bring an item back from the Trash (find_items with where "trash" lists them).',
    inputSchema: {
      type: 'object',
      properties: { ref: REF },
      required: ['ref'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  VIEW_IMAGE_TOOL,
  {
    name: 'list_app_tools',
    title: 'List a kind’s editing tools',
    description:
      'The editing tools for one kind of item, beyond these core ones: a diagram’s boxes and arrows, a doc’s ' +
      'slides and article text, a plan’s cards, sheets and forms, a design’s pages, a knowledgebase’s ' +
      'pages, a site’s pages, a person’s catchups, actions and reviews, plus each kind’s comments, templates, pictures and automations. Without tools: each tool’s ' +
      'name, what it does and whether it only reads. With tools: those tools’ full descriptions and input ' +
      'schemas. read_with_app_tool runs a tool that only reads; change_with_app_tool runs one that changes something.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: [...KINDS], description: KIND_LIST },
        tools: {
          type: 'array',
          items: { type: 'string' },
          maxItems: 10,
          description: 'Tool names (from the list without this) to describe in full.',
        },
      },
      required: ['kind'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'read_with_app_tool',
    title: 'Read with an editing tool',
    description:
      'Call one of the tools list_app_tools marks readOnly (list_cards, read_plan_sheet, search_knowledge_pages, ' +
      'view_diagram_tab...) with its arguments, as its input schema says. It only reads; a tool that changes ' +
      'something runs through change_with_app_tool.',
    inputSchema: APP_TOOL_INPUT,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: 'change_with_app_tool',
    title: 'Change with an editing tool',
    description:
      'Call one of the tools list_app_tools marks as changing something (update_diagram, change_cards, ' +
      'write_article, change_plan_sheet, write_knowledge_page...) with its arguments, as its input schema says. ' +
      'A tool that only reads runs through read_with_app_tool.',
    inputSchema: APP_TOOL_INPUT,
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
];

export const CORE_NAMES: ReadonlySet<string> = new Set(CORE_TOOLS.map((t) => t.name));
