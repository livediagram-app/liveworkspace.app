import type { BlogArticle } from '../types';

// Checked against main: livediagram's `onboarding-plan` template (titled 30-60-90 Day Plan), opened and read, and
// liveknowledge's `onboarding-handbook` template, Required Reading, Courses and Ask. Assigned actions and share links
// are shared help. Courses and Required Reading need an account and are said to.

const TEMPLATES = '/help/canvas/templates/';
const ACTIONS = '/help/collaboration/assigned-actions/';
const READING = 'https://www.liveknowledge.app/help/knowledgebase/required-reading/';
const COURSES = 'https://www.liveknowledge.app/help/knowledgebase/courses/';
const UNANSWERED =
  'https://www.liveknowledge.app/help/knowledgebase/questions-nobody-could-answer/';
const PLAN = 'https://www.livediagram.app/new?template=onboarding-plan';
const HANDBOOK = 'https://www.liveknowledge.app/new?template=onboarding-handbook';

export const thirtySixtyNinetyDayPlan: BlogArticle = {
  slug: '30-60-90-day-plan',
  title: 'A 30-60-90 Day Plan for New Starters',
  searchTerm: '30 60 90 day plan template',
  description:
    'A 30-60-90 day plan that a new starter will really use: learn, contribute, lead. With a worked example, what to say at each check-in and a free template.',
  lede: 'Thirty days to learn, thirty to contribute, thirty to lead, and four honest conversations.',
  summary: 'Learn, contribute, then lead: a worked example, and what to say at each check-in.',
  apps: ['livediagram', 'liveknowledge'],
  topic: 'knowledge',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livediagram',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: '30-60-90-plan.webp',
    alt: 'A 30-60-90 day plan for a new product designer in livediagram: columns for Learn, Contribute and Lead, with check-ins underneath.',
    tint: 'livediagram',
  },
  answer: `A 30-60-90 day plan splits somebody’s first three months into stages. In days 1 to 30 they learn the people, the product and how things work. In days 31 to 60 they own a piece of work from start to finish. In days 61 to 90 they bring ideas of their own. Give each stage three or four goals, write it with them in week one, and look at it together at every check-in. The [30-60-90 Day Plan template](${PLAN}) has a worked example.`,
  sections: [
    {
      id: 'why-it-helps',
      title: 'What a New Starter Is Really Wondering',
      blocks: [
        {
          kind: 'p',
          text: 'It isn’t “where is the coffee?”. It is “am I doing all right?”, and it runs quietly in the background for three months. Without a plan they answer it by watching your face in meetings. With one, they can see that nobody expected them to have fixed the checkout by week two.',
        },
        {
          kind: 'p',
          text: 'It helps you as well. Writing down what good looks like at day 60 is hard, and it is much better to find that out before they arrive than at their probation review.',
        },
      ],
    },
    {
      id: 'the-three-stages',
      title: 'The Three Stages, With an Example',
      blocks: [
        {
          kind: 'p',
          text: 'This is from the template: Sam, a new product designer. Notice that every goal is something you could see happen.',
        },
        {
          kind: 'table',
          head: ['Stage', 'It Is For', 'Sam’s Goals'],
          rows: [
            [
              'Learn, days 1 to 30',
              'The people, product and customers',
              'Meet everyone on the squad one to one. Sit in on five customer interviews. Ship one small fix to learn how we release',
            ],
            [
              'Contribute, days 31 to 60',
              'One piece of work, end to end',
              'Redesign the reorder flow with Priya. Run a first usability test. Join the design critique rota',
            ],
            [
              'Lead, days 61 to 90',
              'A plan of their own',
              'Pitch a discovery bet for next quarter. Mentor the new design intern. Share what I’ve learned at the all-hands',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'Don’t skip “ship one small fix”. Changing a typo in week one teaches somebody more about how your team works than a day of slides, and they go home having done something.',
        },
      ],
    },
    { id: 'open-the-template', title: 'Open the 30-60-90 Day Plan', blocks: [{ kind: 'try' }] },
    {
      id: 'write-it',
      title: 'Write It in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Draft it before they start',
              body: 'Begin at day 90. What would make you say “I’m so glad we hired them”? Work backwards from there: what would they need to have done by day 60, and know by day 30?',
            },
            {
              title: 'Rewrite it with them in week one',
              body: 'Show them the draft and ask what they would change. Leave a gap or two for them to fill. A plan done to somebody is a list of tests. A plan done with them is a promise in both directions.',
            },
            {
              title: 'Give them a buddy',
              body: 'Someone who isn’t you, for the questions they think are too silly to ask you. Put “coffee with my buddy” on the plan for day one, so it isn’t left to luck.',
            },
            {
              title: 'Put names and dates on it',
              body: `If Tom has to set up their access, that is Tom’s job on the plan, not a hope. You can assign an action to a teammate right on the board, and email them about it ([Assigned Actions](${ACTIONS})).`,
            },
          ],
        },
      ],
    },
    {
      id: 'check-ins',
      title: 'What to Say at Each Check-In',
      blocks: [
        {
          kind: 'table',
          head: ['When', 'Ask', 'Listen For'],
          rows: [
            [
              'End of week one',
              '“What surprised you?”',
              'Things you stopped noticing years ago. Write them down',
            ],
            [
              'Day 30',
              '“What still doesn’t make sense?”',
              'Gaps in your handbook, not gaps in them',
            ],
            [
              'Day 60',
              '“What is getting in your way?”',
              'Permission they think they need and don’t',
            ],
            ['Day 90', '“What would you change if you ran this team?”', 'The next quarter’s plan'],
          ],
        },
        {
          kind: 'p',
          text: 'Tell them how they’re doing at every one, out loud and in plain words. If something isn’t working, day 30 is a kind time to say so and day 89 is not. If it’s going well, say that too. They are still wondering.',
        },
      ],
    },
    {
      id: 'write-the-handbook-once',
      title: 'Put the Learning in One Place',
      blocks: [
        {
          kind: 'p',
          text: `The plan says what to learn. It shouldn’t also be where the learning lives, or you’ll write it all again for the next person. Keep that in a handbook: the [Onboarding Handbook](${HANDBOOK}) covers the first day, the first week, who to ask and how you work.`,
        },
        {
          kind: 'list',
          items: [
            `Mark the few pages everyone must know as Required Reading, and each person confirms they have read them ([Required Reading](${READING})).`,
            `For the parts that matter most, such as security or safety, turn the pages into a short course with questions ([Courses](${COURSES})).`,
            `See what new people asked that your pages couldn’t answer, and write those next ([Questions Nobody Could Answer](${UNANSWERED})).`,
          ],
        },
        {
          kind: 'p',
          text: 'Better still, make fixing the handbook a goal for their first 30 days. They are the only person on the team who can still see what is missing.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How many goals should each stage have?',
      answer:
        'Three or four. If you have ten, you have written a job description. Pick the ones that would worry you if they hadn’t happened.',
    },
    {
      question: 'Can I use one for a job interview?',
      answer:
        'Yes, and it goes down well. Keep it to one page, say what you would need to learn before changing anything, and mark your guesses as guesses.',
    },
    {
      question: 'Does it work for somebody moving teams inside the company?',
      answer:
        'It does, and they are the people most often left without one. Shorten the first stage, but don’t drop it. Knowing the company isn’t the same as knowing the team.',
    },
    {
      question: 'Is the template free?',
      answer: `Yes. It opens without signing in, with an example you can clear in one press. A free account saves it, so you and your new starter can both work on it ([Templates](${TEMPLATES})).`,
    },
  ],
  try: {
    title: 'Open the 30-60-90 Day Plan',
    body: 'Three stages of goals and the check-ins under them, with an example. No sign-up needed to start.',
    action: 'Use This Template',
    href: PLAN,
    app: 'livediagram',
    name: '30-60-90 Day Plan',
    hint: 'Learn, Contribute and Lead, with four check-ins to tick off.',
  },
  related: ['ai-knowledge-base', 'virtual-office-remote-teams', 'raci-matrix'],
};
