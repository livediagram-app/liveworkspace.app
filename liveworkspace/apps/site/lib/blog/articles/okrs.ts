import type { BlogArticle } from '../types';

// Checked against main: liveplanner's `okrs` template (Objectives, Key Results grouped by objective with Current, Target
// and status, an Overview dashboard with a Gantt chart), livediagram's `okr-tree`, card links and dashboards. Current
// is typed by a person each week, so nothing says it fills itself in.

const CARDS = 'https://www.liveplanner.app/help/plan/cards/';
const CARD_TYPES = 'https://www.liveplanner.app/help/plan/card-types/';
const DASHBOARDS = 'https://www.liveplanner.app/help/plan/dashboards/';
const TEMPLATES = '/help/canvas/templates/';
const OKRS = 'https://www.liveplanner.app/new?template=okrs';
const TREE = 'https://www.livediagram.app/new?template=okr-tree';

export const okrs: BlogArticle = {
  slug: 'okrs',
  title: 'OKRs for Small Teams, With Examples',
  searchTerm: 'okr template',
  description:
    'OKRs without the ceremony: how a small team writes two good ones, eight examples to borrow from, a ten-minute weekly check-in and a free template.',
  lede: 'Two objectives, five numbers and ten minutes a week. That is plenty.',
  summary:
    'How a small team writes two good ones, examples to borrow, and a ten-minute weekly check.',
  apps: ['liveplanner', 'livediagram'],
  topic: 'planning',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'liveplanner',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'okrs.webp',
    alt: 'Key results in liveplanner, grouped under their objectives, each with its status, current value, target, owner and due date.',
    tint: 'liveplanner',
  },
  answer: `An OKR is an objective, which says where you want to get to in words, and two to four key results, which are the numbers that would prove you got there. A small team needs one or two objectives a quarter, not five. Write the numbers as “from X to Y”, give each an owner, and look at them for ten minutes a week. The [OKRs template](${OKRS}) has a board for each part and a dashboard.`,
  sections: [
    {
      id: 'what-goes-wrong',
      title: 'Why They Usually Go Wrong',
      blocks: [
        {
          kind: 'p',
          text: 'OKRs came from large companies, where the hard part is getting thousands of people to point the same way. You have eight people and a chat channel. If you copy the whole ceremony, you’ll spend three weeks writing goals and thirteen ignoring them.',
        },
        {
          kind: 'p',
          text: 'What a small team can use is the core of it: choose what matters most this quarter, say how you’ll know, and leave the rest alone. The choosing is the valuable part. If your OKRs don’t make you say no to something, they are just your to-do list in a suit.',
        },
      ],
    },
    {
      id: 'write-good-ones',
      title: 'Write Good Ones in an Afternoon',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Pick the objective',
              body: 'Ask “if only one thing got better this quarter, what should it be?”. Write it in words a customer would understand, with no number in it: “Make self-serve customers successful”.',
            },
            {
              title: 'Find the proof',
              body: 'Ask “how would we know?” until you have two to four numbers. Each goes from where you are today to where you want to be: “Activation from 25% to 40%”. If you don’t know today’s number, finding it out is your first week’s work.',
            },
            {
              title: 'Check that it’s a result, not a task',
              body: '“Launch the new onboarding” is a task. You could finish it and nothing would change. “Activation from 25% to 40%” is why you wanted to launch it.',
            },
            {
              title: 'Give each number one owner',
              body: 'They don’t do all the work. They notice when it stops moving and say so.',
            },
            {
              title: 'Write down what you won’t do',
              body: 'Two or three good ideas that are waiting for next quarter. This list settles more arguments than the objectives do.',
            },
          ],
        },
      ],
    },
    {
      id: 'examples',
      title: 'Examples to Borrow From',
      blocks: [
        {
          kind: 'table',
          head: ['Objective', 'Key Results'],
          rows: [
            [
              'Make self-serve customers successful',
              'Activation from 25% to 40%. Monthly churn from 3.1% to 2%. NPS from 40 to 55',
            ],
            [
              'The fastest app in our category',
              'Cold start under 1 second, from 2.2. Crash-free sessions from 99.7% to 99.9%',
            ],
            [
              'Customers get help without waiting',
              'First reply from 9 hours to 2. Questions answered by the help centre from 20% to 45%',
            ],
            [
              'Releases stop being scary',
              'Releases from two a month to two a week. Rollbacks from one in five to one in twenty',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'Pair numbers that pull against each other. More releases on its own invites carelessness. More releases and fewer rollbacks means you got better at it.',
        },
      ],
    },
    { id: 'open-the-template', title: 'Open the OKRs Template', blocks: [{ kind: 'try' }] },
    {
      id: 'weekly-check-in',
      title: 'Ten Minutes a Week',
      blocks: [
        {
          kind: 'p',
          text: `This is the part that makes OKRs work, and the part that gets skipped. Same time each week, key results on the screen, grouped under their objectives. Before the meeting, each owner updates the Current number and the status on their card ([Cards](${CARDS})). Then ask three questions:`,
        },
        {
          kind: 'list',
          items: [
            'What moved, and do we know why? A number that went up by accident will come down by accident.',
            'What is At Risk or Off Track, and what will we do about it this week?',
            'Is anybody working on something that moves none of these? It might be fine. Ask anyway.',
          ],
        },
        {
          kind: 'p',
          text: `The template’s Overview tab puts the objectives, the key results and a timeline together, so there are no slides to make ([Dashboards](${DASHBOARDS})). To tie daily work to a goal, give your task cards a Link to Card field that points at a key result. Each key result then lists the work that is meant to move it ([Card Types](${CARD_TYPES})).`,
        },
      ],
    },
    {
      id: 'end-of-quarter',
      title: 'At the End of the Quarter',
      blocks: [
        {
          kind: 'p',
          text: 'Take half an hour. For each key result, write the final number and one sentence on why. Hitting about 70% of an ambitious target is a good quarter. Hitting all of them, every time, means you’re setting them too low.',
        },
        {
          kind: 'p',
          text: 'Never tie them to pay. The moment you do, every target becomes something people are sure they can reach, and you lose the one thing OKRs were for: somewhere safe to aim high.',
        },
        {
          kind: 'p',
          text: `If you want to show the whole company how it fits together, draw it: the [OKR Tree](${TREE}) in livediagram puts one objective over its key results and the work beneath them, on a single page.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How many OKRs should a small team have?',
      answer:
        'One or two objectives, with two to four key results each. If you’re under five people, one objective is enough.',
    },
    {
      question: 'What is the difference between an OKR and a KPI?',
      answer:
        'A KPI is a number you keep healthy all the time, such as uptime. A key result is a number you are trying to change this quarter. When a KPI goes bad, fixing it can become an OKR.',
    },
    {
      question: 'Should each person have their own OKRs?',
      answer:
        'Not in a small team. It triples the writing and pulls people apart. Keep them for the team, and talk about personal goals in one-to-ones.',
    },
    {
      question: 'Can I change them halfway through?',
      answer:
        'Yes, if something real has changed. Say so, write down why, and swap it. Lowering a target quietly in week ten isn’t the same thing.',
    },
    {
      question: 'Can I change the fields in the template?',
      answer: `Yes. Objective and Key Result are card types you can edit, so add a field or remove one you don’t use ([Card Types](${CARD_TYPES})). The template is free and opens without signing in ([Templates](${TEMPLATES})).`,
    },
  ],
  try: {
    title: 'Open the OKRs Template',
    body: 'Objectives, key results with current and target, and an overview. No sign-up needed to start.',
    action: 'Use This Template',
    href: OKRS,
    app: 'liveplanner',
    name: 'OKRs',
    hint: 'Example objectives and key results, ready to replace with yours.',
  },
  related: ['quarterly-business-review', 'gantt-chart', 'sprint-planning'],
};
