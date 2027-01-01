// Northwind, a software product: the landing page's second example (docs/specs/019-marketing/marketing-site.md
// "Example sites"). Its home page says what its tile says, in the tile's theme.
import type { SiteTheme } from '@livesites/design/site';
import {
  article,
  band,
  cardRow,
  docsPage,
  exampleNotice,
  exampleSite,
  facts,
  feature,
  homeHero,
  linksColumn,
  notes,
  pageHead,
  plans,
  to,
  type Block,
  type Button,
  type Card,
  type PictureRef,
} from '../kit';

const theme: SiteTheme = {
  preset: 'night',
  type: {
    heading: 'inter',
    body: 'inter',
    headingWeight: 700,
    headingTracking: -0.03,
    scale: 1.32,
    baseSize: 17,
  },
  palette: {
    background: '#0b0f14',
    surface: '#111823',
    text: '#e6edf3',
    muted: '#9fb0c3',
    accent: '#5b8cff',
    'accent-ink': '#0b0f14',
  },
  shape: 'soft',
  motion: 'calm',
  transition: 'fade-through',
};
const NAVY = { hex: '#2a3b5e' };
const ICE = { hex: '#e6edf3' };

const picture = (id: string, alt: string): PictureRef => ({ src: `/pictures/${id}`, alt });
const RETENTION = picture(
  'retention',
  'A bar chart of week 8 retention by first feature: shared board 62%, saved cohort 48%, alert 41%, dashboard 29%, CSV export 17%',
);
const COHORTS = picture(
  'cohorts',
  'A table of weekly retention by first feature, strongest for people who shared a board',
);
const FUNNEL = picture(
  'funnel',
  'A funnel from 41,208 sign-ups to 9,412 people who shared a board',
);
const BOARD = picture(
  'board',
  'A team board with three figures, a chart of active users and a note on what was found',
);
const WAREHOUSE = picture(
  'warehouse',
  'A warehouse, an app and billing feeding Northwind, which feeds cohorts and boards',
);
const EVENT_CODE = picture(
  'first-event',
  'Code that imports Northwind, gives it a project key and tracks an event named board_shared with the number of people',
);
const SYNC_CODE = picture(
  'sync-config',
  'Settings for an hourly sync of two tables, accounts and renewals, both keyed by account_id',
);

const START: Button = { text: 'Start Free', link: to('/start') };
const DEMO: Button = { text: 'Book a demo', link: to('/start') };

const GUIDES: Button[] = [
  { text: 'Send your first event', link: to('/docs/send-your-first-event') },
  { text: 'Read a cohort', link: to('/docs/read-a-cohort') },
  { text: 'Warehouse sync', link: to('/docs/warehouse-sync') },
  { text: 'Boards for your team', link: to('/docs/boards-for-your-team') },
];
const guide = (i: number, lead: string, blocks: Block[]) => {
  const g = GUIDES[i]!;
  return {
    route: (g.link as { url: string }).url,
    title: g.text,
    description: lead,
    parts: [docsPage({ pages: GUIDES, current: g.text, title: g.text, lead, blocks })],
  };
};

const RELEASES: Card[] = [
  {
    tag: 'v4.2 · 9 September',
    title: 'Cohorts by feature',
    meta: 'Group people by the first thing they used and compare who stayed.',
    link: to('/changelog/cohorts-by-feature'),
    picture: COHORTS,
  },
  {
    tag: 'v4.1 · 5 August',
    title: 'Hourly warehouse sync',
    meta: 'Your tables, read every hour, with no columns to map first.',
    link: to('/changelog/hourly-warehouse-sync'),
    picture: WAREHOUSE,
  },
  {
    tag: 'v4.0 · 1 July',
    title: 'Boards you can write on',
    meta: 'Put the finding next to the chart that shows it.',
    link: to('/changelog/boards-you-can-write-on'),
    picture: BOARD,
  },
];
const allReleases: Button = { text: 'All releases', link: to('/changelog') };
const release = (i: number, blocks: Block[], doc: Button) => {
  const r = RELEASES[i]!;
  return {
    route: (r.link as { url: string }).url,
    title: r.title,
    description: r.meta!,
    parts: [
      pageHead({ eyebrow: r.tag!, heading: r.title, body: r.meta!, back: allReleases }),
      article([{ picture: r.picture!, aspect: '3/2' }, ...blocks], [doc, allReleases]),
    ],
  };
};

const startBand = band({
  title: 'See your own data in a day',
  body: 'Connect a warehouse, pick a first event, and the cohorts fill in.',
  button: START,
  ground: NAVY,
  ink: ICE,
});

export const SOFTWARE_SITE = exampleSite({
  name: 'Northwind',
  description:
    'An example software site made with livesites: product analytics that answers the question your board actually asks.',
  theme,
  cta: START,
  footer: {
    line: 'Product analytics for people who do not write SQL.',
    columns: [
      linksColumn('Product', [
        ['Product', '/product'],
        ['Pricing', '/pricing'],
        ['Changelog', '/changelog'],
      ]),
      linksColumn('Docs', [
        ['First event', '/docs/send-your-first-event'],
        ['Warehouse sync', '/docs/warehouse-sync'],
        ['Boards', '/docs/boards-for-your-team'],
      ]),
    ],
  },
  pages: [
    {
      route: '/',
      title: 'Home',
      description:
        'Product analytics that answers the question your board actually asks, readable by people who do not write SQL.',
      parts: [
        homeHero({
          eyebrow: 'v4.2 · Retention cohorts by feature',
          heading: 'Know which feature kept them.',
          body: 'Product analytics that answers the question your board actually asks, readable by people who do not write SQL.',
          primary: START,
          secondary: DEMO,
          picture: RETENTION,
        }),
        cardRow({
          heading: 'From the docs',
          aside: { text: 'All guides', link: to('/docs') },
          cards: [
            {
              tag: 'Docs',
              title: 'Send your first event',
              meta: 'Quickstarts for every SDK',
              link: to('/docs/send-your-first-event'),
            },
            {
              tag: 'Changelog',
              title: 'Cohorts by feature',
              meta: 'Compare week-8 retention',
              link: to('/changelog/cohorts-by-feature'),
            },
            {
              tag: 'Docs',
              title: 'Warehouse sync',
              meta: 'Hourly, schema on read',
              link: to('/docs/warehouse-sync'),
            },
            {
              tag: 'Guide',
              title: 'Boards for your team',
              meta: 'Share what you found',
              link: to('/docs/boards-for-your-team'),
            },
          ],
        }),
        feature({
          eyebrow: 'Cohorts',
          heading: 'The first thing people do tells you who stays',
          body: [
            'Northwind groups your users by the first feature they touched, then follows each group for as long as you like. No query, no spreadsheet, no waiting for the data team to be free.',
            'In this project, people who shared a board in week one were 3.6 times as likely to still be around in week eight as people who exported a file.',
          ],
          picture: COHORTS,
          link: { text: 'See how cohorts work', link: to('/product') },
        }),
        feature({
          eyebrow: 'Boards',
          heading: 'Put the answer where the team will read it',
          body: [
            'A board holds the chart, the number and the sentence that explains them. It refreshes before your Monday meeting, so nobody presents last week’s figures by accident.',
          ],
          picture: BOARD,
          flip: true,
          link: { text: 'Read the boards guide', link: to('/docs/boards-for-your-team') },
        }),
        startBand,
      ],
    },
    {
      route: '/product',
      title: 'Product',
      description:
        'Cohorts, funnels, boards and warehouse sync: what Northwind does, screen by screen.',
      nav: true,
      parts: [
        pageHead({
          eyebrow: 'Product',
          heading: 'Four screens, and you will use all of them',
          body: 'Most analytics tools give you everything and leave you to find the question. Northwind starts with the question.',
          buttons: [START, { text: 'See Pricing', link: to('/pricing') }],
        }),
        feature({
          eyebrow: 'Cohorts',
          heading: 'Who stayed, and what they did first',
          body: [
            'Pick a first action and a length of time. Northwind draws one row per feature and one column per week, and the darkest row is the habit worth building.',
            'Click any square to see the people in it.',
          ],
          picture: COHORTS,
        }),
        feature({
          eyebrow: 'Funnels',
          heading: 'Find the step where people leave',
          body: [
            'Name the steps in plain words. Northwind counts who reached each one, how long it took them, and which step loses the most.',
            'Compare two funnels side by side before and after a release.',
          ],
          picture: FUNNEL,
          flip: true,
        }),
        feature({
          eyebrow: 'Boards',
          heading: 'One page for Monday morning',
          body: [
            'Drag in the charts you need, write what you think they mean, and share one link. People can read a board without an account.',
          ],
          picture: BOARD,
        }),
        feature({
          eyebrow: 'Warehouse sync',
          heading: 'Your tables, as they are',
          body: [
            'Point Northwind at the tables you already have. It reads them every hour and works out the columns when you ask a question, so there is nothing to model first.',
          ],
          picture: WAREHOUSE,
          flip: true,
          link: { text: 'Set up a sync', link: to('/docs/warehouse-sync') },
        }),
        startBand,
      ],
    },
    {
      route: '/docs',
      title: 'Docs',
      description:
        'Guides to sending events, reading cohorts, syncing a warehouse and sharing boards.',
      nav: true,
      parts: [
        pageHead({
          eyebrow: 'Docs',
          heading: 'Start here, be useful by lunch',
          body: 'Four short guides, in the order most teams need them.',
        }),
        cardRow({
          heading: 'Guides',
          columns: 2,
          cards: [
            {
              tag: '5 minutes',
              title: 'Send your first event',
              meta: 'Add Northwind to an app and watch one event arrive.',
              link: GUIDES[0]!.link,
            },
            {
              tag: '4 minutes',
              title: 'Read a cohort',
              meta: 'What the rows, the columns and the colours mean.',
              link: GUIDES[1]!.link,
            },
            {
              tag: '10 minutes',
              title: 'Warehouse sync',
              meta: 'Connect the tables you have, read every hour.',
              link: GUIDES[2]!.link,
            },
            {
              tag: '6 minutes',
              title: 'Boards for your team',
              meta: 'Share what you found with people who have no account.',
              link: GUIDES[3]!.link,
            },
          ],
        }),
        notes({
          heading: 'Words we use',
          items: [
            {
              title: 'Event',
              text: 'One thing one person did, with a time. Opened a file, shared a board, paid an invoice.',
            },
            {
              title: 'Cohort',
              text: 'People who started in the same way at the same time, followed together.',
            },
            {
              title: 'Week 8',
              text: 'Two months after someone’s first day. If they are still here then, they usually stay.',
            },
          ],
        }),
      ],
    },
    guide(
      0,
      'Add Northwind to your app, send one event and see it arrive. It takes about five minutes.',
      [
        { h: '1. Create a project' },
        {
          p: 'A project holds one product’s events. Name it after the product, not the team, because teams change their names more often.',
        },
        { h: '2. Send an event' },
        {
          p: 'Add the package, give it your project key and track the first thing worth knowing. Use a verb in the past tense for its name, so a list of events reads like a diary.',
        },
        {
          picture: EVENT_CODE,
          aspect: '14/9',
          width: 680,
          caption: 'The web SDK. The others look the same in their own language.',
        },
        { h: '3. Watch it arrive' },
        {
          p: 'Open Live in the left rail and do the thing you just tracked. The event shows up within a second or two, with everything you sent alongside it.',
        },
        { h: 'What to track next' },
        {
          p: 'Three or four events are enough to begin with: the moment someone signs up, the first useful thing they do, the thing they do every week, and the moment they pay. You can add more when a question needs them.',
        },
      ],
    ),
    guide(
      1,
      'A cohort table looks busy for about a minute. After that it is the only chart you will want.',
      [
        { picture: COHORTS, aspect: '3/2' },
        { h: 'Rows are first features' },
        {
          p: 'Each row is a group of people whose first action was the same. The number beside it is how many of them there were.',
        },
        { h: 'Columns are weeks' },
        {
          p: 'W0 is the week they arrived, so it is always 100%. Read along a row to see how many of them came back in each week after that.',
        },
        { h: 'Look for the row that flattens' },
        {
          p: 'Every row falls at first. The ones worth studying are those that stop falling. A flat row means those people found a reason to stay, and its first feature is probably that reason.',
        },
        { h: 'Be careful with small groups' },
        {
          p: 'Northwind greys out any row with fewer than 100 people. Three friends of the founder can make any feature look wonderful.',
        },
      ],
    ),
    guide(2, 'Let Northwind read the tables you already have, every hour, without changing them.', [
      { picture: WAREHOUSE, aspect: '3/2' },
      { h: '1. Make a reader' },
      {
        p: 'Create a user in your warehouse that can read the tables you choose and nothing else. Northwind never writes to your warehouse.',
      },
      { h: '2. Say what to read' },
      {
        p: 'List each table and the column that identifies a person or an account. That column is how rows from different tables find each other.',
      },
      {
        picture: SYNC_CODE,
        aspect: '15/8',
        width: 680,
        caption: 'Two tables, joined by the account they belong to.',
      },
      { h: '3. Check the first sync' },
      {
        p: 'The first read takes the longest, because it takes everything. After that only new and changed rows are read, once an hour, and the time of the last one is shown on every chart.',
      },
      { h: 'When a column changes' },
      {
        p: 'Nothing breaks. Northwind works out the columns when you ask a question, not when it reads the table. If a chart uses a column that has gone, the chart says so and names it.',
      },
    ]),
    guide(3, 'A board is a page with charts and sentences on it. The sentences matter more.', [
      { picture: BOARD, aspect: '3/2' },
      { h: 'Start with the question' },
      {
        p: 'Name the board after the question it answers. “Are new teams staying?” gets read. “Growth dashboard v3” does not.',
      },
      { h: 'Write what you found' },
      {
        p: 'Add a note beside each chart that says what you think it shows. It is much easier for someone to disagree with a sentence than with a line going up.',
      },
      { h: 'Share it' },
      {
        p: 'Anyone with the link can read a board, with no account. Turn the link off and it stops working straight away.',
      },
      { h: 'Keep it fresh' },
      {
        p: 'Choose when a board refreshes. Most teams pick half an hour before the meeting it is for.',
      },
    ]),
    {
      route: '/changelog',
      title: 'Changelog',
      description: 'What is new in Northwind, release by release.',
      nav: true,
      parts: [
        pageHead({
          eyebrow: 'Changelog',
          heading: 'What we shipped, and why',
          body: 'One release a month. Small fixes go out as they are ready and are listed at the foot of each.',
        }),
        cardRow({ heading: 'Releases', cards: RELEASES, columns: 3 }),
      ],
    },
    release(
      0,
      [
        { p: 'Until now you could ask Northwind who stayed. This release lets you ask why.' },
        { h: 'Group by the first thing people used' },
        {
          p: 'Choose First feature when you make a cohort and each row becomes a feature. In our own project the answer surprised us: sharing a board beat everything else, and CSV export, which we had spent a whole quarter on, came last.',
        },
        { h: 'Also in this release' },
        {
          p: 'Rows with fewer than 100 people are greyed out. Cohorts open twice as fast. Dates in exports now use your project’s time zone, and not ours.',
        },
      ],
      { text: 'Read the guide to cohorts', link: to('/docs/read-a-cohort') },
    ),
    release(
      1,
      [
        {
          p: 'Warehouse sync used to run once a night and asked you to describe every column first. It now runs every hour and asks you for almost nothing.',
        },
        { h: 'Schema on read' },
        {
          p: 'Northwind stores your rows as they are and works out the columns when you ask a question. Add a column this morning and you can chart it this morning.',
        },
        { h: 'Also in this release' },
        {
          p: 'Every chart shows when its data was last read. A failed sync emails the person who set it up, once, rather than everyone, hourly.',
        },
      ],
      { text: 'Set up a warehouse sync', link: to('/docs/warehouse-sync') },
    ),
    release(
      2,
      [
        {
          p: 'We watched twelve teams use boards. Every one of them was pasting charts into a document so that they could write next to them. So now you can write on the board.',
        },
        { h: 'Notes beside charts' },
        {
          p: 'Press N on any board and type. Notes keep the date they were written, so you can see what you believed in March and be kind to yourself about it.',
        },
        { h: 'Also in this release' },
        {
          p: 'Boards can be read without an account. Charts line up with each other. The old dashboard page has retired, and we wish it well.',
        },
      ],
      { text: 'Read the boards guide', link: to('/docs/boards-for-your-team') },
    ),
    {
      route: '/pricing',
      title: 'Pricing',
      description: 'Three plans, priced by the people you follow and never by the seat.',
      parts: [
        pageHead({
          eyebrow: 'Pricing',
          heading: 'Pay for users you follow, never for colleagues who look',
          body: 'Everyone on your team can read every chart on every plan. Prices are monthly.',
        }),
        plans([
          {
            name: 'Starter',
            price: '£0',
            per: 'for good',
            line: 'For a first product and its first thousand users.',
            points: [
              '1,000 users followed',
              'Cohorts and funnels',
              'One board',
              'A year of history',
            ],
            button: START,
          },
          {
            name: 'Team',
            price: '£90',
            per: 'a month',
            line: 'For a product that has found its people.',
            points: [
              '50,000 users followed',
              'Everything in Starter',
              'As many boards as you like',
              'Hourly warehouse sync',
              'All your history',
            ],
            button: START,
            strong: true,
          },
          {
            name: 'Company',
            price: '£480',
            per: 'a month',
            line: 'For several products and a careful security team.',
            points: [
              '500,000 users followed',
              'Everything in Team',
              'Single sign-on',
              'Data kept in the region you choose',
              'A named person to call',
            ],
            button: DEMO,
          },
        ]),
        notes({
          heading: 'Questions people ask',
          items: [
            {
              title: 'What counts as a user?',
              text: 'One person who did at least one thing this month. Someone who never came back costs nothing.',
            },
            {
              title: 'What if we go over?',
              text: 'Nothing stops. We write to you, and you have a month to move up or stop following someone.',
            },
            {
              title: 'Can we leave?',
              text: 'Any time, with everything you sent us, as files you can open without us.',
            },
          ],
        }),
        facts([
          ['Setting up', 'About a day'],
          ['Contract', 'None, month by month'],
          ['Seats', 'As many as you like'],
          ['Support', 'People, by email'],
        ]),
      ],
    },
    {
      route: '/start',
      title: 'Start Free',
      description: 'Northwind is an example site, so there is nothing to sign up for here.',
      parts: [
        exampleNotice({
          eyebrow: 'This is an example site',
          heading: 'There is no product to sign up for',
          body: [
            'Northwind is made up. We built it with livesites to show what a software company’s site can look like, so there is no account to make, no demo to book, and this page asks you for nothing.',
            'On your own site, this is where your sign-up form or your app’s own address would go.',
          ],
          back: { text: 'Back to the Product', link: to('/product') },
        }),
      ],
    },
  ],
});
