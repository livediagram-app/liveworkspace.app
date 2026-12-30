import type { BlogArticle } from '../types';

// Checked against main: the User Story Map template (its backbone, three releases and vote), Make Plan Cards (docs in
// collaboration/make-plan-cards), voting and the facilitator's tools. The examples are the template's own.

const TEMPLATE = 'https://www.livediagram.app/new?template=user-story-map';
const MAKE_CARDS = 'https://www.livediagram.app/help/collaboration/make-plan-cards/';
const VOTING = '/help/collaboration/session-tools/voting/';
const TIMER = '/help/collaboration/session-tools/timer/';
const PRESENCE = '/help/collaboration/live-presence/';
const BOARDS = 'https://www.liveplanner.app/help/plan/boards/';

export const userStoryMap: BlogArticle = {
  slug: 'user-story-map',
  title: 'User Story Mapping: From First Idea to First Release',
  searchTerm: 'user story map',
  description:
    'Map what a person does from start to finish, stack the stories under each step, and cut a first release that works end to end. With a free story map template.',
  lede: 'A backlog tells you what is next. A story map tells you what it is all for.',
  summary: 'Lay out the journey, stack the stories, and cut a first release that works.',
  apps: ['livediagram', 'liveplanner'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'user-story-map.webp',
    alt: 'A user story map for an online grocer: a backbone of steps from finding groceries to delivery, with stories below cut into three releases.',
    tint: 'livediagram',
  },
  answer:
    'A user story map lays out what one person does, left to right, then stacks the stories that support each step underneath, most important at the top. Draw a line across it and everything above the line is your first release. The test of a good line: someone can get from the first step to the last using only what is above it.',
  sections: [
    {
      id: 'why-map',
      title: 'What a Backlog Can’t Show You',
      blocks: [
        {
          kind: 'p',
          text: 'A backlog is a list, and a list has one direction. It can tell you that “scan a barcode” is above “pay by card”. It can’t tell you that shipping the first without the second gives people a lovely way to fill a basket they can’t buy.',
        },
        {
          kind: 'p',
          text: 'A story map has two directions. Across is the order a person does things. Down is how much each story matters to that step. Jeff Patton, who gave the technique its name, was solving exactly this: teams that finished every item and still hadn’t built something usable.',
        },
      ],
    },
    {
      id: 'the-parts',
      title: 'The Four Parts of a Map',
      blocks: [
        {
          kind: 'table',
          head: ['Part', 'What it is', 'In the template'],
          rows: [
            [
              'The person',
              'One real sort of user, with a reason',
              'Sam, 38, shops for four after bedtime',
            ],
            [
              'The backbone',
              'The big things they do, in order',
              'Find groceries, fill the basket, pay and receive',
            ],
            ['The steps', 'What happens inside each one', 'Browse aisles, search, pick a slot'],
            [
              'The stories',
              'What you could build for each step',
              'Search by product name, pay by card',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'Notice how specific Sam is. “Users” want everything. Sam is on a phone, at nine at night, with one eye on the stairs. That settles a surprising number of arguments about what comes first.',
        },
      ],
    },
    { id: 'template', title: 'Start From a Worked Example', blocks: [{ kind: 'try' }] },
    {
      id: 'run-the-session',
      title: 'Build It in 90 Minutes',
      blocks: [
        {
          kind: 'p',
          text: 'Invite five to seven people: whoever decides, someone who builds, someone who designs and, best of all, someone who talks to customers every week.',
        },
        {
          kind: 'steps',
          steps: [
            {
              title: 'Agree the person and their goal',
              minutes: 10,
              body: 'One sentence each. If you have two very different people, make two maps rather than one confused one.',
            },
            {
              title: 'Tell the story out loud',
              minutes: 20,
              body: 'One person describes what Sam does, start to finish, while someone else writes the steps along the top. Stay wide and shallow. Nobody says how anything will be built.',
            },
            {
              title: 'Fill in the stories',
              minutes: 25,
              body: `Everyone adds stickies under the steps at the same time, each on their own screen ([Live presence](${PRESENCE})). Set a timer so it ends ([Timer](${TIMER})).`,
            },
            {
              title: 'Sort each column',
              minutes: 15,
              body: 'Most important at the top. Ask “could Sam still finish without this?” and move it down every time the answer is yes.',
            },
            {
              title: 'Cut the first release',
              minutes: 20,
              body: `Move the line up until it hurts, then a little further. If you are stuck on two or three stories, vote on them rather than debating again ([Voting](${VOTING})).`,
            },
          ],
        },
      ],
    },
    {
      id: 'cut-the-release',
      title: 'How to Cut a First Release That Works',
      blocks: [
        {
          kind: 'p',
          text: 'The usual mistake is to finish the first column beautifully and leave the last one empty. You get the best search in the country and no way to pay.',
        },
        {
          kind: 'p',
          text: 'Take the thinnest slice right across instead. For Sam’s grocer that might be an aisle list with photos, add to basket, one delivery slot, pay by card and a text when the van leaves. It is plain. It also gets dinner to the door, which means real people can use it and tell you what to do next. Barcode scanning and the live driver map can wait.',
        },
        {
          kind: 'list',
          items: [
            'Every step on the backbone has at least one story above the line, or a manual way to cover it.',
            'You can say in one sentence what someone can do after this release that they couldn’t before.',
            'Something you like is below the line. If not, you haven’t cut anything.',
          ],
        },
      ],
    },
    {
      id: 'to-the-board',
      title: 'Turn the First Slice Into Work',
      blocks: [
        {
          kind: 'p',
          text: `Select the stories above the line and choose Make Plan Cards. Pick a plan, a board and a column, check the preview, and each sticky becomes a card ([Make plan cards](${MAKE_CARDS})). From there they behave like any other work, with owners and dates ([Boards](${BOARDS})).`,
        },
        {
          kind: 'p',
          text: 'Send only the first release. If you send all of it you have made a backlog again, just with extra steps. Keep the map, bring it to planning, and redraw the line after each release with what you have learned.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How is a story map different from a customer journey map?',
      answer:
        'A journey map describes how things are today, including how people feel, to find what to fix. A story map describes what you will build, in order. If you don’t yet know what is wrong, make the journey map first.',
    },
    {
      question: 'How detailed should the stories be?',
      answer:
        'Three to seven words. The map is for deciding what and when. The detail belongs on the card, written by the people about to build it.',
    },
    {
      question: 'Can we do this for something that already exists?',
      answer:
        'Yes, and it works well for a big change. Map what people do now, mark what stays, and cut releases through what is new.',
    },
    {
      question: 'Do people need an account to join?',
      answer:
        'No. You can start the map, share a link and work on it together as guests. With a free account your map also follows you to other devices.',
    },
  ],
  try: {
    title: 'Open the Story Map',
    body: 'A finished example with a backbone, three releases and a vote. Swap Sam for your own person.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livediagram',
    name: 'User Story Map',
    hint: 'No sign-up needed to start.',
  },
  related: ['customer-journey-map', 'sprint-planning', 'website-wireframe'],
};
