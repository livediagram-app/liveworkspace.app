import type { BlogArticle } from '../types';

// Checked against main: the Sales CRM plan template (Deals board with a row per owner, Contacts sheet, Overview
// dashboard; its deal fields), stale cards (14 days), card field widgets and forms. What it is not (no email sync, no
// calling) is said plainly, with when to move to a dedicated CRM.

const TEMPLATE = 'https://www.liveplanner.app/new?template=sales-crm';
const BOARDS = 'https://www.liveplanner.app/help/plan/boards/';
const SHEETS = 'https://www.liveplanner.app/help/plan/sheets/';
const FORMS = 'https://www.liveplanner.app/help/plan/forms/';
const AUTOMATIONS = 'https://www.liveplanner.app/help/plan/automations/';
const DASHBOARDS = 'https://www.liveplanner.app/help/plan/dashboards/';
const TEAMS = '/help/collaboration/teams/';

export const simpleCrm: BlogArticle = {
  slug: 'simple-crm',
  title: 'A Simple CRM for a Small Team',
  searchTerm: 'simple crm template',
  description:
    'Run your sales from one board: six stages, one next step per deal and a contacts list. When a simple CRM is enough, and when it isn’t. Free template inside.',
  lede: 'You don’t need software with forty fields. You need to know who to ring today.',
  summary: 'One board, six stages and a next step on every deal.',
  apps: ['liveplanner'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'liveplanner',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'simple-crm.webp',
    alt: 'A sales pipeline board with deals moving from Lead to Won, each card showing the company, its value and the date it is expected to close.',
    tint: 'liveplanner',
  },
  answer:
    'A simple CRM is a board with a card for each deal and a column for each stage: Lead, Qualified, Proposal, Negotiation, Won and Lost. Every open card has a value, an owner, an expected close date and one next step. Add a contacts list beside it and spend fifteen minutes on it every Monday. For a team of up to about ten people, that is usually enough.',
  sections: [
    {
      id: 'is-it-enough',
      title: 'Is a Simple CRM Enough for You?',
      blocks: [
        {
          kind: 'p',
          text: 'Small teams tend to buy a big CRM in a burst of ambition and keep it going for a month. Then the real pipeline moves back into someone’s head. An honest look first saves you the subscription.',
        },
        {
          kind: 'table',
          head: ['A board is enough when', 'Get a dedicated CRM when'],
          rows: [
            [
              'You have under about a hundred open deals',
              'You have thousands of contacts to segment',
            ],
            ['A few people sell', 'You have a sales team with territories and quotas'],
            [
              'You write to customers from your own inbox',
              'You need every email and call logged for you',
            ],
            ['You want to see it all on one screen', 'Finance needs it tied to invoicing'],
          ],
        },
        {
          kind: 'p',
          text: 'To be plain about it: this one doesn’t read your inbox, dial phones or send campaigns. It holds what you know about each deal and shows you what to do next. If that is the part you keep losing, carry on.',
        },
      ],
    },
    {
      id: 'the-stages',
      title: 'Six Stages, Each With a Test',
      blocks: [
        {
          kind: 'p',
          text: 'Deals move when the customer does something, not when you feel hopeful. So give each stage a fact:',
        },
        {
          kind: 'list',
          items: [
            'Lead: they have shown interest, or you have a reason to call.',
            'Qualified: they have a problem you solve, money to fix it, and a rough date.',
            'Proposal: they have asked for a price and you have sent one.',
            'Negotiation: they want to buy and you are agreeing how.',
            'Won: signed. Not “said yes on the phone”.',
            'Lost: they said no, or have gone quiet for good. Write down why.',
          ],
        },
        {
          kind: 'p',
          text: 'Use Lost properly. A pipeline full of deals that died in spring feels lovely and tells you nothing. And “chose to stay on spreadsheets this year” is a call to make next year.',
        },
      ],
    },
    { id: 'template', title: 'Open the Pipeline', blocks: [{ kind: 'try' }] },
    {
      id: 'set-it-up',
      title: 'Set It Up in an Hour',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Add every open deal',
              minutes: 25,
              body: 'One card each: company, value, contact, where they came from and when you expect it to close. If you can’t name the contact, it is a lead.',
            },
            {
              title: 'Fill in Next Step on all of them',
              minutes: 15,
              body: 'This is the field that does the work. “Send the revised quote by Thursday” is a next step. “Follow up” isn’t. A deal without one isn’t really being sold.',
            },
            {
              title: 'Bring in your contacts',
              minutes: 10,
              body: `The Contacts tab is a sheet, so paste in the ones that matter from your spreadsheet ([Sheets](${SHEETS})). Leave the rest where they are.`,
            },
            {
              title: 'Put it in your team’s library',
              minutes: 5,
              body: `Everyone who sells should see everyone’s deals. It stops two of you ringing the same customer ([Teams](${TEAMS})).`,
            },
            {
              title: 'Let your website fill it',
              minutes: 5,
              body: `Link a short form from your contact page and each enquiry arrives as a card in Lead ([Forms](${FORMS})).`,
            },
          ],
        },
        {
          kind: 'p',
          text: 'You are holding people’s details, so treat them with care. Only keep what you use, only share it with those who need it, and delete someone when they ask.',
        },
      ],
    },
    {
      id: 'monday',
      title: 'The Monday Fifteen Minutes',
      blocks: [
        {
          kind: 'p',
          text: 'A CRM is a habit with some software attached. Same time each week, board on the screen, right to left so the closest money comes first:',
        },
        {
          kind: 'list',
          items: [
            'Negotiation and Proposal: what is the next step, and is its date still true?',
            `Stale cards: the board counts any that nobody has touched for 14 days ([Boards](${BOARDS})). Do something, or move it to Lost.`,
            'Leads: which three are worth a call this week?',
          ],
        },
        {
          kind: 'p',
          text: `Don’t read out every deal. The Overview tab has the totals for anyone who wants them ([Dashboards](${DASHBOARDS})). When a deal is won, a rule can tell your Slack channel, which is worth it for the morale alone ([Automations](${AUTOMATIONS})).`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Is it really free?',
      answer:
        'Yes. Boards, sheets, forms, dashboards and rules all work on the free plan. Paid plans raise a few limits, and you will know if you reach one.',
    },
    {
      question: 'Can I import deals from a spreadsheet?',
      answer:
        'Yes. Export it as a CSV and import it as a board, or paste your contacts into the sheet. Tidy it first: moving two years of dead leads only hides the live ones.',
    },
    {
      question: 'How do I forecast with it?',
      answer:
        'Add up the value of deals in Negotiation due to close this month, and count about half of what is in Proposal until your own history gives you a better number. It is rough, and rough is right for a small team.',
    },
    {
      question: 'What happens after a deal is won?',
      answer:
        'Hand it to whoever looks after the client, with the next date agreed. A client onboarding plan picks up from there, so the promises made while selling aren’t lost.',
    },
  ],
  try: {
    title: 'Open the Sales CRM',
    body: 'A deals board, contacts and an overview, with example deals to write over.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'liveplanner',
    name: 'Sales CRM',
    hint: 'No sign-up needed to start.',
  },
  related: ['client-onboarding', 'business-proposal', 'content-calendar'],
};
