import type { BlogArticle } from '../types';

// Checked against main: livediagram's `sprint-planning` template, opened and read (its goal, 34 points, columns, risks,
// definition of done, temperature check, timer and vote), session tools, Make Plan Cards, and the board's Points widget.

const TIMER = '/help/collaboration/session-tools/timer/';
const VOTING = '/help/collaboration/session-tools/voting/';
const TEMPERATURE = 'https://www.livediagram.app/help/palette/collaborate/temperature-checks/';
const ESTIMATE = 'https://www.livediagram.app/help/palette/collaborate/estimate-cards/';
const MAKE_PLAN_CARDS = 'https://www.livediagram.app/help/collaboration/make-plan-cards/';
const BOARDS = 'https://www.liveplanner.app/help/plan/boards/';
const SPRINT_PLANNING = 'https://www.livediagram.app/new?template=sprint-planning';
const SPRINT_BOARD = 'https://www.liveplanner.app/new?template=sprint-board';

export const sprintPlanning: BlogArticle = {
  slug: 'sprint-planning',
  title: 'How to Run Sprint Planning in an Hour',
  searchTerm: 'sprint planning template',
  description:
    'Run sprint planning in 60 minutes: agree a goal, work out real capacity, commit to less than you think, and check how sure the team is. Free template.',
  lede: 'A goal first, honest capacity second, and stories only after that.',
  summary:
    'A minute-by-minute plan: the goal, honest capacity, then the stories, then a gut check.',
  apps: ['livediagram', 'liveplanner'],
  topic: 'meetings',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livediagram',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'sprint-planning.webp',
    alt: 'A sprint planning board in livediagram: the sprint goal and capacity, then columns for the ready backlog, committed work, stretch and risks.',
    tint: 'livediagram',
  },
  answer: `Spend ten minutes on a sprint goal, ten on how much time you really have, twenty-five pulling stories in until you’re full, ten on risks, and five on checking how sure everyone is. It fits in an hour only if the stories are written and estimated beforehand. The [Sprint Planning template](${SPRINT_PLANNING}) has a space for each part, with a timer.`,
  sections: [
    {
      id: 'the-day-before',
      title: 'The Hour Is Won the Day Before',
      blocks: [
        {
          kind: 'p',
          text: 'Planning meetings run for three hours because people are writing the stories in the room. Eight people watching one person type is the most expensive way there is to write a sentence. So before you book the hour, check that the top of the backlog is ready:',
        },
        {
          kind: 'list',
          items: [
            'There are enough stories for about a sprint and a half, in order.',
            'Each says what it is for and how you will know it’s done.',
            `Each has an estimate. Do that in its own short session, or let people pick cards through the week ([Estimate Cards](${ESTIMATE})).`,
            'Anything you need from another team has been asked for, and they have said yes.',
          ],
        },
        {
          kind: 'p',
          text: 'If the backlog isn’t ready, move the meeting by a day. It’s quicker than having it.',
        },
      ],
    },
    {
      id: 'minute-by-minute',
      title: 'The Hour, Minute by Minute',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Agree the goal',
              minutes: 10,
              body: 'One sentence about what will be different for somebody: “Customers can reorder in one tap and watch their courier on a live map.” If your goal is “finish the tickets”, you have a list and not a goal. The product owner brings a draft, and the team argues with it.',
            },
            {
              title: 'Work out your capacity',
              minutes: 10,
              body: 'Count the people, take off holidays, support duty and the all-hands. Then look at what you finished in each of the last three sprints and take the middle one. That is your number, whatever you would like it to be.',
            },
            {
              title: 'Pull stories in',
              minutes: 25,
              body: `From the top of the backlog, one at a time, starting with what the goal needs. Someone says how they would start it. If nobody can, it isn’t ready. Stop when you reach the number. Set a timer so no story eats the meeting ([Timer](${TIMER})).`,
            },
            {
              title: 'Name what could stop you',
              minutes: 10,
              body: 'Who is away? What are you waiting for? Write each risk with a name beside it: “Live map needs the routing key from Ops by Tuesday, Sam is chasing.” A risk without a name is just a worry.',
            },
            {
              title: 'Check how sure you are',
              minutes: 5,
              body: `Everyone answers “how sure are we that we’ll hit the goal?” from 1 to 5 ([Temperature Checks](${TEMPERATURE})). If anybody says 1 or 2, ask what would make it a 4, then take something out.`,
            },
          ],
        },
      ],
    },
    {
      id: 'open-the-template',
      title: 'Open the Sprint Planning Template',
      blocks: [{ kind: 'try' }],
    },
    {
      id: 'commit-to-less',
      title: 'Commit to Less, and Keep a Stretch',
      blocks: [
        {
          kind: 'p',
          text: 'Teams rarely miss a sprint because they worked too slowly. They miss it because they planned for a fortnight in which nothing goes wrong. Something always does, so leave room for it: if you usually finish 34 points, commit to 34 at the very most, and be happy with 30.',
        },
        {
          kind: 'p',
          text: `Then pick one or two stretch stories and say plainly that they are extra. They get started only when the committed work is finished, not when one person has a spare afternoon. If you can’t agree on which, give everyone two dots and let them vote ([Voting](${VOTING})).`,
        },
        {
          kind: 'p',
          text: 'Finishing early and pulling something in feels like winning. Carrying three stories over feels like losing, even when it’s the same amount of work.',
        },
      ],
    },
    {
      id: 'onto-the-board',
      title: 'Get It Onto a Board Before Anyone Leaves',
      blocks: [
        {
          kind: 'p',
          text: `Sign in, select the committed stories on the canvas, and send them to a plan. Each becomes a card, and an arrow between two becomes a Blocked By link ([Make Plan Cards](${MAKE_PLAN_CARDS})). If you don’t have a board yet, the [Sprint Board template](${SPRINT_BOARD}) has a row for each person and work limits on the busy columns.`,
        },
        {
          kind: 'p',
          text: `Put the sprint goal at the top of the board, where you will see it every morning. Halfway through, look at how many points are done, which the Points widget adds up for you ([Boards](${BOARDS})). If you’re behind, decide what to drop then, together. The last day is too late for anything except regret.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How long should sprint planning take?',
      answer:
        'An hour for a two-week sprint when the backlog is ready. The Scrum Guide allows up to eight hours for a one-month sprint, so if you need longer you’re not doing it wrong. You are probably refining stories at the same time.',
    },
    {
      question: 'Who needs to be there?',
      answer:
        'Everybody who will do the work, and the product owner. Stakeholders can see the result. Ask someone other than the product owner to run the clock.',
    },
    {
      question: 'What is the difference between sprint planning and refinement?',
      answer:
        'Refinement gets stories ready: written, split and estimated. Planning chooses which of the ready ones to do. Mixing the two is why planning takes all morning.',
    },
    {
      question: 'What if the goal changes mid-sprint?',
      answer:
        'Small news waits for the next sprint. If something big makes the goal pointless, stop, spend half an hour planning again, and say so out loud. Quietly adding work to the pile is how both goals get missed.',
    },
  ],
  try: {
    title: 'Open the Sprint Planning Template',
    body: 'A goal, capacity, backlog, stretch, risks and a confidence check on one board. No sign-up needed to start.',
    action: 'Use This Template',
    href: SPRINT_PLANNING,
    app: 'livediagram',
    name: 'Sprint Planning',
    hint: 'A filled-in example sprint, with its timer and vote ready to use.',
  },
  related: ['planning-poker', 'sprint-retrospective', 'okrs'],
};
