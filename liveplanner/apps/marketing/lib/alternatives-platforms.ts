import type { Alternative } from '@liveworkspace/comparisons';

import {
  GUEST_START,
  SHARE_LINKS,
  AGENTS,
  FREE,
  SESSIONS,
  CARD_LAYOUTS,
  CROSS_PLAN,
  MERGE_CARDS,
  FROM_PHOTO,
  AUTOMATIONS_ROW,
  GANTT_CLASHES,
  FLOW_CHARTS,
} from './alternatives-facts';
import {
  DASHBOARD_US,
  FORMS_US,
  FREE_FAQ_NO_SEATS,
  FREE_FAQ_TRIAL,
  FREE_SHORT,
  PRICE_US,
  SHEETS_US,
} from './alternatives-facts';

// liveplanner's comparisons with Jira, ClickUp, Airtable and Smartsheet, the end of ./alternatives' list,
// kept apart so neither file grows past the repo's size cap.
export const PLATFORM_ALTERNATIVES: Alternative[] = [
  {
    slug: 'jira',
    name: 'Jira',
    highlights: ['Nothing to configure', 'Bug reports to cards', 'API, MCP and CLI'],
    title: 'Jira alternative for lighter planning · liveplanner',
    description:
      'A free alternative to Jira for lighter planning: kanban boards, bug triage and your own card types, ready without an account.',
    h1: 'A lighter, free alternative to Jira',
    lede: 'Jira is the established issue tracker for software teams, with sprints, backlogs, workflows and deep links into development tools. liveplanner is a lighter place to plan: kanban boards with WIP limits, a bug triage template and your own card types, alongside sheets, dashboards and forms, free and ready without an account.',
    rows: [
      {
        label: 'Price',
        us: PRICE_US,
        them: 'Free for small teams, then paid plans',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An Atlassian account and a site',
      },
      {
        label: 'Boards',
        us: 'Kanban boards with WIP limits and swimlanes',
        them: 'Scrum and kanban boards with sprints and backlogs',
      },
      {
        label: 'Workflows',
        us: 'Columns you name, and card types with your own fields',
        them: 'Configurable workflows, issue types and permissions',
      },
      { ...AUTOMATIONS_ROW, them: 'Automation rules, with a monthly step allowance by plan' },
      {
        label: 'Developer integrations',
        us: 'GitHub pull requests on cards and in rules, plus a REST API, MCP server and CLI',
        them: 'Deep links to code, builds and deployments',
      },
    ],
    themBest: [
      'You run scrum with sprints, backlogs, story points and velocity reporting.',
      'You need configurable workflows with transitions, permissions and audit across many projects.',
      'You want issues linked to branches, builds and deployments across many development tools.',
    ],
    usBest: [
      'Open a board in a click, with nothing to configure and no account needed.',
      SESSIONS,
      'A Bug Triage template and a Bug Report form: reports from anyone with the link arrive as cards, ready to triage.',
      'Card types such as Bug or Task with the fields your team tracks, and an All Cards board that filters by any of them.',
      FLOW_CHARTS,
      'Publish a board as a public roadmap: customers upvote what they want and suggest ideas through a form, with no account.',
      'Boards, sheets, dashboards and forms in one plan, so the plan, the numbers and the intake sit together.',
      AGENTS,
      'Free, with no seats needed, no ads and no trackers.',
      CARD_LAYOUTS,
      CROSS_PLAN,
      MERGE_CARDS,
      FROM_PHOTO,
    ],
    sections: [
      {
        heading: 'When Jira is more than you need',
        paragraphs: [
          'Jira is built to model how a software organisation works, and that power comes with set-up: projects, schemes, workflows and permissions. A small team, a side project or a non-software team often wants a board it can start using today. liveplanner opens a plan in a click, and a Bug Triage, Kanban or Task Tracker template sets the board up with columns and card types ready to fill.',
        ],
      },
      {
        heading: 'Intake that lands on the board',
        paragraphs: [
          'Share a Bug Report or Feature Request form on a public link, and each answer becomes a card on the board with its answers in the card’s fields. Nobody needs an account to answer, the form shows them nothing else of yours, and you can close it, set a closing date or cap the number of responses. New answers show on the form, in your Inbox and, at most every 15 minutes, by email.',
        ],
      },
      {
        heading: 'Free, private, and scriptable',
        paragraphs: [FREE, AGENTS],
      },
    ],
    faqs: [
      {
        q: 'Does liveplanner support sprints?',
        a: 'You can run the meetings: a Sprint Planning session commits the top of the backlog card by card, estimating as you go, against a capacity you set, and a Sprint Review walks what got done with the room’s feedback kept on each card. There are no sprint objects or velocity reports, though: the sprint itself is a board, as the Project Planner template has it, so if scrum reporting matters to you, Jira is the better fit.',
      },
      {
        q: 'Can I import my Jira issues?',
        a: 'Yes. Export your issues from Jira as CSV and import them: they become a new Board tab, with Jira’s statuses as columns and each issue keeping its key, type, description, assignee, reporter, priority, story points, sprint, dates, labels and comments. It is a one-off import, not a sync.',
      },
      {
        q: 'Does liveplanner link to GitHub or my CI?',
        a: 'GitHub, yes: connect a plan and each card shows its pull requests’ state (draft, open, checks passing or failing, merged or closed), and Automations can move, assign or comment on a card when a pull request opens, merges or its checks finish. Other CI and development tools have no built-in link, but a rule can be started from any tool by its own address, and the REST API, MCP server and command-line tool let your own scripts and AI agents create and move cards.',
      },
      {
        q: 'Is it free?',
        a: FREE_FAQ_NO_SEATS,
      },
    ],
  },
  {
    slug: 'clickup',
    name: 'ClickUp',
    highlights: ['Less to learn', 'Live for everyone', 'No sign-up'],
    title: 'ClickUp alternative · liveplanner',
    description:
      'A free ClickUp alternative: a simpler planner of boards, Sheets, Dashboards and Forms, with no seats needed and no sign-up to start.',
    h1: 'A simpler, free ClickUp alternative',
    lede: 'ClickUp aims to be an everything app for work, with tasks, docs, goals, chat and a long list of views and settings. liveplanner is deliberately smaller: boards of cards, sheets, dashboards and forms in one plan, each built well for its job, free for everyone and ready without an account.',
    rows: [
      {
        label: 'Price',
        us: PRICE_US,
        them: 'Free plan, then paid plans',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account and a workspace',
      },
      {
        label: 'Scope',
        us: 'Boards, Sheets, Dashboards and Forms',
        them: 'Tasks, docs, goals, chat and many views',
      },
      {
        label: 'Custom fields',
        us: 'Card types with fields of your own',
        them: 'Custom fields and task types',
      },
      { label: 'Real-time multiplayer', us: 'Yes, live cursors on every tab', them: 'Yes' },
      {
        label: 'Timelines, dashboards and time tracking',
        us: 'Gantt chart, Dashboard tabs and Time Tracking fields, free for everyone',
        them: 'Trials on the free plan; Gantt and time tracking from Core, dashboards from Business',
      },
    ],
    themBest: [
      'You want tasks, docs, goals, time tracking and chat in one product, and are happy to configure it.',
      'You need a very wide choice of views and settings for every team’s way of working.',
      'You rely on built-in automations and integrations.',
    ],
    usBest: [
      'Fewer things, each done carefully: a board, a sheet, a dashboard and a form, with little to set up.',
      'Edits land live for everyone, with live cursors on boards and each person’s selection outlined in a Sheet.',
      SESSIONS,
      'Card types with fields of your own, and one card on as many boards as need it.',
      'A Gantt chart and due and start calendars you can drag cards across.',
      'Time Tracking fields with timers anyone can start, adding up on the card and in the board’s Time widget.',
      'Forms whose answers arrive as cards or rows, with no account needed to answer.',
      FREE_SHORT,
      CARD_LAYOUTS,
      CROSS_PLAN,
      MERGE_CARDS,
      FROM_PHOTO,
    ],
    sections: [
      {
        heading: 'Less to learn',
        paragraphs: [
          'ClickUp’s range is its appeal: whatever a team does, there is probably a view or a setting for it. The cost is set-up and a lot to learn. liveplanner starts from a template or a blank tab, and each tab does one job: a Board tab for the work, a Sheet tab for the numbers, a Dashboard tab to see it all, and a Form tab to collect what comes in.',
        ],
      },
      {
        heading: 'Live for everyone',
        paragraphs: [
          'Everything in a plan is shared in real time. Teammates’ cursors move across the board, a card moved by one person moves for everyone, and two people typing in different cells of a Sheet never overwrite each other. Comments live on cards and on single cells, @mentions send an email that opens the right place, and the Inbox gathers what is still waiting on you.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to ClickUp?',
        a: FREE_FAQ_TRIAL,
      },
      {
        q: 'Does liveplanner have docs, goals and time tracking?',
        a: 'Time tracking, yes: give a card type a Time Tracking field and each card gets a timer anyone can start, its entries adding up on the card and in the board’s Time widget. Docs and goals are not separate features: cards hold rich-text descriptions and checklists, and the OKRs template plans objectives on a board. If you need those as full products, ClickUp covers more.',
      },
      {
        q: 'Can I import from ClickUp?',
        a: 'There is no direct importer. A CSV export of your tasks imports onto a liveplanner board, each row becoming a card in the column its Status names.',
      },
      {
        q: 'Do my collaborators need accounts?',
        a: 'No. Share an Editor, Participant or view-only link and anyone who opens it joins you live, without signing up.',
      },
    ],
  },
  {
    slug: 'airtable',
    name: 'Airtable',
    highlights: ['Cards as rows', '150+ functions', 'No seats needed'],
    title: 'Airtable alternative · liveplanner',
    description:
      'A free Airtable alternative: Sheets with real formulas, boards of cards linked to rows, Dashboards and Forms, no sign-up to start.',
    h1: 'A free Airtable alternative',
    lede: 'Airtable blends a spreadsheet with a database: typed fields, linked records and many views of the same base. liveplanner comes at the same work from a planner’s side, with boards of cards, real spreadsheets that can list those cards as rows, dashboards and forms, free to use.',
    rows: [
      {
        label: 'Price',
        us: PRICE_US,
        them: 'Free for up to 5 editors, then paid plans per seat',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a base',
      },
      {
        label: 'Data model',
        us: 'Cards with typed fields, and spreadsheet cells',
        them: 'A relational database of tables and linked records',
      },
      {
        label: 'Formulas',
        us: 'Over 150 spreadsheet functions, and formula, rollup and lookup fields on cards',
        them: 'Formula fields computed per record',
      },
      {
        label: 'Forms',
        us: FORMS_US,
        them: 'Form views that add records',
      },
    ],
    themBest: [
      'Your work is a true relational database, with many linked tables and lookups between them.',
      'You build apps and interfaces on top of your data for other teams to use.',
      'You rely on built-in automations, scripting and a broad set of integrations.',
    ],
    usBest: [
      'A real spreadsheet: cells, ranges, fill-down, named ranges and over 150 functions, with paste from Excel and Google Sheets.',
      'Cards as rows, linked both ways: change a cell and the card changes, move the card and its row follows.',
      'Boards with WIP limits and swimlanes, and Gantt and calendar charts drawn from the same cards.',
      'Dashboards of live slots, with a board, a sheet, a chart and a figure like a column total side by side.',
      'Forms on a public link, with sections, a cover and your tab’s look.',
      'Free for everyone, with no trackers, and ready without an account.',
      CARD_LAYOUTS,
      CROSS_PLAN,
      MERGE_CARDS,
      FROM_PHOTO,
    ],
    sections: [
      {
        heading: 'Spreadsheet and board, one set of work',
        paragraphs: [
          'In liveplanner a card is one item wherever it shows. A board shows cards in columns; a Sheet can list the same cards as rows, a column per field, and the two stay linked both ways. Formulas can also read the cards directly, so a budget sheet can total the estimates on the board without anyone copying numbers across.',
          'Sheets have the tools you would expect from a spreadsheet: number formats, sort, filter and freeze, dropdowns and checkboxes, rules that refuse a value that does not fit, conditional formatting and charts over the cells.',
        ],
      },
      {
        heading: 'Where Airtable goes further',
        paragraphs: [
          'Airtable is a database first. A base of many related tables, and interfaces and apps built on top of it for other teams, are things liveplanner does not try to match. Cards do link to cards, and Rollup and Lookup fields total or show the fields of the cards they link to, but if your work is shaped like a database of related tables, Airtable is the better tool; if it is shaped like a plan with numbers beside it, liveplanner may be the simpler one.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Airtable?',
        a: FREE_FAQ_NO_SEATS,
      },
      {
        q: 'Can I bring my Airtable data across?',
        a: 'Yes, through CSV. Airtable can download a view as CSV; a liveplanner Sheet takes CSV files, and a board imports CSV with each row becoming a card.',
      },
      {
        q: 'Does liveplanner have linked records between tables?',
        a: 'Partly. A card can have a field that links to other cards, a Project card and its tasks link to each other, and Rollup and Lookup fields total a card’s linked cards or show one of their fields. There are no separate tables of records, though: every card lives in the plan, and a base of many related tables remains Airtable’s strength.',
      },
      {
        q: 'Do people need an account to fill in a form?',
        a: 'No. A published form has a link anyone can fill in without signing in, and they see the form and nothing else of yours.',
      },
    ],
  },
  {
    slug: 'smartsheet',
    name: 'Smartsheet',
    highlights: ['Gantt from your cards', 'Live dashboards', 'No seats needed'],
    title: 'Smartsheet alternative · liveplanner',
    description:
      'A free Smartsheet alternative: Sheets with real formulas, Gantt charts of your cards, live Dashboards and Forms, with no seats needed.',
    h1: 'A free Smartsheet alternative',
    lede: 'Smartsheet brings spreadsheet-style work management to large organisations, with grid, Gantt, card and calendar views, reports and dashboards. liveplanner offers the everyday parts of that, sheets, boards, a Gantt chart of the cards, live dashboards and forms, in a free planner you can start without an account.',
    rows: [
      {
        label: 'Price',
        us: PRICE_US,
        them: 'Paid plans per member, after a free trial',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a sheet',
      },
      {
        label: 'Views of the work',
        us: 'Boards, Gantt chart, calendars, charts by field',
        them: 'Grid, Gantt, board, calendar and timeline views',
      },
      {
        label: 'Spreadsheets',
        us: SHEETS_US,
        them: 'Sheets with formulas at the core',
      },
      {
        label: 'Dashboards',
        us: DASHBOARD_US,
        them: 'Dashboards and cross-sheet reports',
      },
    ],
    themBest: [
      'You manage large programmes with cross-sheet reports, resource management and portfolio views.',
      'You need enterprise governance, approvals and administration across many teams.',
      'Your organisation already standardises on Smartsheet and its integrations.',
    ],
    usBest: [
      'No seats needed: almost every feature works on the free plan.',
      'A Gantt chart drawn from the cards, with bars you drag to change dates, swimlanes by any field and a line for today.',
      GANTT_CLASHES,
      'Sheet tabs beside the board, reading its cards or listing them as rows linked both ways.',
      'Dashboards whose slots stay live: work on the board, edit the sheet and watch the chart redraw.',
      'Forms on a public link whose answers land as cards or rows the moment they are sent.',
      'Real-time editing for everyone with the link, no account needed.',
      CARD_LAYOUTS,
      CROSS_PLAN,
      MERGE_CARDS,
      FROM_PHOTO,
    ],
    sections: [
      {
        heading: 'The plan, the numbers and the timeline together',
        paragraphs: [
          'A liveplanner plan keeps everything in one place. The Project Planner template sets up a board of projects and their tasks; a Gantt chart draws every card with a start and a due date, filled to the share of its child cards that are done; a Sheet holds the budget; and a Dashboard puts all of it on one page. Because every view reads the same cards, changing a date on the Gantt moves the card on the board too.',
        ],
      },
      {
        heading: 'Where Smartsheet goes further',
        paragraphs: [
          'Smartsheet is built for programmes that span many sheets and teams: reports that roll up across sheets, resource and portfolio management, and the administration a large organisation expects. liveplanner has none of that layer, and is the simpler choice for a team or a project rather than a whole portfolio.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Smartsheet?',
        a: FREE_FAQ_TRIAL,
      },
      {
        q: 'Can I bring my Smartsheet sheets across?',
        a: 'Through a spreadsheet file, yes. Export a sheet, save it as CSV, and open it in a liveplanner Sheet, or import it onto a board where each row becomes a card. Formulas come across as their values, so you may want to rewrite the key ones.',
      },
      {
        q: 'Does liveplanner have a Gantt chart?',
        a: 'Yes. A Gantt chart can fill a tab of its own or sit in a Dashboard slot. It draws each card with a start and a due date as a bar, shows swimlanes by any field, and lets you drag a bar to change its dates. Blocked By links draw as arrows, turning amber when two cards’ dates clash, and one press moves the clashing cards that follow.',
      },
      {
        q: 'Can I work with people outside my organisation?',
        a: 'Yes. Share an Editor, Participant or view-only link, with an optional password or expiry date, and they join you without signing up.',
      },
    ],
  },
];
