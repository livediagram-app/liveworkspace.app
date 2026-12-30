import type { BlogArticle } from '../types';

// Checked against main: the Website Wireframe template (its pages and links), wireframe pages, the Layout button's
// Marketing screens and Prototype (docs in pages/wireframe-pages and its prototypes article), and comments.

const TEMPLATE = 'https://www.livedesign.app/new?template=wireframe-website';
const WIREFRAMES = 'https://www.livedesign.app/help/pages/wireframe-pages/';
const PROTOTYPES = 'https://www.livedesign.app/help/pages/wireframe-pages/prototypes/';
const COMMENTS = '/help/collaboration/comments/';
const SHARING = '/help/collaboration/sharing/';

export const websiteWireframe: BlogArticle = {
  slug: 'website-wireframe',
  title: 'How to Wireframe a Website in an Afternoon',
  searchTerm: 'website wireframe',
  description:
    'Plan a website’s pages before anyone picks a colour: write the words, lay out each page, link them together and test it. With a free website wireframe.',
  lede: 'Moving a box takes two seconds. Moving it once it is built takes two meetings.',
  summary: 'Words first, then boxes, then a click-through you can test the same day.',
  apps: ['livedesign'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livedesign',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'website-wireframe.webp',
    alt: 'A website wireframe in a browser frame, with a menu, a headline, two buttons and three features in plain boxes, and lines showing which screen each link opens.',
    tint: 'livedesign',
  },
  answer: `Decide the one thing each page should get people to do. Write the real headline and buttons first, then lay the page out in plain boxes: menu, headline, proof, details, and that one action again. Do the home page and two others, link them, and ask three people to click through ([Prototypes](${PROTOTYPES})). Leave colour, fonts and photos until the order is right.`,
  sections: [
    {
      id: 'one-job',
      title: 'Give Every Page One Job',
      blocks: [
        {
          kind: 'p',
          text: 'Most weak websites aren’t ugly. They are undecided. The home page wants you to sign up, read the news, follow on four networks and meet the founder’s dog.',
        },
        {
          kind: 'p',
          text: 'Before you draw anything, finish this sentence for each page: “Someone who reads this should…” One answer each.',
        },
        {
          kind: 'table',
          head: ['Page', 'Its one job', 'How you will know'],
          rows: [
            [
              'Home',
              'Send the right people one step further',
              'They open pricing or start a trial',
            ],
            ['Pricing', 'Help them pick a plan', 'They choose one without writing to ask'],
            ['Sign in', 'Get out of the way', 'Nobody mentions it, ever'],
          ],
        },
        {
          kind: 'p',
          text: 'Three pages is enough for an afternoon. If the home page works and the pricing page works, the others will mostly follow their pattern.',
        },
      ],
    },
    {
      id: 'words-first',
      title: 'Write the Words Before the Boxes',
      blocks: [
        {
          kind: 'p',
          text: 'Placeholder text hides the hardest question, which is whether you have anything to say. A box of “lorem ipsum” always looks balanced. Then the real copy arrives, twice as long, and the design falls over.',
        },
        {
          kind: 'p',
          text: 'You only need four things, and rough is fine:',
        },
        {
          kind: 'list',
          items: [
            'A headline that says what it is and who it is for.',
            'One line underneath with the detail that matters most.',
            'The words on the main button. Say what happens: “Book a Demo”, not “Submit”.',
            'Three reasons to believe you, in the order customers ask about them.',
          ],
        },
        {
          kind: 'p',
          text: 'Read the headline to someone who doesn’t work with you and ask what they think you do. If they are close, start drawing.',
        },
      ],
    },
    { id: 'template', title: 'Start From a Real Layout', blocks: [{ kind: 'try' }] },
    {
      id: 'the-afternoon',
      title: 'The Afternoon, Hour by Hour',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Lay out the home page',
              minutes: 60,
              body: 'Put your words into the template’s boxes. Order matters more than looks: what is it, why believe you, what does it cost, what now? Delete any section you can’t fill.',
            },
            {
              title: 'Add two more pages',
              minutes: 45,
              body: `Press + for another screen in the same browser frame, then Layout for a ready-made start. There are screens for a landing page, pricing, a team page, contact and a blog ([Wireframe pages](${WIREFRAMES})).`,
            },
            {
              title: 'Link the buttons',
              minutes: 15,
              body: `Select a button and drag its link handle on to the page it opens. Then press Prototype and click through as a visitor would ([Prototypes](${PROTOTYPES})).`,
            },
            {
              title: 'Check it on a phone',
              minutes: 30,
              body: 'Add a phone screen and stack the home page in one column. If the main button has sunk below three screens of scrolling, your order was wrong on the desktop too.',
            },
            {
              title: 'Watch three people use it',
              minutes: 45,
              body: 'Give them a task, such as “find out what this costs for five people”, and then say nothing. The first wrong click tells you more than an hour of opinions.',
            },
          ],
        },
      ],
    },
    {
      id: 'get-agreement',
      title: 'Get a Yes You Can Build On',
      blocks: [
        {
          kind: 'p',
          text: `Share the wireframe with a link and ask people to comment on the exact spot they mean ([Comments](${COMMENTS})). Tell them what you want: “Is anything missing, and is it in the right order?” Ask what they think and you will get views on the shade of grey.`,
        },
        {
          kind: 'p',
          text: `Clients and managers will ask when the colour goes in. Have the answer ready: after we agree what the page says. A Participant link lets people comment without reshaping the design. Once it is agreed, switch to a Viewer link, which only lets them look ([Sharing](${SHARING})).`,
        },
        {
          kind: 'p',
          text: 'You are finished when you can say what each page is for, someone outside the team can complete the main task, and nobody wants to add a section. Then stop. A wireframe that has been polished for a week is a design that has skipped its budget.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How is a wireframe different from a mockup or a prototype?',
      answer:
        'A wireframe shows what goes where, in plain boxes. A mockup shows how it will look. A prototype is something you can click through. Here you can link wireframe pages together, so one afternoon gets you the first and the third.',
    },
    {
      question: 'Should I start with the phone or the desktop?',
      answer:
        'Start with whichever most of your visitors use. If you don’t know, start with the phone: one narrow column forces you to choose what comes first.',
    },
    {
      question: 'Do I need to be a designer?',
      answer:
        'No. At this stage you are deciding what a page says and in what order, and whoever knows the customers is often best placed to do it. A designer will thank you for the clear start.',
    },
    {
      question: 'How detailed should it be?',
      answer:
        'Real words, plain boxes, one shade of emphasis for the main button. If you are choosing a font, you have gone too far.',
    },
  ],
  try: {
    title: 'Open the Website Wireframe',
    body: 'A home page and more in a browser frame, already linked. Replace the words with yours.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livedesign',
    name: 'Website Wireframe',
    hint: 'No sign-up needed to start.',
  },
  related: ['mobile-app-wireframe', 'user-story-map', 'project-brief'],
};
