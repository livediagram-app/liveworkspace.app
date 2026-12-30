import type { BlogArticle } from '../types';

// Checked against main: the Jira CSV import, run in the app with a made-up export (its field rows, the Jira Issue type,
// Issue Key, Issue Type, Reporter and Sprint as new fields), Connect GitHub, Automations and the `sprint-board`
// template. Workflows, permissions and issue links are not in the CSV's mapping, so they are said to stay behind.

const IMPORT = '/help/tabs/import-tabs/';
const GITHUB = 'https://www.liveplanner.app/help/plan/connect-github/';
const AUTOMATIONS = 'https://www.liveplanner.app/help/plan/automations/';
const CARD_TYPES = 'https://www.liveplanner.app/help/plan/card-types/';
const VISUALISATIONS = 'https://www.liveplanner.app/help/plan/visualisations/';
const SPRINT = 'https://www.liveplanner.app/new?template=sprint-board';
const END_OF_LIFE = 'https://www.atlassian.com/licensing/data-center-end-of-life';

export const leaveJira: BlogArticle = {
  slug: 'leave-jira',
  title: 'Moving a Small Team Off Jira',
  searchTerm: 'export jira issues',
  description:
    'Export your Jira issues to CSV and import them as a board with statuses, estimates, priorities and issue keys. What to keep, what to drop, when to stay.',
  lede: 'Take the open issues, keep their keys, and leave the workflow diagram behind.',
  summary: 'Export the open issues, keep their keys, and set up only what your team really uses.',
  apps: ['liveplanner'],
  topic: 'planning',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'liveplanner',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'jira-import.webp',
    alt: 'liveplanner’s preview of a Jira export: four columns, and a table showing what each Jira field becomes, such as Story Points becoming Estimate.',
    tint: 'liveplanner',
  },
  answer: `In Jira, search for the issues you want, then choose Export and Export CSV (all fields). In liveplanner, open Import, choose Jira and pick the file. Statuses become columns, and each issue becomes a card with its description, assignee, priority, labels, due date, story points and issue key ([Import](${IMPORT})). Workflows and permissions don’t come across.`,
  sections: [
    {
      id: 'should-you',
      title: 'First, Should You?',
      blocks: [
        {
          kind: 'p',
          text: 'Jira is very good at what it is for: many teams, strict workflows, and an audit trail across all of it. If that is you, stay. Moving a tool that fits is a lot of work to stand still.',
        },
        {
          kind: 'p',
          text: 'It is worth moving when you are paying for that power and not using it. Some signs:',
        },
        {
          kind: 'list',
          items: [
            'One person knows how it is set up, and everyone else is afraid to touch it.',
            'People fill in fields because the form insists, not because anybody reads them.',
            'The real plan lives in a chat thread or a spreadsheet, and Jira is updated afterwards.',
            'Fewer than about twenty people use it, and they could all fit in one meeting.',
          ],
        },
        {
          kind: 'p',
          text: `There may be a date as well. If you run Jira on your own servers, Atlassian says its Data Center products reach end of life on 28 March 2029 ([Atlassian](${END_OF_LIFE})). You will be moving somewhere, so it is worth choosing where.`,
        },
      ],
    },
    {
      id: 'take-less',
      title: 'Take Less Than You Think',
      blocks: [
        {
          kind: 'p',
          text: 'The instinct is to bring all 4,000 issues in case somebody needs one. Nobody will. Bring what is open and what you closed recently, so the new board is about now. A Jira search such as this does it:',
        },
        {
          kind: 'list',
          items: [
            'project = SHOP AND (statusCategory != Done OR resolved >= -30d) ORDER BY priority',
          ],
        },
        {
          kind: 'p',
          text: 'Then be brave with the backlog. Anything untouched for a year is not a plan. Close it in Jira before you export, and if it matters somebody will raise it again. Keep one full export of everything in your file storage as the record.',
        },
      ],
    },
    {
      id: 'move-the-issues',
      title: 'Move the Issues in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Export the search',
              body: 'Run your search in Jira, press Export and choose Export CSV (all fields). The “all fields” one matters, because story points and comments are missing from the shorter version.',
            },
            {
              title: 'Open it in liveplanner',
              body: `Start a plan, press Import and choose Jira. Pick the CSV and wait for the preview ([Import](${IMPORT})).`,
            },
            {
              title: 'Check the columns and fields',
              body: 'Every status in the export becomes a column. If you see eleven, merge some in Jira first: To Do, In Progress, In Review and Done is enough for most teams. The table shows what each field becomes, and marks the new ones.',
            },
            {
              title: 'Import, then ask one person to break it',
              body: 'Have somebody who knows the work open ten cards at random and compare them with Jira. Ten minutes here saves a week of “is this right?”.',
            },
          ],
        },
        {
          kind: 'table',
          head: ['In Jira', 'Becomes'],
          rows: [
            ['Status', 'The card’s column'],
            ['Summary and Description', 'Title and description'],
            ['Assignee, Priority, Labels, Due date', 'The same fields on the card'],
            ['Story Points', 'Estimate'],
            [
              'Issue Key, Type, Reporter and Sprint',
              'Fields of their own, so SHOP-101 can still be found',
            ],
            ['Comments', 'One Imported Comments thread on the card. Nobody is emailed'],
            ['Attachments', 'Links at the end of the description, not copies'],
            ['Workflows, permissions and automations', 'Not in the export, so they stay behind'],
          ],
        },
      ],
    },
    { id: 'try-a-sprint-board', title: 'See a Sprint Board First', blocks: [{ kind: 'try' }] },
    {
      id: 'rebuild-the-useful-bits',
      title: 'Rebuild Only What You Miss',
      blocks: [
        {
          kind: 'p',
          text: 'Run the new board bare for a week, and write down each time somebody says “Jira used to…”. The list will be shorter than you expect, and it usually holds these three.',
        },
        {
          kind: 'list',
          items: [
            `Pull requests on cards. Connect the plan to GitHub and a linked card shows where its pull request stands. A rule can then move it to In Review when one opens, and to Done when it merges ([Connect GitHub](${GITHUB})).`,
            `Hand-offs. “When a card is blocked, flag it” is one rule in Automations, and there are templates to start from ([Automations](${AUTOMATIONS})).`,
            `Reports. Cycle Time, Throughput and Cumulative Flow are charts you add on a tab, drawn from the plan’s own history, so give them a few weeks to fill ([Charts of Your Cards](${VISUALISATIONS})).`,
          ],
        },
        {
          kind: 'p',
          text: `Everything imported is one card type, Jira Issue. When you’re ready, make types for the work you really do, such as Story and Bug, each with only the fields somebody reads ([Card Types](${CARD_TYPES})).`,
        },
      ],
    },
    {
      id: 'the-cutover',
      title: 'Make the Switch at a Sprint Boundary',
      blocks: [
        {
          kind: 'p',
          text: 'Finish the sprint in Jira. Export that afternoon, import, and plan the next sprint on the new board. Nobody has work in two places, and the first planning meeting doubles as the training. Leave Jira readable for a month or two, then cancel it. Put the date in the calendar now, or you’ll be paying for both this time next year.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Will old links to Jira issues still work?',
      answer:
        'Only while your Jira site exists. Each card keeps its issue key in a field, so somebody with “SHOP-101” in an old message can search for it.',
    },
    {
      question: 'How many issues can I import?',
      answer: `Up to 5,000 cards or 20 MB in one file. A bigger file is refused rather than cut short, so narrow your search and import again ([Import](${IMPORT})).`,
    },
    {
      question: 'Do subtasks keep their parents?',
      answer:
        'No. Subtasks come across as cards of their own, without the link to their parent. For the handful of big items in flight, set the parent on each card after the import.',
    },
    {
      question: 'Is liveplanner free for a small team?',
      answer:
        'You can plan together on a free account. Some extras, such as public roadmaps, come with Pro.',
    },
  ],
  try: {
    title: 'Open the Sprint Board Template',
    body: 'A sprint, a backlog and a flow dashboard with example cards. No sign-up needed to start.',
    action: 'Use This Template',
    href: SPRINT,
    app: 'liveplanner',
    name: 'Sprint Board',
    hint: 'A row per person, work limits and a backlog, with examples to clear.',
  },
  related: ['import-trello-board', 'planning-poker', 'move-from-confluence'],
};
