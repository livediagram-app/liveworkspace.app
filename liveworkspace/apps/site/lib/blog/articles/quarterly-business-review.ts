import type { BlogArticle } from '../types';

// Checked against main: livedocuments' `quarterly-review` template (six slides, opened and read, its 45 minutes agreed
// between the cover and the agenda), slide layouts, notes, the presenter's strip, PowerPoint import and export.

const SLIDES = 'https://www.livedocuments.app/help/pages/slide-pages/';
const CHARTS = '/help/palette/tools/data-elements/bar-and-line-charts/';
const PRESENTER = '/help/selection-modes/slide-deck/presenter-controls/';
const EXPORT = 'https://www.livedocuments.app/help/account-and-data/exporting-documents/';
const IMPORT = '/help/tabs/import-tabs/';
const REVIEW = 'https://www.livedocuments.app/new?template=quarterly-review';

export const quarterlyBusinessReview: BlogArticle = {
  slug: 'quarterly-business-review',
  title: 'Quarterly Business Review: Slides and Structure',
  searchTerm: 'quarterly business review template',
  description:
    'A quarterly business review in six slides and 45 minutes: what goes on each one, how to show a missed goal, and a free template to write over.',
  lede: 'Six slides, 45 minutes, and a straight answer about the goal you missed.',
  summary: 'What goes on each of the six slides, and how to talk about the goal you missed.',
  apps: ['livedocuments'],
  topic: 'meetings',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livedocuments',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'quarterly-review.webp',
    alt: 'A quarterly review deck in livedocuments: a goals slide showing three of four on track, with the six slides listed down the side.',
    tint: 'livedocuments',
  },
  answer: `A quarterly business review looks back at one quarter, compares it with what you said you would do, and agrees what happens next. Six slides are enough: a cover, an agenda, the quarter in one chart, goals against target, the plan for next quarter, and questions. Keep it to 45 minutes and give at least ten of them to questions. The [Quarterly Review template](${REVIEW}) has all six.`,
  sections: [
    {
      id: 'what-it-is-for',
      title: 'Decide What You Want From the Room',
      blocks: [
        {
          kind: 'p',
          text: 'The usual QBR is forty slides, assembled the night before, read aloud to people who had the numbers already. Everyone nods, and nothing changes. The fix isn’t better slides. It is knowing what you want by the end.',
        },
        {
          kind: 'p',
          text: 'Before you open anything, finish this sentence: “When we leave the room, we will have decided ___.” More people for support? Dropping a project? Whether to raise the target? If there is nothing to decide, send a one-page note instead and give everybody their 45 minutes back.',
        },
      ],
    },
    {
      id: 'six-slides',
      title: 'The Six Slides',
      blocks: [
        {
          kind: 'table',
          head: ['Slide', 'Says', 'Time'],
          rows: [
            ['1. Cover', 'Which team, which quarter, and the story in one line', 'None'],
            ['2. Agenda', 'What you will cover, and when questions come', 'None'],
            ['3. The quarter', 'One chart of the number that matters most', '10 min'],
            ['4. Goals', 'Every goal against its target, including the bad one', '10 min'],
            ['5. Next quarter', 'What comes now, next and later', '15 min'],
            ['6. Questions', 'The three you expect, so people feel free to ask them', '10 min'],
          ],
        },
        {
          kind: 'p',
          text: 'Next quarter gets the most time because it is the only part anybody can still change. If you’re running late, cut the third slide short, never the fifth.',
        },
      ],
    },
    {
      id: 'open-the-template',
      title: 'Open the Quarterly Review Template',
      blocks: [{ kind: 'try' }],
    },
    {
      id: 'write-the-slides',
      title: 'Write Slides People Remember',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Make each title the point',
              body: '“Tickets solved, April to September” is a label. “One queue means more solved every month” is a point. Somebody who only reads your titles should still get the story.',
            },
            {
              title: 'Show one chart, and colour one bar',
              body: `Pick the number the room cares about and show six months, not three, so people can see a trend and not a wobble. Keep the bars grey and colour the one you’re talking about ([Charts](${CHARTS})).`,
            },
            {
              title: 'Put every goal on one slide',
              body: 'The goal, where you are, the target, and a status. All of them, in the same order as last quarter, so nobody has to wonder what happened to the one you left out.',
            },
            {
              title: 'Move the detail to your notes',
              body: `Anything you would say as “and just to add” belongs in the slide’s notes. You see them as you present and the room doesn’t ([Slide Pages](${SLIDES})).`,
            },
            {
              title: 'Say it out loud once',
              body: `Run it with the clock on. The presenter’s strip can show how long you have been going, once you turn it on in its settings ([The Presenter’s Controls](${PRESENTER})). It will be too long. Everybody’s is.`,
            },
          ],
        },
      ],
    },
    {
      id: 'bad-news',
      title: 'How to Show the Goal You Missed',
      blocks: [
        {
          kind: 'p',
          text: 'Put it on the slide, call it Behind, and get to it before somebody asks. A review where everything is green teaches people not to believe the green. Four sentences are enough:',
        },
        {
          kind: 'list',
          items: [
            'What happened: “We wanted 1,000 self-serve answers and got 450.”',
            'Why, without a villain: “We launched the help centre seven weeks late.”',
            'What you have changed: “Two people now write articles every Friday.”',
            'What you need: “We’d like to move the target to March. Is that all right?”',
          ],
        },
        {
          kind: 'p',
          text: 'Then stop talking. The silence is them thinking about your question, which is exactly what you wanted.',
        },
      ],
    },
    {
      id: 'before-and-after',
      title: 'The Day Before, and the Day After',
      blocks: [
        {
          kind: 'p',
          text: 'Send the deck the day before with a line on what you want decided. People who have read the numbers ask better questions, and nobody meets bad news for the first time in front of their boss.',
        },
        {
          kind: 'p',
          text: `Afterwards, write down what was agreed, who has it and by when, and send it the same day. Keep the deck, too. Next quarter, copy it, change the numbers, and open with what you promised last time. If somebody needs a file, export it as a PDF or as a PowerPoint that can still be edited ([Export](${EXPORT})).`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How long should a quarterly business review be?',
      answer:
        '45 minutes for one team. If several teams present, give each ten minutes and the same slides, and keep the last quarter of the meeting for questions.',
    },
    {
      question: 'Who should come?',
      answer:
        'The people who can make the decision you need, and the people who did the work. If you have more than about ten, some of them want the notes rather than the meeting.',
    },
    {
      question: 'What changes for a review with a customer?',
      answer:
        'Start with their goals, not yours. Replace “tickets solved” with what they got out of it, and spend the plan slide on what you will do together. The six slides stay the same.',
    },
    {
      question: 'Can I use a PowerPoint deck I already have?',
      answer: `Yes. Import the .pptx and each slide becomes a page you can edit, with its speaker notes. Google Slides works too if you download it as PowerPoint first ([Import](${IMPORT})).`,
    },
    {
      question: 'Is the template free?',
      answer:
        'Yes. It opens without signing in and is kept in your browser. A free account saves it, so you can present from another computer.',
    },
  ],
  try: {
    title: 'Open the Quarterly Review Template',
    body: 'Six finished slides from a support team’s quarter, ready for your numbers. No sign-up needed to start.',
    action: 'Use This Template',
    href: REVIEW,
    app: 'livedocuments',
    name: 'Quarterly Review',
    hint: 'Cover, agenda, chart, goals, plan and questions.',
  },
  related: ['okrs', 'public-roadmap', 'raci-matrix'],
};
