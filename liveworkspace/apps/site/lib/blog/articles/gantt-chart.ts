import type { BlogArticle } from '../types';

// Checked against main: liveplanner's Gantt Chart visualisation (Start and Due, child cards done, Blocked By arrows and
// their amber clash, Move Cards, swimlanes), Forecast, and livediagram's `gantt` template, opened and read. The drawn
// chart is moved by hand and is said to be; only the plan's chart follows the work.

const VISUALISATIONS = 'https://www.liveplanner.app/help/plan/visualisations/';
const FORECAST = 'https://www.liveplanner.app/help/plan/forecast/';
const DASHBOARDS = 'https://www.liveplanner.app/help/plan/dashboards/';
const CARDS = 'https://www.liveplanner.app/help/plan/cards/';
const MAKE_PLAN_CARDS = 'https://www.livediagram.app/help/collaboration/make-plan-cards/';
const LAUNCH = 'https://www.liveplanner.app/new?template=product-launch';
const DRAWN = 'https://www.livediagram.app/new?template=gantt';

export const ganttChart: BlogArticle = {
  slug: 'gantt-chart',
  title: 'How to Make a Gantt Chart That Stays Up to Date',
  searchTerm: 'gantt chart template',
  description:
    'Most Gantt charts are wrong within a fortnight. Build one from the cards your team already moves, with links between tasks and a free template to start.',
  lede: 'Draw it from the cards your team already moves, and the chart keeps itself honest.',
  summary: 'Build the chart from the cards your team already moves, so it never goes stale.',
  apps: ['liveplanner', 'livediagram'],
  topic: 'planning',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'liveplanner',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'gantt-chart.webp',
    alt: 'A product launch in liveplanner’s Gantt chart: a bar for each workstream, filled as its cards are done, with a red line for today.',
    tint: 'liveplanner',
  },
  answer: `A Gantt chart shows each piece of work as a bar from its start to its due date, with a line for today and arrows where one thing waits for another. It goes out of date when it is a separate drawing somebody has to update. Make it from your task cards instead: in liveplanner, any card with a Start and a Due date appears on the chart, and moving a bar moves the card ([Charts of Your Cards](${VISUALISATIONS})).`,
  sections: [
    {
      id: 'why-they-go-stale',
      title: 'Why Most Gantt Charts Go Stale',
      blocks: [
        {
          kind: 'p',
          text: 'A project gets a beautiful chart in week one. In week three somebody finishes early, somebody else is off sick, and the board says one thing while the chart says another. Now keeping the chart right is a job, and it belongs to whoever drew it. By week six nobody opens it.',
        },
        {
          kind: 'p',
          text: 'The cause is having two copies of the truth. So the first choice is not which template to use. It is whether you need a picture of a plan, or a plan.',
        },
        {
          kind: 'table',
          head: ['You Need', 'Use', 'Because'],
          rows: [
            [
              'One picture for a pitch, a proposal or a kick-off',
              `[Gantt Chart in livediagram](${DRAWN})`,
              'You control every bar, and it only has to be right on the day',
            ],
            [
              'A chart people check while the work happens',
              `[Product Launch in liveplanner](${LAUNCH})`,
              'It is drawn from the cards, so finishing work updates it',
            ],
          ],
        },
      ],
    },
    {
      id: 'build-it',
      title: 'Build One in Five Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'List the outcomes, not the tasks',
              body: 'Write down five to ten things that must be true at the end: “Website and pricing live”, “App Store release approved”. A chart with sixty bars is a list wearing a costume.',
            },
            {
              title: 'Give each one an owner and two dates',
              body: `Make a card for each with an assignee, a Start and a Due date ([Cards](${CARDS})). Ask the owner for the dates. A date somebody else chose for you is a wish.`,
            },
            {
              title: 'Break the big ones down',
              body: 'Add the smaller tasks as cards under their outcome. The chart fills the outcome’s bar by the share of its child cards that are done, so progress is counted rather than guessed.',
            },
            {
              title: 'Open the chart',
              body: `Press + for a new tab, choose Visualisations, then Gantt Chart. Every card with both dates is there already. A card with only a due date shows as a diamond, which makes a handy milestone ([Charts of Your Cards](${VISUALISATIONS})).`,
            },
            {
              title: 'Link what waits for what',
              body: 'Set Blocked By on a card that can’t start until another is finished. The chart draws an arrow between them. Link only the real waits: if everything depends on everything, the arrows say nothing.',
            },
          ],
        },
      ],
    },
    {
      id: 'open-the-template',
      title: 'Open the Product Launch Template',
      blocks: [{ kind: 'try' }],
    },
    {
      id: 'when-dates-slip',
      title: 'What to Do When a Date Slips',
      blocks: [
        {
          kind: 'p',
          text: `It will, and this is where a chart earns its place. Drag the end of the late bar to its honest new date. If it now runs past the start of something that waits for it, the arrow between them turns amber, and liveplanner offers to move the waiting cards along too, or to leave them ([Charts of Your Cards](${VISUALISATIONS})).`,
        },
        {
          kind: 'p',
          text: 'Read what moved before you accept it. If the end date hasn’t changed, carry on. If it has, you have three honest options: move the end, drop something, or get help. Squashing the last bar to fit is not one of them. The last bar is nearly always testing.',
        },
      ],
    },
    {
      id: 'keep-it-honest',
      title: 'Keep It Honest in Five Minutes a Week',
      blocks: [
        {
          kind: 'list',
          items: [
            'Look at the today line. Any unfinished bar entirely behind it needs a new date or a conversation.',
            'Look at bars that have started and are still empty. Is the work happening, or did only the date arrive?',
            'Group the chart by person with swimlanes. Two long bars in one row at once means somebody is about to be late.',
            `Put the chart on a dashboard beside the board, so nobody has to go looking for it ([Dashboards](${DASHBOARDS})).`,
          ],
        },
        {
          kind: 'p',
          text: `Once a synced plan has at least three weeks with finished cards behind it, check your end date against Forecast. It looks at how many cards you really finish each week and gives a likelihood, such as “85% likely by 12 Feb”. It is arithmetic on your own history, not AI, and it can be a sobering read ([Forecast](${FORECAST})).`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'What should a Gantt chart include?',
      answer:
        'Each piece of work, who owns it, its start and end, how far along it is, what it waits for, the milestones, and a line for today. Leave out anything that takes less than a couple of days.',
    },
    {
      question: 'Is a Gantt chart right for an agile team?',
      answer:
        'For the sprint itself, a board is better. A Gantt chart helps above that, for the handful of projects that have real dates and depend on each other. With both drawn from the same cards you don’t have to choose.',
    },
    {
      question: 'Can I turn a chart I have drawn into a plan?',
      answer: `Yes. In livediagram, Make Plan Cards turns shapes into cards, arrows into Blocked By links and dates into Start and Due, once you are signed in ([Make Plan Cards](${MAKE_PLAN_CARDS})).`,
    },
    {
      question: 'Is the template free?',
      answer:
        'Yes, both are. They open without signing in and are kept in your browser. A free account saves them, so you can open them anywhere and share them with your team.',
    },
  ],
  try: {
    title: 'Open the Product Launch Template',
    body: 'Workstreams with owners and dates, a checklist and a launch day, ready to chart.',
    action: 'Use This Template',
    href: LAUNCH,
    app: 'liveplanner',
    name: 'Product Launch',
    hint: 'Workstreams with dates already on them. Add a Gantt Chart tab and they are there.',
  },
  related: ['okrs', 'raci-matrix', 'import-trello-board'],
};
