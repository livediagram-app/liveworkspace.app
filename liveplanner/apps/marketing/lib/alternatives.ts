import type { Alternative, Comparisons } from '@liveworkspace/comparisons';
import { SITE_URL } from '@liveplanner/ui';
import {
  GUEST_START,
  SHARE_LINKS,
  AGENTS,
  FREE,
  ACCOUNT,
  SESSIONS,
  CARD_LAYOUTS,
  CROSS_PLAN,
  MERGE_CARDS,
  FROM_PHOTO,
  AUTOMATIONS_ROW,
  GANTT_CLASHES,
  CSV_IN,
  TRACKER_IN,
} from './alternatives-facts';
import { PLATFORM_ALTERNATIVES } from './alternatives-platforms';
import {
  DASHBOARD_US,
  FORMS_US,
  FREE_FAQ_TRIAL,
  FREE_SHORT,
  PRICE_US,
  SHEETS_US,
} from './alternatives-facts';

// liveplanner's comparisons, drawn by @liveworkspace/comparisons (packages/comparisons/README.md
// "liveplanner"). The hub, every page, their metadata and the sitemap read this list, so adding a
// competitor is a one-place change. Bump the date with any change to them.
const UPDATED = new Date('2026-12-18');

const LIST: Alternative[] = [
  {
    slug: 'trello',
    name: 'Trello',
    highlights: ['WIP limits', 'Sheets beside the board', 'No sign-up'],
    title: 'Trello alternative · liveplanner',
    description:
      'A free Trello alternative: kanban boards with WIP limits, your own card types, Sheets, Dashboards and Forms, with no sign-up to start.',
    h1: 'The free Trello alternative',
    lede: 'Trello made the kanban board familiar to everyone: lists, cards, drag and drop. liveplanner keeps that simplicity and puts more beside it in one plan: Sheets with real formulas, Dashboards of live slots and Forms whose answers arrive as cards, all free and ready without an account.',
    rows: [
      {
        label: 'Price',
        us: PRICE_US,
        them: 'Free for up to 10 collaborators, then paid plans per user',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a board',
      },
      { label: 'Kanban boards', us: 'Yes, with WIP limits and swimlanes', them: 'Yes, its core' },
      { ...AUTOMATIONS_ROW, them: 'Butler rules and buttons, 250 runs a month free' },
      {
        label: 'Custom fields',
        us: 'Card types with fields of your own',
        them: 'Custom fields on cards, on paid plans',
      },
      {
        label: 'Beyond the board',
        us: 'Sheets, Dashboards, Forms and Gantt and calendar charts in the same plan, all free',
        them: 'Timeline, calendar and table views on Premium, and Power-Ups for integrations',
      },
    ],
    themBest: [
      'You want the most widely known kanban board, with polished mobile apps your team already uses.',
      'Your work leans on Power-Ups and integrations from Trello’s large ecosystem.',
      'Your organisation already runs on Atlassian, and Trello fits beside Jira and Confluence.',
    ],
    usBest: [
      'Boards with WIP limits: a column’s count turns amber the moment it goes over, and swimlanes split the board by assignee, type, priority or any field.',
      'One card, every board: the same card can sit on the sprint board and the roadmap, and moving it on one moves it on both.',
      SESSIONS,
      'Card types of your own, with text, number, date, choice, person, formula and linked-card fields, and card templates that start a card already filled in.',
      'A Sheet tab with over 150 functions next to the board, reading its cards or listing them as rows that stay linked both ways.',
      'A Gantt chart and due and start calendars drawn from the cards, free for everyone, with bars you drag to change dates.',
      'Publish a board as a public roadmap: visitors upvote cards and send ideas through a form, with no account needed.',
      'Forms on a public link: each answer becomes a card on the board, ready to move along, and no account is needed to answer.',
      'Dashboards that bring boards, sheets, charts and notes onto one page, all live.',
      FREE_SHORT,
      CARD_LAYOUTS,
      CROSS_PLAN,
      MERGE_CARDS,
      FROM_PHOTO,
    ],
    sections: [
      {
        heading: 'The board you know, with room to grow',
        paragraphs: [
          'A liveplanner board works the way a Trello board does: columns of cards you drag along as the work moves. Open a card for its description, checklist, assignee, dates and comments, and @mention a teammate to send them an email that opens it. Then the board goes a little further: WIP limits on columns, swimlanes by any field, header widgets such as Due Soon and Stale Cards that narrow the board to just those cards, and hidden writing with a reveal for retros.',
          'Cards are items rather than copies, so one card can appear on several boards at once. A team board and a personal board can show the same work without anyone keeping two lists in step.',
        ],
      },
      {
        heading: 'Everything for the work, in one plan',
        paragraphs: [
          'A plan holds as many tabs as you need. Beside a Board tab you can add a Sheet tab for the budget, a Form tab that collects requests, and a Dashboard tab that shows the board, the sheet and a Gantt chart of the cards on one page. Everything reads from the same cards, so nothing has to be copied across or kept in sync by hand.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE, `Coming from Trello? ${TRACKER_IN}`],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Trello?',
        a: FREE_FAQ_TRIAL,
      },
      {
        q: 'Can I move my Trello boards across?',
        a: 'Yes. Export the board from Trello as JSON and import it: it becomes a new Board tab, with Trello’s lists as columns and each card keeping its description, members, dates, labels, checklists and comments. Archived lists and cards are left out. It is a one-off import, not a sync.',
      },
      {
        q: 'Does liveplanner have Power-Ups or automations?',
        a: 'Automations, yes: rules act when a card moves, a field changes, a form response lands or a due date nears, from a ready-made template or your own, much as Butler does. Power-Ups, no: there is no marketplace of add-ons. A REST API, an MCP server and a command-line tool let your own scripts and AI agents read and change the cards instead.',
      },
      {
        q: 'Do my teammates need an account?',
        a: `No. Share a link and anyone who opens it works on the board with you, live, without signing up. ${ACCOUNT}`,
      },
    ],
  },
  {
    slug: 'asana',
    name: 'Asana',
    highlights: ['No seats needed', 'Live Gantt chart', 'No trackers'],
    title: 'Asana alternative · liveplanner',
    description:
      'A free Asana alternative: boards of cards, Gantt and calendar charts, Sheets, Dashboards and Forms, with no seats needed and no sign-up to start.',
    h1: 'A free Asana alternative',
    lede: 'Asana is a mature work-management platform, built for organisations coordinating many teams and goals. liveplanner is a lighter place to plan: boards of cards, live charts of them, sheets, dashboards and forms in one plan, free for everyone and ready without an account.',
    rows: [
      {
        label: 'Price',
        us: PRICE_US,
        them: 'Free for up to two people, then paid plans per seat',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a plan',
      },
      {
        label: 'Views of the work',
        us: 'Boards, Gantt chart, due and start calendars, charts by field, all free',
        them: 'List, board and calendar views, with timeline and Gantt on paid plans',
      },
      {
        label: 'Spreadsheets',
        us: 'Sheet tabs with over 150 functions',
        them: 'Not a spreadsheet tool',
      },
      {
        label: 'Forms',
        us: FORMS_US,
        them: 'Forms that create tasks, on paid plans',
      },
      { ...AUTOMATIONS_ROW, them: 'Rules on paid plans' },
    ],
    themBest: [
      'You need portfolio and goal tracking across many teams, with workload and reporting built for managers.',
      'You rely on rules, approvals and a large catalogue of integrations to route work automatically.',
      'Your organisation wants enterprise administration, security controls and support from one vendor.',
    ],
    usBest: [
      'No seats needed: almost every feature works on the free plan, and nobody needs an account to start.',
      'A Gantt chart, due and start calendars and charts by field, all drawn live from the cards, with bars you drag to change dates.',
      SESSIONS,
      GANTT_CLASHES,
      'Automations free with a sign-in: rules that move, assign and label cards on card, form, time and email triggers, and post to Slack or Microsoft Teams.',
      'Card types of your own with the fields your team tracks, from text and numbers to a link to another card.',
      'Sheet tabs beside the board, with formulas that read the cards or list them as rows linked both ways.',
      'Dashboards of live slots: a board you can work on, a sheet you can edit, a chart, a figure like Completion, or a note.',
      'Forms on a public link, each answer landing as a card or a row the moment it is sent.',
      AGENTS,
      CARD_LAYOUTS,
      CROSS_PLAN,
      MERGE_CARDS,
      FROM_PHOTO,
    ],
    sections: [
      {
        heading: 'Planning without the overhead',
        paragraphs: [
          'Asana is at its best when a whole organisation plans in it, with portfolios, goals and workload views tying teams together. Many teams need less: a board of the work, dates on the cards, a chart of what runs when, and a place to share it. liveplanner aims at that. A plan opens in a click, every tab is live for everyone, and there is nothing to configure before you can start.',
        ],
      },
      {
        heading: 'Charts that are never out of date',
        paragraphs: [
          'Every chart in liveplanner is drawn from the cards themselves. The Gantt chart draws a bar from each card’s start to its due date, filled to the share of its child cards that are done; drag an end to change the date. The calendars list what is due or starting each day, and Cards by Field breaks the work down by person, priority or any field of your own. Cycle Time, Throughput and Cumulative Flow read each card’s history to show how fast work moves and where it piles up. Put any of them in a Dashboard slot beside the board and the sheet, and the page stays current as the cards move.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Asana?',
        a: 'Yes. Nobody needs a seat to start: almost every feature works on the free plan, and Pro adds public roadmaps and raises a few limits.',
      },
      {
        q: 'Can I import my Asana projects?',
        a: 'Yes. Export the project from Asana as CSV and import it: it becomes a new Board tab, with its sections as columns and each task keeping its notes, assignee, start and due dates, tags and priority. It is a one-off import, not a sync.',
      },
      {
        q: 'Does liveplanner have portfolios and goals?',
        a: 'Not as Asana does. You can plan objectives with the OKRs template and see several boards’ work on one Dashboard, but there is no portfolio layer across many projects. If that is central to how you work, Asana is the better fit.',
      },
      {
        q: 'Can AI tools work with my plan?',
        a: 'Yes. An MCP server, a REST API and a command-line tool let AI agents and scripts read your boards, sheets and forms and add, edit and move cards, naming columns and fields as the board shows them.',
      },
    ],
  },
  {
    slug: 'monday',
    name: 'Monday.com',
    highlights: ['No feature gating', 'Live dashboards', 'Export anytime'],
    title: 'Monday.com alternative · liveplanner',
    description:
      'A free Monday.com alternative: boards with your own card types and fields, Sheets, Dashboards and Forms, with no seats needed.',
    h1: 'A free Monday.com alternative',
    lede: 'Monday.com is a flexible, colourful work platform with boards of items, many column types and a deep set of automations. liveplanner covers the everyday core of that, boards with fields of your own, dashboards and forms, in a free planner you can start without an account.',
    rows: [
      {
        label: 'Price',
        us: PRICE_US,
        them: 'Paid plans per seat from three seats, free for two',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a board',
      },
      {
        label: 'Custom fields',
        us: 'Card types with text, number, date, choice and linked-card fields',
        them: 'Many column types on each board',
      },
      {
        label: 'Dashboards',
        us: DASHBOARD_US,
        them: 'Dashboards of widgets across boards',
      },
      {
        label: 'Automation',
        us: 'Rules on card, form, email, time and GitHub triggers, plus an API, MCP and CLI for scripts and AI agents',
        them: 'Automation recipes and integrations, from the Standard plan',
      },
    ],
    themBest: [
      'You want automation recipes for many outside tools and a broad marketplace of integrations, set up without code.',
      'Your teams run CRM, service or development work on purpose-built products from the same vendor.',
      'You need enterprise permissions, audit and administration at scale.',
    ],
    usBest: [
      'Almost every feature on the free plan, with no seat needed to work on a shared plan.',
      'Card types with fields of your own, and one card that can sit on several boards at once.',
      'Dashboards whose slots are live: work on the board, edit the sheet, and watch the chart redraw, all on one page.',
      'Sheet tabs with over 150 functions, conditional formatting, dropdowns and charts from any cells.',
      'Forms on a public link, with sections, a closing date or a response limit, and each answer landing as a card or a row.',
      'Automations free for anyone signed in, with nothing to buy before a rule can run.',
      'No account needed to start, and share links at three levels for the people you work with.',
      CARD_LAYOUTS,
      CROSS_PLAN,
      MERGE_CARDS,
      FROM_PHOTO,
    ],
    sections: [
      {
        heading: 'Boards, fields and dashboards, without seats',
        paragraphs: [
          'Monday.com charges by seat, so adding a person to the work is a purchasing decision. In liveplanner it is a link. Almost every feature works on the free plan, and a guest can open a shared plan and work on it with you straight away.',
          'The building blocks will feel familiar: boards of cards, card types that carry the fields your team tracks, swimlanes by any field, header widgets that count what is due or stale, and Dashboard tabs that lay boards, sheets and charts out in rows of slots, each one live.',
        ],
      },
      {
        heading: 'Where Monday.com goes further',
        paragraphs: [
          'Monday.com has invested heavily in no-code automation and integrations, and in products built for particular teams. liveplanner’s Automations work inside the plan, moving, assigning, labelling and stamping dates, start from mail sent to a board, a GitHub pull request or another tool’s call, and post to Slack, Microsoft Teams, email or your own service, but there is no catalogue of recipes for outside tools. Past that, a REST API, an MCP server and a command-line tool let a script or an AI agent do the rest.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [FREE, CSV_IN],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Monday.com?',
        a: 'Yes. Almost every feature works on the free plan, with no seats needed. Pro adds public roadmaps and raises a few limits.',
      },
      {
        q: 'Can I bring my Monday.com boards across?',
        a: 'There is no direct importer. If you export a board’s items to a spreadsheet and save it as CSV, a liveplanner board imports it: each row becomes a card, in the column its Status names.',
      },
      {
        q: 'Does liveplanner have automations?',
        a: 'Yes. Rules act when a card moves, a field changes, a form response lands or a due date nears, from a ready-made template or your own, and can post to Slack, Microsoft Teams, email or your own service as signed JSON. Rules run on our servers, so writing one needs a free sign-in. A REST API, an MCP server and a command-line tool let your own scripts and AI agents change cards, sheets and forms too, with their edits shown live to everyone.',
      },
      {
        q: 'Do guests need an account?',
        a: 'No. Anyone with a share link can open the plan and, if the link allows it, work on it with you live, without signing up.',
      },
    ],
  },
  {
    slug: 'notion',
    name: 'Notion',
    highlights: ['Real spreadsheets', 'Boards with WIP limits', 'Forms to cards'],
    title: 'Notion alternative for boards and planning · liveplanner',
    description:
      'A free alternative to Notion’s boards and databases: kanban boards, Sheets with formulas, Dashboards and Forms that fill your board.',
    h1: 'A free alternative to Notion for planning',
    lede: 'Notion is a flexible workspace of pages and databases, loved for wikis, notes and docs, and its databases can be shown as boards, tables and timelines. liveplanner focuses on the planning side: boards of cards, real spreadsheets, dashboards and forms, live for everyone and free to use.',
    rows: [
      {
        label: 'Price',
        us: PRICE_US,
        them: 'Free plan, then paid plans',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create pages',
      },
      {
        label: 'Boards',
        us: 'Board tabs with WIP limits, swimlanes and header widgets',
        them: 'Board views of a database',
      },
      {
        label: 'Spreadsheets',
        us: SHEETS_US,
        them: 'Database tables with formula properties',
      },
      {
        label: 'Docs and wikis',
        us: 'Rich-text card descriptions and notes on dashboards',
        them: 'Its core strength',
      },
      { ...AUTOMATIONS_ROW, them: 'Buttons on the free plan, database automations on paid plans' },
    ],
    themBest: [
      'You want one home for docs, wikis and notes as well as plans, with databases woven through the pages.',
      'Your team writes a lot, and long-form pages matter more than boards and sheets.',
      'You rely on Notion’s templates, integrations and AI features inside the workspace.',
    ],
    usBest: [
      'Boards built for moving work: WIP limits, swimlanes, Due Soon and Stale Cards widgets, and hidden writing with a reveal for retros.',
      'A real spreadsheet on its own tab, with cell references, over 150 functions, conditional formatting and charts over the cells.',
      'Gantt and calendar charts you can drag cards across, drawn live from the cards.',
      'Forms on a public link whose answers land as cards on a board or rows in a sheet.',
      'Automations on every board, free: rules that move, assign and label cards when they change, a form answer lands or a due date nears.',
      'Plans tied to your pages: Send to Plan turns a paragraph in livedocuments or a page’s thread in liveknowledge into a card that shows its status back there, and charts in those pages follow the plan’s numbers live.',
      'Real-time editing with live cursors and each person’s selection in their colour, cell by cell in a Sheet.',
      FREE_SHORT,
      CARD_LAYOUTS,
      CROSS_PLAN,
      MERGE_CARDS,
      FROM_PHOTO,
    ],
    sections: [
      {
        heading: 'A planner rather than a workspace',
        paragraphs: [
          'Notion’s strength is breadth: pages, docs and databases in one flexible tree. liveplanner is narrower on purpose. A plan is a set of tabs for the work itself, Board, Sheet, Dashboard and Form tabs, and each one is built for its job. A board has WIP limits and swimlanes; a sheet is a real spreadsheet with A1 references and fill-down; a dashboard lays live slots out in rows; a form collects answers from anyone with the link.',
        ],
      },
      {
        heading: 'Spreadsheets that are spreadsheets',
        paragraphs: [
          'A Notion database table gives each row properties and lets a formula work within a row. A liveplanner Sheet is a grid of cells: write =SUM(B2:D2), fill it down, name a cell TaxRate and use it anywhere, and chart a range as bars, lines or a pie. Copy and paste works with Google Sheets and Excel, and CSV files come in and go out. A sheet can also list the board’s cards as rows that stay linked both ways.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Can liveplanner replace Notion?',
        a: 'For planning, often yes: boards, sheets, dashboards and forms are what liveplanner is built for. For docs, wikis and notes, no: Notion is the better tool there, and many teams will use both.',
      },
      {
        q: 'Can I import a Notion database?',
        a: 'There is no direct importer, but Notion can export a database as CSV. A liveplanner board imports CSV, each row becoming a card, and a Sheet takes CSV too.',
      },
      {
        q: 'Can I embed a liveplanner board in Notion?',
        a: 'Yes. The Share dialog gives you an iframe to embed the plan in Notion, a wiki or any page that allows iframes, live as people edit it.',
      },
      {
        q: 'Is it free?',
        a: FREE_FAQ_TRIAL,
      },
    ],
  },
  ...PLATFORM_ALTERNATIVES,
];

export const COMPARISONS: Comparisons = {
  app: 'liveplanner',
  siteUrl: SITE_URL,
  updated: UPDATED,
  hub: {
    title: 'How liveplanner compares · alternatives',
    description:
      'Honest, side-by-side comparisons of liveplanner with Trello, Asana, Notion, Jira, Airtable and more, including where each is the better pick.',
    heading: 'How liveplanner compares',
    lede: 'Thinking about another tool? Here is an honest, side-by-side look at how liveplanner compares, including where each one is the better pick.',
  },
  alternatives: LIST,
};
