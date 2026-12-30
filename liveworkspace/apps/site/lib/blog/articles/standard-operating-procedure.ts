import type { BlogArticle } from '../types';

// Checked against main: the Standard Operating Procedure template (added with this guide), owners and verifying,
// Required Reading, version history, comments and Describe Structure's AI credits.

const TEMPLATE = 'https://www.liveknowledge.app/new?template=standard-operating-procedure';
const VERIFY = 'https://www.liveknowledge.app/help/knowledgebase/owners-and-verifying/';
const REQUIRED = 'https://www.liveknowledge.app/help/knowledgebase/required-reading/';
const HISTORY = 'https://www.liveknowledge.app/help/knowledgebase/version-history/';
const COMMENTS = '/help/collaboration/comments/';
const WRITING = 'https://www.liveknowledge.app/help/knowledgebase/writing-on-a-page/';

export const standardOperatingProcedure: BlogArticle = {
  slug: 'standard-operating-procedure',
  title: 'How to Write a Standard Operating Procedure',
  searchTerm: 'sop template',
  description:
    'Write an SOP someone can follow on their first day: what goes in it, how to test it, and how to stop it going out of date. With an example and free template.',
  lede: 'If one person’s holiday stops a job getting done, that job needs a page.',
  summary: 'Write the job down once, test it on someone new, and keep it true.',
  apps: ['liveknowledge'],
  topic: 'knowledge',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'liveknowledge',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'sop.webp',
    alt: 'A standard operating procedure for refunding a customer order, with its purpose, when to use it and a table of who does what.',
    tint: 'liveknowledge',
  },
  answer:
    'A standard operating procedure says when to do a job, who does it, the steps in order, and what to do when a step goes wrong. Write it while you do the job, not from memory. Keep each step to one action. Then hand it to someone who has never done it and watch without helping: every question they ask is a line you need to add.',
  sections: [
    {
      id: 'which-jobs',
      title: 'Which Jobs Need One?',
      blocks: [
        {
          kind: 'p',
          text: 'Not all of them. A folder of forty procedures nobody reads is worse than three that people trust. Write one when at least two of these are true:',
        },
        {
          kind: 'list',
          items: [
            'It happens every week, or it is rare and frightening.',
            'Getting it wrong costs money, trust or somebody’s evening.',
            'Only one person knows how.',
            'New starters always ask about it.',
          ],
        },
        {
          kind: 'p',
          text: 'Refunding a customer passes easily. Ordering milk does not. If a job changes shape every time, write a short list of principles instead: a procedure for something unpredictable is only a story about last time.',
        },
      ],
    },
    {
      id: 'what-goes-in',
      title: 'What Goes in It',
      blocks: [
        {
          kind: 'table',
          head: ['Section', 'What to write', 'From the example'],
          rows: [
            ['Purpose', 'Why it is done this way', 'Nobody waits, and nobody is refunded twice'],
            [
              'When to use it',
              'What sets it off, and when not to',
              'A return within 30 days. Not an exchange',
            ],
            ['Who does what', 'Roles, not names', 'Team lead approves anything over £100'],
            [
              'Before you start',
              'What to have to hand',
              'The order number, and a photo if it is damaged',
            ],
            ['Steps', 'One action each, in order', 'Find the order by its number'],
            [
              'If something goes wrong',
              'What you see, then what to do',
              'The refund button is greyed out',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'The last row is the one people leave out and the one people need. Nobody opens a procedure when everything is going well.',
        },
      ],
    },
    { id: 'template', title: 'Start From a Finished One', blocks: [{ kind: 'try' }] },
    {
      id: 'write-it',
      title: 'Write It While You Do It',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Do the job with the page open',
              minutes: 30,
              body: 'Type each thing as you do it. Memory skips the steps your hands do on their own, and those are the ones a new person trips over.',
            },
            {
              title: 'Cut every step to one action',
              minutes: 15,
              body: 'Start with a verb. “Find the order by its number” is a step. “Review the order and process as appropriate” is a shrug.',
            },
            {
              title: 'Say how you know it is finished',
              minutes: 5,
              body: 'One line: “You are done when the order reads Refunded and the reply is sent.” It stops the job being nearly done.',
            },
            {
              title: 'Watch someone else follow it',
              minutes: 20,
              body: 'Pick someone who has never done it and sit on your hands. Don’t explain. Write down where they stop, and fix those lines.',
            },
          ],
        },
        {
          kind: 'p',
          text: `Staring at an empty page? Describe Structure drafts headings from a few words about what the page is for, using one AI credit, and you fill them in ([Writing on a page](${WRITING})). Let it suggest the shape. The steps have to come from whoever does the job.`,
        },
      ],
    },
    {
      id: 'keep-it-true',
      title: 'Keep It True',
      blocks: [
        {
          kind: 'p',
          text: 'A wrong procedure is more dangerous than none, because people follow it with confidence. Four small habits stop that:',
        },
        {
          kind: 'list',
          items: [
            `Give the page an owner and verify it. It shows who vouched for it and when, and turns amber when a review is due ([Owners and verifying](${VERIFY})).`,
            `Let anyone point at a mistake. The person who finds it is rarely the owner, so ask people to comment on the exact line that let them down ([Comments](${COMMENTS})).`,
            `When a change matters, ask people to confirm they have read it. You can see who hasn’t yet ([Required reading](${REQUIRED})).`,
            `Keep the old versions. If someone asks what the rule was in March, you can look ([Version history](${HISTORY})).`,
          ],
        },
        {
          kind: 'p',
          text: 'And delete the ones you no longer use. Every dead page makes people trust the live ones a little less.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How long should an SOP be?',
      answer:
        'Short enough to follow while doing the job. Five to ten steps on one page suits most. If you reach twenty, you have probably got two procedures.',
    },
    {
      question: 'What is the difference between an SOP and a process map?',
      answer:
        'A process map shows how work moves between people, and where it waits. An SOP tells one person how to do their part. Map the process first if several teams are involved, then write a procedure for the tricky boxes.',
    },
    {
      question: 'Should I add screenshots?',
      answer:
        'One or two, where words fail. Screens change more often than steps, so a page with fifteen pictures is out of date by spring. Name the button instead.',
    },
    {
      question: 'Who should write it?',
      answer:
        'Whoever does the job most often, with someone newer checking it. A manager writing it alone tends to describe how the job was meant to be done.',
    },
  ],
  try: {
    title: 'Open the SOP Template',
    body: 'A complete procedure for refunding an order. Keep the headings and write your own job over it.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'liveknowledge',
    name: 'Standard Operating Procedure',
    hint: 'No sign-up needed to start.',
  },
  related: ['training-course', 'process-map', 'move-wiki-from-notion'],
};
