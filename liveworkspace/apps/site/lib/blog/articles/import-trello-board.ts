import type { BlogArticle } from '../types';

// Checked against main: the import of a Trello board's JSON (docs in tabs/import-tabs, "A Board from Another Tool"),
// run in the app with a made-up board: the preview's rows, the Trello Card type, archived cards left out, the choice
// of a new tab or a new plan. Attachments are links, never copied, and there is no sync back to Trello, so both are
// said plainly. No claim is made about Trello's plans or prices.

const IMPORT = '/help/tabs/import-tabs/';
const BOARDS = 'https://www.liveplanner.app/help/plan/boards/';
const CONFIGURE = 'https://www.liveplanner.app/help/plan/configure-board/';
const AUTOMATIONS = 'https://www.liveplanner.app/help/plan/automations/';
const VISUALISATIONS = 'https://www.liveplanner.app/help/plan/visualisations/';
const TEAMS = '/help/collaboration/teams/';
const NEW_PLAN = 'https://www.liveplanner.app/new';

export const importTrelloBoard: BlogArticle = {
  slug: 'import-trello-board',
  title: 'How to Move Your Trello Boards Without Starting Again',
  searchTerm: 'import trello board',
  description:
    'Export a Trello board as JSON, check what will come across, and import its lists, cards, labels, checklists and comments into a free plan in minutes.',
  lede: 'Export the board, check the preview, and carry on with the same lists, cards and conversations.',
  summary:
    'Export one file, check the preview, and keep your lists, cards, checklists and comments.',
  apps: ['liveplanner'],
  topic: 'planning',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'liveplanner',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'trello-import.webp',
    alt: 'A Website Relaunch board imported from Trello into liveplanner, with its five lists as columns and its cards keeping their labels, due dates and people.',
    tint: 'liveplanner',
  },
  answer: `In Trello, open the board’s menu and export it as JSON. In liveplanner, open Import, choose Trello and pick that file. You see what it will make before anything is written, then its lists become columns and its cards keep their descriptions, labels, dates, checklists and comments ([Import](${IMPORT})). Attachments are not copied: their links are kept instead.`,
  sections: [
    {
      id: 'tidy-first',
      title: 'Spend Ten Minutes Tidying First',
      blocks: [
        {
          kind: 'p',
          text: 'Moving house is the best time to throw things out, and the same goes for a board. Everything you tidy in Trello is something you don’t have to tidy twice.',
        },
        {
          kind: 'list',
          items: [
            'Archive the cards nobody will ever do. Archived cards are left out of the import, so this is the whole job of clearing them.',
            'Merge lists that mean the same thing. “Doing”, “In progress” and “Ben is on it” are one column.',
            'Name your labels. A label that is only a colour made sense to whoever picked it, and to nobody since.',
            'Check who is on each card. A card with five people on it usually belongs to none of them.',
          ],
        },
        {
          kind: 'p',
          text: 'If a board has not moved in three months, don’t bring it. Keep its export somewhere safe and leave it at that.',
        },
      ],
    },
    {
      id: 'move-it',
      title: 'Move a Board in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Export the board from Trello',
              body: 'Open the board’s menu, then Print, export and share, then Export as JSON. Choose the JSON rather than a CSV: it holds the lists, checklists and comments as well as the cards.',
            },
            {
              title: 'Open Import in liveplanner',
              body: `Start a new plan and press Import at the foot of Start Planning. In a plan you already have, Import… is in the tab’s menu. Under A Board from Another Tool, choose Trello and pick the file ([Import](${IMPORT})).`,
            },
            {
              title: 'Read the preview',
              body: 'It lists the columns with how many cards each one gets, what every Trello field becomes, the people it found, and what will be left out. Nothing has been written yet, so this is the moment to notice a list you meant to merge.',
            },
            {
              title: 'Choose where it goes',
              body: 'Pick New Board Tab in This Plan to put it beside your other work, or New Plan to give it a home of its own. Press Import and the board opens.',
            },
          ],
        },
        {
          kind: 'p',
          text: 'Do one board first, ideally a small one that people use every day. You will learn more from living in it for a week than from moving all twelve on a Friday afternoon.',
        },
      ],
    },
    { id: 'start-a-plan', title: 'Start With an Empty Plan', blocks: [{ kind: 'try' }] },
    {
      id: 'what-comes-across',
      title: 'What Comes Across, and What Doesn’t',
      blocks: [
        {
          kind: 'table',
          head: ['In Trello', 'In liveplanner'],
          rows: [
            ['Lists', 'Columns, in the same order'],
            ['Cards', 'Cards of a new type, Trello Card, with their title and description'],
            ['Labels', 'Labels. One named like a priority, such as Urgent, sets the Priority'],
            [
              'Due dates and checklists',
              'Due dates and checklists, with what was ticked still ticked',
            ],
            ['Members', 'The assignee, matched to your team by email or name, or added by name'],
            [
              'Comments',
              'One Imported Comments thread on the card. Nobody is mentioned or emailed',
            ],
            ['Attachments', 'Not copied. Their links go at the end of the description'],
            ['Archived cards', 'Left out, and counted in the preview'],
          ],
        },
        {
          kind: 'p',
          text: `A board takes up to 12 columns. If yours has more lists than that, the rest share one called Other. One file can hold up to 5,000 cards or 20 MB, and a bigger one is refused rather than brought in by halves ([Import](${IMPORT})).`,
        },
        {
          kind: 'p',
          text: 'Two of these deserve a plan. Links to Trello attachments only work while the board and your access to it exist, so download the files that matter before you close anything. And the import is a copy, not a connection: a card changed in Trello afterwards stays changed only in Trello.',
        },
      ],
    },
    {
      id: 'switch-over',
      title: 'Switch Over Without Two Boards',
      blocks: [
        {
          kind: 'p',
          text: 'The hard part of moving is not the file. It is the fortnight when half the team updates one board and half updates the other. Avoid it with a clean cut:',
        },
        {
          kind: 'list',
          items: [
            'Pick a quiet moment, such as the end of a week, and tell everyone which board is real from Monday.',
            'Export and import on the day, not a week early, so the copy is fresh.',
            'Rename the old board “Moved” with the new link in its description, then stop adding people to it.',
            `Put the plan in your team’s shared library, so everyone can open it without being asked one by one ([Teams](${TEAMS})).`,
          ],
        },
      ],
    },
    {
      id: 'first-week',
      title: 'Three Things to Set Up in the First Week',
      blocks: [
        {
          kind: 'p',
          text: `Your board now behaves as it did before. These are worth adding once people have settled. Give the busy columns a WIP Limit, so the count turns amber when too much is in progress ([Boards](${BOARDS})). Add rows by person or priority, so one glance shows who is overloaded ([Configure a Board](${CONFIGURE})). And if your cards have start and due dates, open a Gantt chart of the same cards on a new tab ([Charts of Your Cards](${VISUALISATIONS})).`,
        },
        {
          kind: 'p',
          text: `Rules don’t come across, because they are not in Trello’s file. Rebuild only the ones you miss: liveplanner’s Automations has ready-made ones for the usual jobs, such as assigning a card when someone starts it ([Automations](${AUTOMATIONS})).`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Will importing change my Trello board?',
      answer:
        'No. You import a file you exported, so nothing is read from or written to Trello itself. Your board stays exactly as it was until you decide to close it.',
    },
    {
      question: 'Can I import several boards into one plan?',
      answer:
        'Yes. Import each file as a New Board Tab in This Plan and the boards sit side by side as tabs. Importing the same file twice makes a second copy, so check before you press Import again.',
    },
    {
      question: 'Do my team need accounts?',
      answer: `Not to try it: a new plan opens without signing in and is kept in your browser. To work on it together in a shared library you need a free account and a team ([Teams](${TEAMS})).`,
    },
    {
      question: 'Can I bring a board in from Asana, Jira or Linear too?',
      answer: `Yes. Each has its own row in the same Import window and works from that tool’s CSV export ([Import](${IMPORT})).`,
    },
  ],
  try: {
    title: 'Open a New Plan',
    body: 'Press Import, choose Trello and pick your file. No sign-up needed to start.',
    action: 'Start a Plan',
    href: NEW_PLAN,
    app: 'liveplanner',
    name: 'New plan',
    hint: 'Import is at the foot of the list on the left.',
  },
  related: ['gantt-chart', 'leave-jira', 'public-roadmap'],
};
