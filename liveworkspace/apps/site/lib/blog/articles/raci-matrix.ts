import type { BlogArticle } from '../types';

// Checked against main: livediagram's `raci-matrix` template, opened and read (its tasks, the colour of each letter, the
// row checks, the 15 minute timer), assigned actions, session tools and Send to Plan.

const TEMPLATES = '/help/canvas/templates/';
const SESSION_TOOLS = '/help/collaboration/session-tools/';
const TIMER = '/help/collaboration/session-tools/timer/';
const SEND_TO_PLAN = '/help/collaboration/send-to-plan/';
const EXPORT = '/help/tabs/export-tabs/';
const RACI = 'https://www.livediagram.app/new?template=raci-matrix';

export const raciMatrix: BlogArticle = {
  slug: 'raci-matrix',
  title: 'RACI Matrix: How to Fill One In, With a Free Template',
  searchTerm: 'raci matrix template',
  description:
    'Fill in a RACI matrix with your team in 30 minutes: what each letter means, a worked example, the three checks that catch mistakes and a free template.',
  lede: 'One letter in each box, one A in each row, and half an hour with the people in it.',
  summary: 'What each letter means, a worked example, and the three checks that catch mistakes.',
  apps: ['livediagram'],
  topic: 'planning',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livediagram',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'raci-matrix.webp',
    alt: 'A RACI matrix for a mobile app launch in livediagram: seven tasks down the side, five people along the top and a coloured letter in each box.',
    tint: 'livediagram',
  },
  answer: `A RACI matrix is a table with tasks down the side, people along the top, and a letter in each box. R is Responsible: does the work. A is Accountable: signs it off. C is Consulted: asked before it happens. I is Informed: told afterwards. Give every task exactly one A and at least one R. The [RACI Matrix template](${RACI}) has a worked example to write over.`,
  sections: [
    {
      id: 'the-letters',
      title: 'What the Four Letters Really Mean',
      blocks: [
        {
          kind: 'table',
          head: ['Letter', 'Means', 'Ask'],
          rows: [
            [
              'R, Responsible',
              'Does the work. There can be more than one',
              'Whose hands are on it?',
            ],
            [
              'A, Accountable',
              'Signs it off and answers for it. Only ever one',
              'Who gets the phone call if it goes wrong?',
            ],
            [
              'C, Consulted',
              'Gives an opinion before the work is done',
              'Whose answer could change what we do?',
            ],
            [
              'I, Informed',
              'Is told once it is done',
              'Who would be annoyed to hear it second-hand?',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'The pair people mix up is R and A. The person designing the onboarding screens is Responsible. The person who says “yes, that’s good enough to ship” is Accountable. In a small team they are often the same person, which is fine: write A/R in one box.',
        },
        {
          kind: 'p',
          text: 'The other trap is C. Consulted is a two-way conversation that happens before the work, and somebody has to wait for it. Informed is a message afterwards, and nobody waits. When you’re not sure which one someone is, it is nearly always I.',
        },
      ],
    },
    {
      id: 'fill-it-in',
      title: 'Fill It In Together in 30 Minutes',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'List the tasks',
              minutes: 5,
              body: 'Seven to twelve, each starting with a verb and ending in something you can point at: “Write the launch brief”, “Submit to the App Store”. If it takes less than a day, leave it out.',
            },
            {
              title: 'Name the people',
              minutes: 3,
              body: 'Put a role and a name at the top of each column, such as “QA · Ana”. A column called “Engineering” is where accountability goes to hide.',
            },
            {
              title: 'Fill in the As first',
              minutes: 7,
              body: 'Go down the rows and agree the one person who signs each task off. This is the real meeting. Everything after it is paperwork.',
            },
            {
              title: 'Add the Rs, then the Cs and Is',
              minutes: 10,
              body: `Everyone fills in their own column at once, against a timer ([Timer](${TIMER})). People are quick to spot work they didn’t know was theirs.`,
            },
            {
              title: 'Run the checks',
              minutes: 5,
              body: 'Read across every row, then down every column, using the checks below. Change what is wrong while everybody is still in the room.',
            },
          ],
        },
        {
          kind: 'p',
          text: `Do it live on one board rather than emailing round a spreadsheet. The template carries its own timer, and Workshop mode has votes and polls for the row nobody can agree on ([Session Tools](${SESSION_TOOLS})).`,
        },
      ],
    },
    { id: 'open-the-template', title: 'Open the RACI Matrix Template', blocks: [{ kind: 'try' }] },
    {
      id: 'worked-example',
      title: 'A Worked Example',
      blocks: [
        {
          kind: 'p',
          text: 'This is part of the template’s own example, for a team launching a mobile app:',
        },
        {
          kind: 'table',
          head: ['Task', 'Product', 'Design', 'Engineering', 'QA', 'Marketing'],
          rows: [
            ['Write the launch brief', 'A/R', 'C', 'C', 'I', 'C'],
            ['Design the onboarding', 'A', 'R', 'C', 'I', 'I'],
            ['Build the release', 'I', 'C', 'A/R', 'C', 'I'],
            ['Submit to the App Store', 'A', 'I', 'R', 'C', 'I'],
            ['Run the launch campaign', 'C', 'C', 'I', 'I', 'A/R'],
          ],
        },
        {
          kind: 'p',
          text: 'Look at the third row. Product is only Informed about building the release. That box probably took the longest to agree, and it is worth more than the rest of the table: Engineering now knows it can ship without asking.',
        },
      ],
    },
    {
      id: 'checks',
      title: 'The Checks That Catch Mistakes',
      blocks: [
        {
          kind: 'list',
          items: [
            'Every row has exactly one A. Two means neither will decide. None means you will find out on the day.',
            'Every row has at least one R. A task with an A and no R is a task somebody is waiting for and nobody is doing.',
            'Nobody is R on everything. If one column is solid with Rs, the matrix has just shown you your biggest risk.',
            'Count the Cs. Four in a row means four people can hold the work up. Move all but one or two to I.',
            'Look for a column of nothing but Is. That person needs the update, not the meeting invitation.',
          ],
        },
      ],
    },
    {
      id: 'use-it',
      title: 'Use It, or Don’t Bother',
      blocks: [
        {
          kind: 'p',
          text: `A RACI is useful for about as long as people remember it exists. Put a picture of it where the work happens ([Export](${EXPORT})), and turn each task into a card with its R as the assignee ([Send to Plan](${SEND_TO_PLAN})). Look at it again when somebody joins, somebody leaves, or two people turn up having done the same job.`,
        },
        {
          kind: 'p',
          text: 'You don’t always need one. Three people who talk every day can skip it. Reach for it when work crosses teams, when a decision keeps coming back, or when “I thought you were doing that” has been said out loud twice.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Can one person be both Responsible and Accountable?',
      answer:
        'Yes, and in small teams they usually are. Write A/R in the box. What you can’t have is two people Accountable for the same task.',
    },
    {
      question: 'What is the difference between RACI and DACI?',
      answer:
        'RACI is about who does the work on a list of tasks. DACI (Driver, Approver, Contributors, Informed) is about who makes one decision. If you are arguing about a choice rather than a job, use DACI.',
    },
    {
      question: 'How many tasks should a RACI have?',
      answer:
        'Seven to twelve. Beyond that people stop reading it. Split a bigger project into phases and give each its own matrix.',
    },
    {
      question: 'Is the template free?',
      answer: `Yes. It opens without signing in, with an example you can clear in one press, and is kept in your browser. A free account saves it and shares it ([Templates](${TEMPLATES})).`,
    },
  ],
  try: {
    title: 'Open the RACI Matrix Template',
    body: 'A filled-in example, a key and the checks beside it. No sign-up needed to start.',
    action: 'Use This Template',
    href: RACI,
    app: 'livediagram',
    name: 'RACI Matrix',
    hint: 'A coloured grid with its key and row checks, ready to write over.',
  },
  related: ['30-60-90-day-plan', 'gantt-chart', 'process-map'],
};
