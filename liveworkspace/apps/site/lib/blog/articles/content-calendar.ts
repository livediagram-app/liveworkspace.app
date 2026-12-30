import type { BlogArticle } from '../types';

// Checked against main: the Content Calendar plan template (Ideas, Production and Calendar tabs, its card templates
// and votes), the calendar's dragging, and the calendar subscription, which is a Pro feature and is said to be one.

const TEMPLATE = 'https://www.liveplanner.app/new?template=content-calendar';
const VISUALISATIONS = 'https://www.liveplanner.app/help/plan/visualisations/';
const CARD_TEMPLATES = 'https://www.liveplanner.app/help/plan/card-templates/';
const VOTING = '/help/collaboration/session-tools/voting/';
const FEED = 'https://www.liveplanner.app/help/plan/calendar-feed/';
const BOARDS = 'https://www.liveplanner.app/help/plan/boards/';

export const contentCalendar: BlogArticle = {
  slug: 'content-calendar',
  title: 'How to Make a Content Calendar You Will Keep Using',
  searchTerm: 'content calendar template',
  description:
    'Keep ideas, drafts and publish dates in one place, plan at a pace you can hold, and know what is late. A simple system with a free content calendar template.',
  lede: 'Content calendars die in week three. This one is built for week thirty.',
  summary: 'Ideas in one place, work in another, and a month you can see at a glance.',
  apps: ['liveplanner'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'liveplanner',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'content-calendar.webp',
    alt: 'A content production board with posts moving through Approved, Drafting, In Review, Scheduled and Published, each with a channel, owner and publish date.',
    tint: 'liveplanner',
  },
  answer:
    'Keep three views of the same work: a board of ideas, a board of what is being made, and a calendar of what publishes when. Give each post one owner and one date, the day it goes out. Plan four weeks ahead at a pace you managed last month, not the one you wish you had. The calendar should be a result of the work, never a separate thing to keep up.',
  sections: [
    {
      id: 'why-they-die',
      title: 'Why Most Content Calendars Die',
      blocks: [
        {
          kind: 'p',
          text: 'You know how it goes. Somebody makes a beautiful spreadsheet with a row for every day of the quarter. By week three it has gaps. By week five nobody opens it, because opening it feels like being told off.',
        },
        {
          kind: 'p',
          text: 'Three things usually kill it, and none of them is laziness:',
        },
        {
          kind: 'list',
          items: [
            'Ideas and commitments sit in the same place, so nobody can tell what was promised.',
            'The dates are kept by hand, in a file that isn’t where the work happens.',
            'It was planned for the team you would like to have.',
          ],
        },
      ],
    },
    {
      id: 'three-tabs',
      title: 'Three Tabs, One Set of Cards',
      blocks: [
        {
          kind: 'table',
          head: ['Tab', 'What it is for', 'Who looks at it'],
          rows: [
            ['Ideas', 'Anything anyone thinks of. No dates, no guilt', 'Everyone, whenever'],
            [
              'Production',
              'What you have agreed to make, from Approved to Published',
              'The people making it, daily',
            ],
            [
              'Calendar',
              'The same posts on the day they go out',
              'Whoever asks “what’s coming up?”',
            ],
          ],
        },
        {
          kind: 'p',
          text: `The last two show the same cards. Drag a post to another day on the calendar and its date changes on the board, because it is one date ([Charts of your cards](${VISUALISATIONS})). There is nothing to copy across, which is the reason this one survives.`,
        },
      ],
    },
    { id: 'template', title: 'Open the Calendar', blocks: [{ kind: 'try' }] },
    {
      id: 'set-it-up',
      title: 'Get Going in 40 Minutes',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Empty your head into Ideas',
              minutes: 10,
              body: 'Notes apps, old documents, the thing a customer said last week. One card each. Don’t judge them yet.',
            },
            {
              title: 'Vote on the best',
              minutes: 5,
              body: `Give everyone five dots and see what rises ([Voting](${VOTING})). Working alone? Pick the ones a customer has asked you about.`,
            },
            {
              title: 'Set an honest pace',
              minutes: 5,
              body: 'Count what you published last month. That is your number. One good post a week for a year beats five a week for a fortnight.',
            },
            {
              title: 'Date the next four weeks',
              minutes: 10,
              body: 'Approve only as many as your pace allows, and give each one an owner and a publish date. Leave one slot empty for the thing you can’t see coming.',
            },
            {
              title: 'Fix your checklists',
              minutes: 10,
              body: `The Blog Post, Newsletter and Social Post card templates come with steps already listed. Change them to yours, so nobody forgets the alt text again ([Card templates](${CARD_TEMPLATES})).`,
            },
          ],
        },
      ],
    },
    {
      id: 'weekly-habit',
      title: 'Fifteen Minutes a Week Keeps It Alive',
      blocks: [
        {
          kind: 'p',
          text: 'Pick a time, the same every week, and answer three questions in front of the board:',
        },
        {
          kind: 'list',
          items: [
            'What goes out in the next seven days, and is it really ready?',
            'What is stuck, and who can unstick it today?',
            'Which idea gets the next empty slot?',
          ],
        },
        {
          kind: 'p',
          text: `Look hardest at In Review. Drafts pile up there because writing is somebody’s job and reviewing is nobody’s. Put a WIP Limit on the column, and when the count turns amber, stop writing and start reading ([Boards](${BOARDS})).`,
        },
        {
          kind: 'p',
          text: 'And when something slips, move it. A late post with a new date is a plan. A late post with an old date is why people stop opening the calendar.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How far ahead should I plan?',
      answer:
        'Four weeks in detail, and the big dates for the rest of the quarter, such as a launch or a seasonal sale. Anything further out is a guess that takes effort to maintain.',
    },
    {
      question: 'What should each post have?',
      answer:
        'A working title, a channel, an owner and a publish date. Add who it is for if you write for more than one audience. That is enough to start: the checklist holds the rest.',
    },
    {
      question: 'Can I see it in Google Calendar or Outlook?',
      answer: `Yes, with Pro. It gives you a private link that shows your card dates beside your meetings in Google Calendar, Outlook or Apple Calendar ([Subscribe to calendar](${FEED})). On the free plan, use the Calendar tab.`,
    },
    {
      question: 'Does it publish posts for me?',
      answer:
        'No. It keeps track of what goes out and when. You still press publish in your blog, newsletter or social tool, then move the card to Published.',
    },
  ],
  try: {
    title: 'Open the Content Calendar',
    body: 'Ideas, production and calendar tabs with example posts, ready to write over.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'liveplanner',
    name: 'Content Calendar',
    hint: 'No sign-up needed to start.',
  },
  related: ['project-brief', 'move-from-asana', 'simple-crm'],
};
