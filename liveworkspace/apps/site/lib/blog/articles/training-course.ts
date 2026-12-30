import type { BlogArticle } from '../types';

// Checked against main: courses in liveknowledge (docs in knowledgebase/courses, building-a-course,
// course-question-styles, assigning-a-course and taking-a-course). No certificates or SCORM are claimed.

const TEMPLATE = 'https://www.liveknowledge.app/new?template=onboarding-handbook';
const BUILD = 'https://www.liveknowledge.app/help/knowledgebase/building-a-course/';
const STYLES = 'https://www.liveknowledge.app/help/knowledgebase/course-question-styles/';
const ASSIGN = 'https://www.liveknowledge.app/help/knowledgebase/assigning-a-course/';
const AI = 'https://www.liveknowledge.app/help/knowledgebase/ai-settings/';

export const trainingCourse: BlogArticle = {
  slug: 'training-course',
  title: 'How to Build a Short Training Course for Your Team',
  searchTerm: 'create employee training course',
  description:
    'Turn pages your team already has into a 20-minute course: what to include, questions that test understanding, and how to see who has finished it.',
  lede: 'You have already written most of it. It just isn’t in an order anyone can learn from.',
  summary: 'Pick the pages, ask a few good questions, and see who has finished.',
  apps: ['liveknowledge'],
  topic: 'knowledge',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'liveknowledge',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'training-course.webp',
    alt: 'A course being built in liveknowledge, with its pages listed on the left, the page to read in the middle and its questions on the right.',
    tint: 'liveknowledge',
  },
  answer: `Decide what people should be able to do afterwards, then pick the three to five pages that teach it. Put them in order, add two or three questions to each that ask people to use what they read, and set a pass mark. In liveknowledge a course is made from the pages you already have, so when a page changes, so does the course ([Building a course](${BUILD})).`,
  sections: [
    {
      id: 'one-outcome',
      title: 'Start With What They Will Be Able to Do',
      blocks: [
        {
          kind: 'p',
          text: '“Understand our refund policy” is not something you can see. “Refund an order correctly without asking anyone” is. Write that sentence first, and let it throw out everything that doesn’t help.',
        },
        {
          kind: 'p',
          text: 'It should also tell you whether you need a course at all. Sometimes you need a checklist, or a clearer page, or to fix the thing that people keep getting wrong. A course is worth making when:',
        },
        {
          kind: 'list',
          items: [
            'several people need the same knowledge, again and again, such as every new starter;',
            'getting it wrong has a cost, such as with safety, money or people’s data;',
            'you need to know that people have understood it, not only that it was sent.',
          ],
        },
      ],
    },
    {
      id: 'choose-the-pages',
      title: 'Choose Three to Five Pages',
      blocks: [
        {
          kind: 'p',
          text: 'Aim for twenty minutes. That fits before lunch, and people will finish it. For a new starter in customer support, it might be this:',
        },
        {
          kind: 'table',
          head: ['Page', 'What it teaches', 'How you check it'],
          rows: [
            [
              'How we talk to customers',
              'Tone, and what we never say',
              'Scenario: which reply would you send?',
            ],
            ['Refund a customer order', 'The steps, in order', 'Put in Order: the five steps'],
            [
              'When to ask for help',
              'What needs a team lead',
              'Multiple Choice: which of these do you pass on?',
            ],
            [
              'Your first real refund',
              'Doing it with someone beside you',
              'Sign-off from a colleague',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'Read each page as if it were your first day. You will spot a missing step in at least one. Fix the page rather than explaining it in the course, because then everyone gets the better version.',
        },
      ],
    },
    { id: 'template', title: 'Start With a Page to Teach From', blocks: [{ kind: 'try' }] },
    {
      id: 'build-it',
      title: 'Build It in an Hour',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Make the course',
              minutes: 5,
              body: `Open Courses at the foot of your Knowledgebase and press New Course. Give it a name, a due date if it needs one and a pass mark, which starts at 80% ([Building a course](${BUILD})). If your Knowledgebase is kept only in your browser, sync it first.`,
            },
            {
              title: 'Tick the pages, in reading order',
              minutes: 5,
              body: 'The order you tick them is the order people read them. It starts as a draft that only Editors can see.',
            },
            {
              title: 'Write two or three questions a page',
              minutes: 30,
              body: `Write your own, or press Draft for Me and AI suggests up to three from the page. A suggestion isn’t in the course until you add it, so read each one as strictly as you would a colleague’s. It uses your AI credits, or your own key ([AI settings](${AI})).`,
            },
            {
              title: 'Take it yourself',
              minutes: 15,
              body: 'Preview as a Learner shows what they will see and saves nothing. Then ask one new person to try it, and time them.',
            },
            {
              title: 'Open it to learners',
              minutes: 5,
              body: 'Everyone it is for gets a note in their Inbox with a button to start.',
            },
          ],
        },
      ],
    },
    {
      id: 'good-questions',
      title: 'Ask Questions Worth Answering',
      blocks: [
        {
          kind: 'p',
          text: 'A bad question checks whether someone can find a sentence. “What is our refund limit? A) £50 B) £100” teaches people to skim. A better one puts them in the job: “A customer wants £140 back and is in a hurry. What do you do first?”',
        },
        {
          kind: 'list',
          items: [
            'Use wrong answers that people really give. If one is silly, you have a two-way guess.',
            'Always fill in Why. People learn most from the line that appears after they answer.',
            `Vary the kind. There are ten, from matching pairs to putting steps in order to spotting the right passage on the page ([Question styles](${STYLES})).`,
            'For anything done with your hands, use a Sign-off. Someone they work with confirms they did it for real, which no quiz can tell you.',
          ],
        },
        {
          kind: 'p',
          text: 'And don’t make it a trap. People can try a question again, and they should. The aim is that they know it by the end, not that you catch them out in the middle.',
        },
      ],
    },
    {
      id: 'follow-up',
      title: 'See Who Has Finished, and What Tripped Them Up',
      blocks: [
        {
          kind: 'p',
          text: `Choose who a course is for: everyone in the team, the whole organisation, or people you pick. You can see who has started and who has passed, and remind everyone who hasn’t yet, at most once a day ([Assigning a course](${ASSIGN})).`,
        },
        {
          kind: 'p',
          text: 'The most useful thing in the results isn’t the names, though. It is the question half of them got wrong. That is rarely half a team being careless. It is usually a page that isn’t clear, and now you know which paragraph to fix.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How long should a training course be?',
      answer:
        'About twenty minutes, or three to five pages. If you have two hours of material, make several short courses and give people a week between them.',
    },
    {
      question: 'What happens when a page changes?',
      answer:
        'The course shows the new version, because it links to the page rather than copying it. Check your questions still match whenever you change a page that is in a course.',
    },
    {
      question: 'Can I use it for compliance training?',
      answer:
        'You can use it to show that people read a policy, answered questions on it and passed by a date. If a regulator or insurer expects a certificate from an accredited provider, you will still need that provider.',
    },
    {
      question: 'Can I give it to just one new starter?',
      answer: `Yes. Choose Chosen People and tick their name. Only the people a course is for are asked to take it and counted in its progress ([Assigning a course](${ASSIGN})).`,
    },
  ],
  try: {
    title: 'Open the Onboarding Handbook',
    body: 'A handbook for someone’s first month. Make it yours, then turn its pages into your first course.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'liveknowledge',
    name: 'Onboarding Handbook',
    hint: 'No sign-up needed to start.',
  },
  related: ['standard-operating-procedure', '30-60-90-day-plan', 'ai-knowledge-base'],
};
