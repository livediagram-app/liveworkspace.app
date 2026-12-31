import type { BlogArticle } from '../types';

// Checked against main: Ask (answers only from the Knowledgebase's pages, numbered citations, the trust line, Found but
// Not Used, Knowledge Gaps), Owners and Verifying, Pages That Disagree, Questions Nobody Could Answer and Connecting an
// Agent. Ask needs an account and spends AI credits, and is said to. No accuracy figure is claimed.

const ASK = 'https://www.liveknowledge.app/help/knowledgebase/ask/';
const VERIFYING = 'https://www.liveknowledge.app/help/knowledgebase/owners-and-verifying/';
const DISAGREE = 'https://www.liveknowledge.app/help/knowledgebase/pages-that-disagree/';
const UNANSWERED =
  'https://www.liveknowledge.app/help/knowledgebase/questions-nobody-could-answer/';
const AGENTS = 'https://www.liveknowledge.app/help/knowledgebase/connecting-an-agent/';
const REVIEW = 'https://www.liveknowledge.app/help/knowledgebase/review-due-and-the-review-period/';
const HANDBOOK = 'https://www.liveknowledge.app/new?template=onboarding-handbook';

export const aiKnowledgeBase: BlogArticle = {
  slug: 'ai-knowledge-base',
  title: 'Build a Team Knowledge Base AI Can Answer From',
  searchTerm: 'ai knowledge base',
  description:
    'AI answers are only as good as the pages behind them. How to write, own and verify pages so your team gets answers with sources, and honest gaps.',
  lede: 'The AI is the easy part. Here is how to give it pages worth answering from.',
  summary:
    'How to write, own and verify pages, so AI answers your team with sources and not guesses.',
  apps: ['liveknowledge'],
  topic: 'knowledge',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'liveknowledge',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'handbook.webp',
    alt: 'A team handbook in liveknowledge, with its contents, a first-day checklist and a Page Health score that says it has never been verified.',
    tint: 'liveknowledge',
    prompt: 'What do I need to do before my first day?',
  },
  answer: `An AI knowledge base is a set of pages your team keeps, with an AI that answers questions from them and shows its sources. To build a good one, write one page per question, give each page an owner who verifies it, and remove pages that disagree. In liveknowledge, Ask answers only from your own pages, cites each claim, and says so when the pages don’t cover something ([Ask](${ASK})).`,
  sections: [
    {
      id: 'why-they-fail',
      title: 'Why AI Gets Your Own Company Wrong',
      blocks: [
        {
          kind: 'p',
          text: 'Somebody connects a chatbot to the shared drive. A new starter asks how much holiday they get. It says 23 days, very politely. The answer is 25, and has been since the policy changed two years ago, but both versions were in the drive and nothing said which was real.',
        },
        {
          kind: 'p',
          text: 'The AI did its job. It read what you gave it. That is the whole lesson: you don’t fix answers by changing the AI, you fix them by changing the pages. The good news is that the same work helps the humans.',
        },
      ],
    },
    {
      id: 'write-pages',
      title: 'Write Pages That Can Be Answered From',
      blocks: [
        {
          kind: 'list',
          items: [
            'One question to a page. “Expenses” is a page. “Finance” is a folder.',
            'Put the answer first. “You can claim up to £40 a night for food” and then the exceptions, not the history of the policy and then the number.',
            'Use the words people ask with. If everyone says “holiday”, don’t only write “annual leave”.',
            'Say who and when. “The team lead approves it within two days” can be answered from. “It should be approved promptly” can’t.',
            'Write down the thing everybody knows. It is the first thing a new person asks, and it is written nowhere.',
          ],
        },
        {
          kind: 'table',
          head: ['Hard to Answer From', 'Easy to Answer From'],
          rows: [
            ['“Deploys happen regularly”', '“We deploy every Tuesday and Thursday at 10:00”'],
            [
              '“Speak to the usual person about access”',
              '“Ask Priya for access. If she’s away, ask Sam”',
            ],
            ['“See the attached spreadsheet”', 'The four numbers people open the spreadsheet for'],
          ],
        },
      ],
    },
    {
      id: 'build-it',
      title: 'Build It in a Week',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Monday: collect the questions',
              body: 'Search your team chat for “does anyone know” and “where do I find”. Twenty questions is plenty. That is your list of pages, written by the people who need them.',
            },
            {
              title: 'Tuesday and Wednesday: write the answers',
              body: 'Half a page each. Share them out so everyone writes the two or three they get asked about most. Rough and right beats polished and pending.',
            },
            {
              title: 'Thursday: give each page an owner',
              body: `The owner reads the page and presses Verify. The page then carries a tick, who vouched for it, and the day it needs another look ([Owners and Verifying a Page](${VERIFYING})).`,
            },
            {
              title: 'Friday: ask it your twenty questions',
              body: `Open Ask and type each one the way it was first asked. Read the sources, not just the answers. Every wrong or missing answer points at a page to fix ([Ask](${ASK})).`,
            },
          ],
        },
      ],
    },
    { id: 'open-the-template', title: 'Start From a Handbook', blocks: [{ kind: 'try' }] },
    {
      id: 'what-good-looks-like',
      title: 'What a Trustworthy Answer Looks Like',
      blocks: [
        {
          kind: 'p',
          text: 'Whatever tool you use, look for these four. Without them you can’t tell a good answer from a confident one.',
        },
        {
          kind: 'list',
          items: [
            'Sources on every claim. In Ask, each one ends in a number you can press to see the exact passage.',
            'How far to trust it. Ask says how much of an answer rests on checked pages, such as “Answered From 2 Verified Pages”.',
            'What it ignored. A passage set aside because its page is out of date is shown as Found but Not Used, so you can fix the old page.',
            'The nerve to say “I don’t know”. When your pages don’t cover something, Ask says so and shows a Knowledge Gap instead of filling in the blank.',
          ],
        },
      ],
    },
    {
      id: 'keep-it-right',
      title: 'Keep It Right for Fifteen Minutes a Week',
      blocks: [
        {
          kind: 'p',
          text: `Knowledge goes off quietly, so give one person a short weekly round. Open Insights and work down what needs attention: questions nobody could answer, which are your next pages to write ([Questions Nobody Could Answer](${UNANSWERED})); pages that contradict each other, where you say which one is right ([Pages That Disagree](${DISAGREE})); and pages whose review has come due ([Review Due](${REVIEW})).`,
        },
        {
          kind: 'p',
          text: `Once the pages are good, let more things read them. Connect Claude or a coding agent and it can search the same pages, see how far to trust each one, and suggest edits for a person to accept ([Connecting an Agent](${AGENTS})). “How do we name branches?” then has one answer, for people and agents alike.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How many pages do I need before AI is useful?',
      answer:
        'About twenty, if they are the right twenty. A small set that answers what people really ask beats a thousand pages nobody has checked.',
    },
    {
      question: 'Does Ask use the internet or its own knowledge?',
      answer: `No. It answers only from the pages of the Knowledgebase you are in, and cites each claim. It doesn’t read the web or your other Knowledgebases ([Ask](${ASK})).`,
    },
    {
      question: 'Is it free?',
      answer:
        'Writing and searching pages is free, and you can start without an account. Ask needs you to be signed in and uses your monthly AI credits, or a Claude or OpenAI key you add.',
    },
    {
      question: 'What should we keep out of it?',
      answer:
        'Passwords and keys, always. Also anything about one person, such as pay or health. If you would not pin it to the kitchen wall, it doesn’t belong in the team’s handbook.',
    },
  ],
  try: {
    title: 'Open the Onboarding Handbook',
    body: 'A first page with the questions new people ask, ready for your answers. No sign-up needed to start.',
    action: 'Use This Template',
    href: HANDBOOK,
    app: 'liveknowledge',
    name: 'Onboarding Handbook',
    hint: 'First day, first week, who to ask and how you work.',
  },
  related: ['move-from-confluence', 'claude-architecture-diagram', '30-60-90-day-plan'],
};
