import type { BlogArticle } from '../types';

// Checked against main: Publish Roadmap (what shows, what never does, one vote per browser per card, Suggest an Idea,
// Unpublish and its new link), that it comes with Pro, forms, Sort Cards by Votes and the `feedback-board` template.
// The still is the team's own board, not the public page, and its alt text says so.

const ROADMAP = 'https://www.liveplanner.app/help/plan/public-roadmap/';
const FORMS = 'https://www.liveplanner.app/help/plan/forms/';
const AUTOMATIONS = 'https://www.liveplanner.app/help/plan/automations/';
const FEEDBACK = 'https://www.liveplanner.app/new?template=feedback-board';

export const publicRoadmap: BlogArticle = {
  slug: 'public-roadmap',
  title: 'How to Publish a Public Roadmap People Can Vote On',
  searchTerm: 'public roadmap tool',
  description:
    'Share a public roadmap that updates itself and takes votes and ideas without an account. What to show, what to hide, and how to say no kindly.',
  lede: 'Show people what is coming, let them vote, and never promise a date you can’t keep.',
  summary: 'What to show, what to keep private, and how to say no without losing the customer.',
  apps: ['liveplanner'],
  topic: 'planning',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'liveplanner',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'feedback-board.webp',
    alt: 'A team’s own feedback board in liveplanner: ideas with their vote counts in columns for New, Under Review, Planned and Not Planned.',
    tint: 'liveplanner',
  },
  answer: `Keep your ideas on a board with a few plain columns, such as Planned, In Progress and Shipped, and publish only those columns as a public page. In liveplanner, Publish Roadmap turns a board into a live link that anyone can open, vote on and suggest ideas through, with no account needed. People, comments and private columns never show ([Publish a Roadmap](${ROADMAP})). Publishing one comes with Pro.`,
  sections: [
    {
      id: 'should-you',
      title: 'Should Your Roadmap Be Public?',
      blocks: [
        {
          kind: 'p',
          text: 'For most small products, yes. It answers “are you ever going to…?” before it becomes an email. It shows a new customer that somebody is home. And it tells you what people want in numbers, not in the order they shouted.',
        },
        {
          kind: 'p',
          text: 'The usual worry is competitors. They can guess that you’re going to add dark mode. What they can’t copy from a list is why, how well, or how you treat the person who asked for it. If something really is a secret, leave it off.',
        },
        {
          kind: 'p',
          text: 'Do wait if you can’t keep it up. A public roadmap that last moved in spring says something about your product, and it isn’t what you want said.',
        },
      ],
    },
    {
      id: 'what-to-show',
      title: 'What to Show, and What to Keep Back',
      blocks: [
        {
          kind: 'table',
          head: ['Show', 'Keep Private'],
          rows: [
            ['What the change does for people', 'How you will build it'],
            ['Planned, In Progress, Shipped', 'New ideas, until you have read them'],
            ['A rough order', 'Exact dates, unless you’d bet on them'],
            ['Who can vote and how to suggest', 'Which customer asked, and what they pay'],
          ],
        },
        {
          kind: 'p',
          text: `Some of this is done for you. A published roadmap never shows who a card is assigned to, comments, priorities, estimates or your own custom fields. Columns that sound like triage, such as Under Review or Backlog, start hidden ([Publish a Roadmap](${ROADMAP})). Card titles do show, so read them as a stranger would. “Fix Dave’s mess in billing” is a fine note to yourself and a poor announcement.`,
        },
      ],
    },
    {
      id: 'open-the-template',
      title: 'Open the Feedback Board Template',
      blocks: [{ kind: 'try' }],
    },
    {
      id: 'publish-it',
      title: 'Publish It in Five Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Set up the board',
              body: 'Start from the Feedback Board template or a Roadmap board. Add ten to fifteen cards, and keep a Shipped column with a few in it, so that the page opens with proof and not promises.',
            },
            {
              title: 'Rewrite the titles',
              body: 'Start with what people will be able to do: “See your calendar in Outlook”, not “OAuth for MS Graph”. Add one line of description to each.',
            },
            {
              title: 'Open Publish Roadmap',
              body: 'It is in Tools, for the plan’s owner and team, on a plan saved to the server. Pick the board, then the columns, card types and fields to show. The preview beside them is what visitors will see.',
            },
            {
              title: 'Turn on votes and suggestions',
              body: `Voting gives each card a button, with one vote per browser. For ideas, pick a form or press Create a Suggestion Form. New ideas land in a column the page doesn’t show, so nothing appears until you move it ([Forms](${FORMS})).`,
            },
            {
              title: 'Publish, and put the link where people ask',
              body: 'Your app’s help menu, your support team’s saved replies, the foot of your release notes. A roadmap nobody can find collects no votes.',
            },
          ],
        },
      ],
    },
    {
      id: 'read-the-votes',
      title: 'Read the Votes Without Obeying Them',
      blocks: [
        {
          kind: 'p',
          text: `Votes land on the card beside your team’s own, and you can sort the board by them so the most wanted come first ([Publish a Roadmap](${ROADMAP})). They are a good question and a bad answer. Forty votes for dark mode tell you people care. They don’t tell you that three big customers will leave without two-factor sign-in, which has eighteen.`,
        },
        {
          kind: 'list',
          items: [
            'Look at what is climbing, not only what is top. The oldest ideas have had longest to collect votes.',
            'Ask five voters why. “Dark mode” often turns out to be “I use this at night and it hurts”.',
            'Merge the copies. Six ways to say “calendar” split the vote six ways.',
          ],
        },
      ],
    },
    {
      id: 'say-no',
      title: 'Say No, and Say When It Ships',
      blocks: [
        {
          kind: 'p',
          text: 'Have a Not Planned column and use it. People take a clear no better than a two-year maybe. Give a reason in one line, as the template’s example does: “We will link to the call tools teams already use instead.” Whether you show that column is up to you, and showing it saves a lot of asking.',
        },
        {
          kind: 'p',
          text: `Then close the loop. When something ships, move the card and tell the people who asked. If your form takes an email address, a rule can write to them when their card reaches Shipped ([Automations](${AUTOMATIONS})). “You asked, it’s live” is the best email you will send all month.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Is it free?',
      answer: `The board, the forms and the Feedback Board template are free. Publishing a board as a public roadmap comes with Pro. Visitors never pay and never need an account, and votes aren’t limited by your plan ([Plans](${ROADMAP})).`,
    },
    {
      question: 'Should I put dates on it?',
      answer:
        'Use Now, Next and Later, or Planned and In Progress. A date on a public page is read as a promise, even with “estimated” written beside it.',
    },
    {
      question: 'Can people vote more than once?',
      answer:
        'Each browser gets one vote per card, and can take it back. Someone determined could use a second browser, so treat votes as a guide and not an election.',
    },
    {
      question: 'Can I take it down?',
      answer:
        'Yes. Press Unpublish and the link stops working at once. If you publish again later it gets a new link, so change it wherever you shared the old one.',
    },
  ],
  try: {
    title: 'Open the Feedback Board Template',
    body: 'Ideas with votes, a request form, a delivery board and an overview. No sign-up needed to start.',
    action: 'Use This Template',
    href: FEEDBACK,
    app: 'liveplanner',
    name: 'Feedback Board',
    hint: 'Sort requests, plan the winners, then publish the columns you choose.',
  },
  related: ['mobile-app-wireframe', 'okrs', 'import-trello-board'],
};
