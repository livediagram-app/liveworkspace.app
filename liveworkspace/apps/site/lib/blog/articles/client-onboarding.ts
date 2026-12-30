import type { BlogArticle } from '../types';

// Checked against main: the Client Onboarding plan template (its Clients board with a Gantt chart, its Tasks board
// with a row per client, card templates, and its three starter rules), forms and Request Approval. "Runs itself" is
// qualified in the text: the rules move cards, people still do the work.

const TEMPLATE = 'https://www.liveplanner.app/new?template=client-onboarding';
const AUTOMATIONS = 'https://www.liveplanner.app/help/plan/automations/';
const CARD_TEMPLATES = 'https://www.liveplanner.app/help/plan/card-templates/';
const FORMS = 'https://www.liveplanner.app/help/plan/forms/';
const VISUALISATIONS = 'https://www.liveplanner.app/help/plan/visualisations/';
const SHARING = '/help/collaboration/sharing/';

export const clientOnboarding: BlogArticle = {
  slug: 'client-onboarding',
  title: 'A Client Onboarding Plan That Runs Itself',
  searchTerm: 'client onboarding template',
  description:
    'Take every new client from signed to live with the same steps, clear dates and nobody chasing. The stages, the tasks to copy and a free onboarding template.',
  lede: 'The contract is signed. What happens next shouldn’t depend on who remembers.',
  summary: 'The same steps for every client, clear dates, and the bookkeeping done for you.',
  apps: ['liveplanner'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'liveplanner',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'client-onboarding.webp',
    alt: 'A client onboarding board with a card for each client moving through Signed, Kickoff, Setup, Training and Live, each with a go-live date.',
    tint: 'liveplanner',
  },
  answer:
    'Give every client one card with a start date and a go-live date, and move it through the same five stages: Signed, Kickoff, Setup, Training and Live. Break each client into tasks copied from a template, each with one owner. Keep a separate column for anything you are waiting on the client for, because that is where most onboardings quietly stall.',
  sections: [
    {
      id: 'why-it-goes-wrong',
      title: 'Where Onboarding Goes Wrong',
      blocks: [
        {
          kind: 'p',
          text: 'Onboarding rarely fails at the hard part. It fails in the gaps. Sales thinks the kickoff is booked. The client thinks you are waiting for nothing. You are in fact waiting for a spreadsheet, and have been for eleven days.',
        },
        {
          kind: 'p',
          text: 'All of that is invisible in an inbox. On a board it is a card in the wrong column. So the plan below is built round two questions you should be able to answer in ten seconds for any client: when do they go live, and whose move is it?',
        },
      ],
    },
    {
      id: 'five-stages',
      title: 'Five Stages, and How to Leave Each One',
      blocks: [
        {
          kind: 'p',
          text: 'A stage only helps if everyone agrees when it is over. Write the way out, not just the name:',
        },
        {
          kind: 'table',
          head: ['Stage', 'You are done when'],
          rows: [
            ['Signed', 'The client has a named owner on your side and a kickoff date in the diary'],
            [
              'Kickoff',
              'You both agree what “live” means, the date, and who decides on their side',
            ],
            ['Setup', 'Their account works with their real data in it, not a sample'],
            ['Training', 'The people who will use it have done a real task without help'],
            ['Live', 'They use it every day, and you have stopped checking'],
          ],
        },
        {
          kind: 'p',
          text: 'The last one matters most. “We gave them the login” is not live. A client who has the login and doesn’t use it is a cancellation with a delay on it.',
        },
      ],
    },
    { id: 'template', title: 'Open the Whole Plan', blocks: [{ kind: 'try' }] },
    {
      id: 'set-it-up',
      title: 'Set It Up in Half an Hour',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Add your live clients',
              minutes: 10,
              body: `One card each on the Clients board, with a start date and a go-live date. The Gantt chart draws them as bars, so three go-lives in one week shows up while you can still move one ([Charts of your cards](${VISUALISATIONS})).`,
            },
            {
              title: 'Write your usual tasks as templates',
              minutes: 10,
              body: `The plan comes with a couple, such as Kickoff Call and Data Import, each with a checklist. Change them to match what you really do, then every new client starts from them ([Card templates](${CARD_TEMPLATES})).`,
            },
            {
              title: 'Give each task one owner and a date',
              minutes: 5,
              body: 'On the Tasks board, every client has a row of its own. Read along it and you can see everything left for them.',
            },
            {
              title: 'Move what you are owed to Waiting on Client',
              minutes: 5,
              body: 'Say what you asked for, and when, in the description. “Asked on Monday; chase on Thursday if nothing comes” is the whole system.',
            },
          ],
        },
      ],
    },
    {
      id: 'let-it-run',
      title: 'Which Parts Run Themselves',
      blocks: [
        {
          kind: 'p',
          text: `No board onboards a client. People do that. What a board can take away is the bookkeeping, and the template comes with rules for the dull parts, such as closing a client’s parent card once everything under it is done ([Automations](${AUTOMATIONS})). Three more are worth adding:`,
        },
        {
          kind: 'list',
          items: [
            'A nudge on any card that hasn’t moved for a while, so silence gets noticed.',
            'A reminder a couple of days before something is due, to the person who owns it.',
            'A post to your team’s Slack or Teams channel when a client goes live. People like good news, and it costs you nothing.',
          ],
        },
        {
          kind: 'p',
          text: `Collecting details from the client can look after itself too. Make a form for what you always ask, such as contacts, sign-on details and dates they can’t do, and send the link. Each answer arrives as a card, and they don’t need an account to fill it in ([Forms](${FORMS})).`,
        },
      ],
    },
    {
      id: 'share-it',
      title: 'Should the Client See It?',
      blocks: [
        {
          kind: 'p',
          text: `They should see their own plan. They shouldn’t see everyone else’s. Your board has other clients’ names on it, so keep it inside your team and make a separate small plan for a client who wants to follow along, shared with a link that only lets them look ([Sharing](${SHARING})).`,
        },
        {
          kind: 'p',
          text: 'For most, a short email every Friday does the job: what we finished, what is next, what we need from you. You can write it from the client’s row in two minutes, which is a good sign that the row is right.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How long should client onboarding take?',
      answer:
        'As long as it takes them to get real use from what they bought, and no longer. Set the go-live date at the kickoff with the client in the room. If you have finished several, look at how long each took and use the middle one as your default.',
    },
    {
      question: 'What should be in a kickoff call?',
      answer:
        'Four things: what success looks like to them, the go-live date, who decides, and what you need from them first. Leave the product tour for training.',
    },
    {
      question: 'What if a client goes quiet?',
      answer:
        'Say plainly what it does to the date: “Without the file by Thursday, go-live moves to the 20th.” People ignore reminders and answer consequences. If it carries on, ask whoever signed the contract.',
    },
    {
      question: 'We only have three clients. Is this too much?',
      answer:
        'Use the Clients board and skip the rest. One card each with a go-live date and a checklist is plenty until you can’t hold it in your head.',
    },
  ],
  try: {
    title: 'Open the Onboarding Plan',
    body: 'Clients, tasks, a Gantt chart and rules already set up, with example clients to write over.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'liveplanner',
    name: 'Client Onboarding',
    hint: 'No sign-up needed to start.',
  },
  related: ['simple-crm', 'business-proposal', 'standard-operating-procedure'],
};
