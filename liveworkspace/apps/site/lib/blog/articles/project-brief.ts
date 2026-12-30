import type { BlogArticle } from '../types';

// Checked against main: the Project Brief template (livedocuments' `article` kind: its sections, goals table and
// footnote), comments, Request Approval, Send to Plan and the Project Planner template in liveplanner.

const TEMPLATE = 'https://www.livedocuments.app/new?template=article';
const PLANNER = 'https://www.liveplanner.app/new?template=project-planner';
const ARTICLES = 'https://www.livedocuments.app/help/pages/articles/';
const APPROVAL = '/help/collaboration/sharing/request-approval/';
const COMMENTS = '/help/collaboration/comments/';
const SEND = '/help/collaboration/send-to-plan/';

export const projectBrief: BlogArticle = {
  slug: 'project-brief',
  title: 'How to Write a One-Page Project Brief',
  searchTerm: 'project brief template',
  description:
    'Write a one-page project brief people read: why now, goals with numbers, what is out of scope and who decides. With a real example and a free template.',
  lede: 'Half an hour of writing now, or a month of “I thought we were also doing…”',
  summary: 'Why now, what success looks like, and what you are not doing.',
  apps: ['livedocuments', 'liveplanner'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livedocuments',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'project-brief.webp',
    alt: 'A project brief for self-serve returns, with a summary, why now, and a table of goals showing how each will be measured and by when.',
    tint: 'livedocuments',
  },
  answer:
    'A project brief is one page that says what you are doing, why now, how you will know it worked, what you are leaving out and who decides. Write the summary last and put it first. Give every goal a number and a date. Then ask the people who could stop the project to agree to it before anyone starts. If it needs a second page, it is probably two projects.',
  sections: [
    {
      id: 'what-it-is-for',
      title: 'What a Brief Is For',
      blocks: [
        {
          kind: 'p',
          text: 'A brief is not a plan, and it isn’t a contract. It is a way to find out that you disagree while it is still cheap. Two people can nod along to “let customers return things themselves” for six weeks before one learns the other meant exchanges as well.',
        },
        {
          kind: 'p',
          text: 'So write it for the person who will misunderstand it. Not your closest colleague, who already knows. Someone in another team, reading on a phone, between meetings.',
        },
      ],
    },
    {
      id: 'the-sections',
      title: 'Six Parts That Fit on a Page',
      blocks: [
        {
          kind: 'table',
          head: ['Part', 'What to write', 'From the example'],
          rows: [
            [
              'Summary',
              'The whole thing in two sentences',
              'Customers start a return themselves, and support emails fall by a quarter',
            ],
            [
              'Why now',
              'What it costs to leave it alone',
              'One support email in four is about a return',
            ],
            [
              'Goals',
              'A measure and a date for each',
              '80% of returns start on the order page by 30 June',
            ],
            [
              'Plan',
              'Three or four steps, no more',
              'Talk to five customers, build, pilot, open to all',
            ],
            [
              'Not in scope',
              'What people will assume, and shouldn’t',
              'Exchanges for a different size',
            ],
            ['Open questions', 'What you don’t know yet', 'Who signs off the refund rules?'],
          ],
        },
        {
          kind: 'p',
          text: 'If you only have ten minutes, write Goals and Not in Scope. Those two prevent most of the arguments. Everything else can be asked about.',
        },
      ],
    },
    { id: 'template', title: 'Start From a Real One', blocks: [{ kind: 'try' }] },
    {
      id: 'write-it',
      title: 'Write It in 30 Minutes',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Why now, with one number',
              minutes: 5,
              body: 'Find the figure that made someone care. If you can’t find one, say so in Open Questions and make finding it the first step.',
            },
            {
              title: 'Goals you could fail',
              minutes: 10,
              body: 'Three at most. “Improve returns” can’t fail, so it can’t succeed. “Refunded in two days, down from five” can do both.',
            },
            {
              title: 'What you are not doing',
              minutes: 5,
              body: 'List the things a reasonable person would expect. This section should cause at least one “oh, I thought…”. That is it working.',
            },
            {
              title: 'The plan, roughly',
              minutes: 5,
              body: 'Enough to see the shape and the first step. The detail belongs on a board, where it can change every day without anyone rewriting a document.',
            },
            {
              title: 'The summary, last',
              minutes: 5,
              body: 'Now that you know what you are saying, say it in two sentences and put it at the top. Many people will read only this.',
            },
          ],
        },
        {
          kind: 'p',
          text: `Then cut. The template opens as a document you type straight into, with its tables already there ([Articles](${ARTICLES})). When yours runs on to a second page, look at the plan first. It is nearly always the plan.`,
        },
      ],
    },
    {
      id: 'get-agreement',
      title: 'Get a Real Yes',
      blocks: [
        {
          kind: 'p',
          text: `Silence isn’t agreement. Send it to three or four people and ask each for something specific: “Is anything missing from Not in Scope?” They can comment on the exact words they mean ([Comments](${COMMENTS})). Give it two days, then settle what is left in a fifteen-minute call.`,
        },
        {
          kind: 'p',
          text: `Then ask whoever pays for it, and whoever could block it, to approve it. Their answers stay on the document, and you can keep a snapshot of exactly what they agreed to ([Request approval](${APPROVAL})). You will be glad of that in month two.`,
        },
      ],
    },
    {
      id: 'then-plan',
      title: 'Turn It Into Work',
      blocks: [
        {
          kind: 'p',
          text: `Once it is agreed, the brief stops being a to-do list and becomes the thing you check against. Send its steps to a board as cards ([Send to plan](${SEND})), or start from a [project plan](${PLANNER}) with a roadmap, a backlog and a sprint board already in place.`,
        },
        {
          kind: 'p',
          text: 'Put a link to the brief at the top of the board, and open it again whenever someone says “while we’re in there”. If the goals change, change the brief and tell people. If only the plan changes, leave the brief alone. It told you where you were going, not which road.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'What is the difference between a project brief and a project plan?',
      answer:
        'The brief says what and why, and hardly changes. The plan says who and when, and changes every week. Keep them apart, and link one to the other.',
    },
    {
      question: 'Who should write it?',
      answer:
        'Whoever will be asked how the project is going. They can take help with the numbers, but if somebody else writes it they will spend the project explaining a document they don’t believe in.',
    },
    {
      question: 'How long should it be?',
      answer:
        'One page. For something large, keep the page and link to the research, the designs and the costs. People who want the detail will follow the links.',
    },
    {
      question: 'What if I don’t know the answers yet?',
      answer:
        'Write the brief anyway and put what you don’t know under Open Questions, each with a name beside it. A brief with honest gaps is more use than one that hides them.',
    },
  ],
  try: {
    title: 'Open the Project Brief',
    body: 'A finished one-page brief about customer returns. Keep the headings and write your project over it.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livedocuments',
    name: 'Project Brief',
    hint: 'No sign-up needed to start.',
  },
  related: ['okrs', 'raci-matrix', 'gantt-chart'],
};
