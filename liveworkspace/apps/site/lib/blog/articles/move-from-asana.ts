import type { BlogArticle } from '../types';

// Checked against main: the Asana import (packages/items' asana reader and docs in tabs/import-tabs, "A Board from
// Another Tool"). An Asana CSV holds no comments or attachments (Asana's own forum), subtasks come in as cards of
// their own and custom fields other than Priority are left behind, so the guide says all of that before the export.

const IMPORT = '/help/tabs/import-tabs/';
const VISUALISATIONS = 'https://www.liveplanner.app/help/plan/visualisations/';
const CARDS = 'https://www.liveplanner.app/help/plan/cards/';
const TYPES = 'https://www.liveplanner.app/help/plan/card-types/';
const AUTOMATIONS = 'https://www.liveplanner.app/help/plan/automations/';
const FORMS = 'https://www.liveplanner.app/help/plan/forms/';
const TEAMS = '/help/collaboration/teams/';
const ASANA_COMMENTS = 'https://forum.asana.com/t/include-comments-in-export/1641';
const NEW_PLAN = 'https://www.liveplanner.app/new';

export const moveFromAsana: BlogArticle = {
  slug: 'move-from-asana',
  title: 'Moving From Asana: What Comes Across',
  searchTerm: 'export asana project',
  description:
    'Export an Asana project as CSV and import its sections, tasks, dates and tags into a free plan. What the file leaves out, and how to save it first.',
  lede: 'The export takes a minute. Knowing what isn’t in it saves you a bad Monday.',
  summary: 'Export one CSV, keep your tasks and dates, and save what the file leaves out.',
  apps: ['liveplanner'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'liveplanner',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'asana-import.webp',
    alt: 'An Asana project imported into liveplanner as a board, its sections now columns and its tasks cards with people, dates and labels.',
    tint: 'liveplanner',
  },
  answer: `In Asana, open the project’s name menu, choose Export/Print, then CSV. In liveplanner, open Import, choose Asana and pick the file. Sections become columns, and tasks become cards with their notes, assignee, start and due dates, tags and priority ([Import](${IMPORT})). Comments and attachments are not in Asana’s CSV, so save the ones you need before you go.`,
  sections: [
    {
      id: 'not-in-the-file',
      title: 'Start With What Isn’t in the File',
      blocks: [
        {
          kind: 'p',
          text: `Most guides leave this to the end. It belongs at the start, because it is the only part you can’t fix afterwards. Asana’s CSV holds a row for each task. It has no [comments](${ASANA_COMMENTS}) and no attachments, whichever tool you import it into.`,
        },
        {
          kind: 'p',
          text: 'So before you export, go through the tasks still open and do three things:',
        },
        {
          kind: 'list',
          items: [
            'Move decisions out of comments and into the description. One line is enough: “Agreed with Sam: launch without gift cards.”',
            'Paste links to important files into the description. If the file only exists in Asana, download it.',
            'Close anything that is finished, and delete anything that was never going to happen.',
          ],
        },
        {
          kind: 'p',
          text: 'Only bother with open tasks. For finished work, keep the CSV somewhere safe and move on. Nobody has ever regretted not moving 900 completed tasks.',
        },
      ],
    },
    {
      id: 'move-a-project',
      title: 'Move a Project in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Export the CSV',
              body: 'Open the project, press the arrow beside its name, then Export/Print, then CSV. If the menu isn’t there, ask whoever runs your Asana: your account may not be allowed to export.',
            },
            {
              title: 'Open Import in liveplanner',
              body: `Start a new plan and press Import at the foot of Start Planning. Under A Board from Another Tool, choose Asana and pick the file ([Import](${IMPORT})).`,
            },
            {
              title: 'Read the preview',
              body: 'It shows the columns you will get, how many cards are in each and who it recognised. Nothing has been written yet, so you can go back and tidy the project if a section looks wrong.',
            },
            {
              title: 'Choose a home for it',
              body: 'Put it in the plan you are in as a new board tab, or give it a new plan of its own. Then press Import.',
            },
          ],
        },
        {
          kind: 'p',
          text: 'Try your smallest live project first. A board of twenty tasks that people use tomorrow teaches you more than a perfect plan to move all fifteen.',
        },
      ],
    },
    { id: 'start-a-plan', title: 'Start With an Empty Plan', blocks: [{ kind: 'try' }] },
    {
      id: 'what-comes-across',
      title: 'What Each Thing Becomes',
      blocks: [
        {
          kind: 'table',
          head: ['In Asana', 'In liveplanner'],
          rows: [
            ['Sections', 'Columns. A board takes up to 12'],
            ['Tasks', 'Cards of a new type, Asana Task, with their name and notes'],
            ['Completed tasks', 'Cards in a Completed column'],
            ['Assignee', 'The same person, matched by email or name, or added by name'],
            ['Start and due dates', 'Start and due dates'],
            ['Tags', 'Labels'],
            ['Priority', 'Priority'],
            ['Subtasks', 'Cards of their own, not tied to the parent task'],
            ['Other custom fields', 'Not brought across'],
            ['Comments and attachments', 'Not in Asana’s file'],
          ],
        },
        {
          kind: 'p',
          text: `Subtasks are the row most likely to surprise you. If a task has five small ones, you get six cards. For tiny steps, retype them as a checklist on the parent and delete the extras. For real pieces of work, set the parent on each card ([Cards](${CARDS})).`,
        },
        {
          kind: 'p',
          text: `If you leaned on a custom field, such as Budget, add it to the Asana Task card type first and fill it in on the cards that need it ([Card types](${TYPES})). It is a good moment to ask how many of your fields anyone read.`,
        },
      ],
    },
    {
      id: 'rebuild',
      title: 'Rebuild the Three Things You Used Most',
      blocks: [
        {
          kind: 'p',
          text: 'A moved project should feel familiar by Friday. These cover most of what people miss:',
        },
        {
          kind: 'list',
          items: [
            `Timeline: your start and due dates came with you, so open a Gantt chart of the same cards on a new tab ([Charts of your cards](${VISUALISATIONS})).`,
            `Rules: add the one or two you relied on from the ready-made list, such as closing a parent once its cards are done ([Automations](${AUTOMATIONS})).`,
            `Forms: rebuild a request form in a few minutes, and each answer lands as a card on your board ([Forms](${FORMS})).`,
          ],
        },
        {
          kind: 'p',
          text: `Then make the switch a clean one. Put the plan in your team’s shared library ([Teams](${TEAMS})), say in writing that it is the real one from Monday, and rename the Asana project “Moved”. Two live copies of one project is worse than either tool.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Does importing change anything in Asana?',
      answer:
        'No. You are working from a file you downloaded, so your Asana project stays exactly as it was. There is no sync either: a task changed in Asana later won’t change in your plan.',
    },
    {
      question: 'How big a project can I bring?',
      answer: `Up to 5,000 cards or 20 MB in one file ([Import](${IMPORT})). If a project is bigger than that, it is probably several projects.`,
    },
    {
      question: 'Do my colleagues need accounts first?',
      answer:
        'It helps. People are matched to your team by email, so if everyone is set up before you import, their cards are theirs from the start. Anyone who can’t be matched is added by name.',
    },
    {
      question: 'Can I move several projects into one plan?',
      answer:
        'Yes. Import each one as a new board tab in the same plan. They share the Asana Task card type, so a change to it reaches them all.',
    },
  ],
  try: {
    title: 'Open a New Plan',
    body: 'Press Import, choose Asana and pick your CSV. No sign-up needed to start.',
    action: 'Start a Plan',
    href: NEW_PLAN,
    app: 'liveplanner',
    name: 'New plan',
    hint: 'Import is at the foot of the list on the left.',
  },
  related: ['import-trello-board', 'leave-jira', 'gantt-chart'],
};
