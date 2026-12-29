import type { BlogArticle } from '../types';

// Checked against main: livediagram's Retrospective template (packages/templates templates.ts `retrospective`:
// Went well, To improve and Ideas, a mood check, Timer and Vote, an Action items checklist), the other retro
// formats, the /new?template= link that opens without signing in (Offline), and Send to Plan (signed in, never for a
// canvas saved only in this browser).

const SEND_TO_PLAN = '/help/collaboration/send-to-plan/';
const SESSION_TOOLS = '/help/collaboration/session-tools/';
const GUEST = '/help/getting-started/guest-vs-account/';
const TEMPLATES = '/help/canvas/templates/';
const IDEA_BOX = 'https://www.livediagram.app/help/palette/collaborate/idea-boxes/';
const BOARD = 'https://www.livediagram.app/new?template=retrospective';

export const sprintRetrospective: BlogArticle = {
  slug: 'sprint-retrospective',
  title: 'How to Run a Sprint Retrospective, With a Free Board',
  searchTerm: 'sprint retrospective template',
  description:
    'A 45 minute sprint retrospective that ends with owned actions: the steps, three formats to try, and a free board that opens without signing up.',
  lede: 'A 45 minute format that ends with owned actions, not a wall of forgotten stickies.',
  summary:
    'A 45 minute format that ends with owned actions, not a wall of forgotten stickies. Open the board and run it today.',
  apps: ['livediagram', 'liveplanner'],
  topic: 'meetings',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livediagram',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'retro',
    alt: 'A retrospective board with Went Well and To Improve columns of sticky notes. The most voted note becomes an action card in a plan.',
  },
  answer:
    'A sprint retrospective is a meeting at the end of a sprint where the team agrees what to change next. Check last time’s actions, write notes in silence for ten minutes, vote, talk through the top two, then give each change an owner and a date.',
  sections: [
    {
      id: 'what-you-need',
      title: 'What You Need',
      blocks: [
        {
          kind: 'p',
          text: 'The whole team, 45 minutes, and one shared board everyone can write on at once. The board needs three places: what went well, what to improve, and the actions you agree. Keep last sprint’s actions open beside it, because you start there.',
        },
        {
          kind: 'p',
          text: 'livediagram’s [Retrospective template](https://www.livediagram.app/new?template=retrospective) has all of it ready: Went well, To improve and Ideas columns, a mood check, a Timer, a Vote and an Action items checklist. The link opens a copy straight away, with no account: as a guest it is kept in your browser ([Guest or Account](/help/getting-started/guest-vs-account/)). Save it to a free account when you want the team in it with you.',
        },
      ],
    },
    {
      id: 'run-it',
      title: 'Run It in 45 Minutes',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Check last time’s actions',
              minutes: 5,
              body: 'Go through each one: done, still going, or no longer worth doing. This is what shows people the meeting matters. Skip it and the team learns that actions are optional.',
            },
            {
              title: 'Write notes in silence',
              minutes: 10,
              body: `Start the board’s [Timer](${SESSION_TOOLS}) so nobody has to watch the clock. One thought to a sticky note. Quiet writing means the loudest person doesn’t set the topic, and everyone’s first thought makes it onto the board.`,
            },
            {
              title: 'Group and vote',
              minutes: 5,
              body: `Drag similar notes together, then start a [Vote](${SESSION_TOOLS}): each person gets a few dots to place. Hide the running counts while people vote, so the first votes don’t pull the rest.`,
            },
            {
              title: 'Talk through the top two',
              minutes: 15,
              body: 'Take the two notes with the most votes. Ask what caused it before asking how to fix it. Stop at two unless there is time to spare: two changes the team makes beat six it forgets.',
            },
            {
              title: 'Turn each fix into a card',
              minutes: 10,
              body: `Write each action as a sticky with an owner and a day, such as “Draft release notes as each change merges @Priya by Friday”. Then right-click it, choose Send To and press Plan ([Send to Plan](${SEND_TO_PLAN})). The card lands in your liveplanner board with its owner and due day filled in, its footer links back to the note, and the note shows the card’s column until it is done.`,
            },
          ],
        },
      ],
    },
    { id: 'open-the-board', title: 'Open the Retro Board', blocks: [{ kind: 'try' }] },
    {
      id: 'formats',
      title: 'Three Formats to Try',
      blocks: [
        {
          kind: 'p',
          text: `Change the format when the answers start to sound the same. Each of these is a livediagram template of its own, with the same Timer and Vote ([Templates](${TEMPLATES})).`,
        },
        {
          kind: 'table',
          head: ['Format', 'Columns', 'Good For'],
          rows: [
            [
              '[Start, Stop, Continue](https://www.livediagram.app/new?template=start-stop-continue)',
              'Start, Stop, Continue',
              'New teams and short sprints',
            ],
            [
              '[4Ls](https://www.livediagram.app/new?template=four-ls)',
              'Liked, Learned, Lacked, Longed For',
              'The end of a project',
            ],
            [
              '[Sailboat](https://www.livediagram.app/new?template=sailboat)',
              'Wind, Anchors, Rocks, Island',
              'Looking ahead at risks',
            ],
          ],
        },
        {
          kind: 'p',
          text: `For a team that finds it hard to speak up, try [Mad, Sad, Glad](https://www.livediagram.app/new?template=mad-sad-glad): it adds an anonymous [idea box](${IDEA_BOX}), so a hard point can be raised without a name on it.`,
        },
      ],
    },
    {
      id: 'make-actions-stick',
      title: 'Make the Actions Stick',
      blocks: [
        {
          kind: 'p',
          text: 'Most retrospectives fail after the meeting, not in it. Three habits stop that:',
        },
        {
          kind: 'list',
          items: [
            'Three actions at most. If everything is a priority, nothing is.',
            'Every action has one owner and one day. “We should” is not an action.',
            `Put them on the same board as the sprint’s other work, so nobody keeps a second list. Send to Plan does this, and the chip on each note shows from the retro board where each action stands ([Send to Plan](${SEND_TO_PLAN})).`,
          ],
        },
        {
          kind: 'p',
          text: 'Then open the next retrospective with them. That first five minutes is what keeps the whole habit honest.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How long should a sprint retrospective be?',
      answer:
        'About 45 minutes suits a two week sprint. Allow longer for a longer sprint, or after a hard one, and keep the same order of steps.',
    },
    {
      question: 'Who should be there?',
      answer:
        'Everyone who did the work. Keep it to the team, so people can speak freely about what went wrong.',
    },
    {
      question: 'Can we run one without meeting live?',
      answer:
        'Yes. Leave the board open for a day for notes and votes, then meet for 20 minutes to agree the actions. Everyone on the board sees each other’s notes as they are written.',
    },
    {
      question: 'Do I need an account to use the board?',
      answer: `No. The template opens without signing in and is kept in your browser. A free account saves it online, so the team can join you on one link, and lets you send actions to a plan ([Guest or Account](${GUEST})).`,
    },
  ],
  try: {
    title: 'Open the Retro Board',
    body: 'Columns, a mood check, a timer and votes are already set up. No sign-up needed to start.',
    action: 'Use This Board',
    href: BOARD,
    app: 'livediagram',
    name: 'Retro Board',
    hint: 'Three columns, a timer and votes. Yours to change.',
  },
  related: ['process-map', 'virtual-office-remote-teams', 'connect-claude-to-project-board'],
};
