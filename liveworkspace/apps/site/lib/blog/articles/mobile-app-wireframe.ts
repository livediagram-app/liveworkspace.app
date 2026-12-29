import type { BlogArticle } from '../types';

// Checked against main: livedesign's Wireframe Pages (devices at their real size, the Layout button's screens, the Look
// choices, the safe area), Clickable Prototypes (link handle, Prototype, Flow, Copy Prototype Link) and the
// `wireframe-mobile-app` template, opened with its Flow view on.

const WIREFRAMES = 'https://www.livedesign.app/help/pages/wireframe-pages/';
const PROTOTYPES = 'https://www.livedesign.app/help/pages/wireframe-pages/prototypes/';
const TEMPLATES = '/help/canvas/templates/';
const EXPORT = '/help/tabs/export-tabs/';
const CONNECT = '/help/account-and-data/connect-ai-mcp/';
const MOBILE = 'https://www.livedesign.app/new?template=wireframe-mobile-app';

export const mobileAppWireframe: BlogArticle = {
  slug: 'mobile-app-wireframe',
  title: 'How to Wireframe a Mobile App Before You Build It',
  searchTerm: 'mobile app wireframe',
  description:
    'Wireframe your app idea in an afternoon: pick one journey, sketch five screens, link them into a prototype and test it on five people before any code.',
  lede: 'Five grey screens, linked together, will teach you more than a month of building.',
  summary: 'One journey, five grey screens and five people to try it, before anyone writes code.',
  apps: ['livedesign'],
  topic: 'planning',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livedesign',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'app-wireframe.webp',
    alt: 'A shopping app wireframe in livedesign: grey iPhone screens side by side, with red arrows showing which button leads to which screen.',
    tint: 'livedesign',
  },
  answer: `Pick the one journey your app exists for, list the screens it passes through, and sketch each in plain grey boxes at the real size of a phone. Link the buttons so people can tap through it, then watch five people try. In livedesign, the [Mobile App Wireframe](${MOBILE}) template gives you five linked iPhone screens to change into your own ([Wireframe Pages](${WIREFRAMES})).`,
  sections: [
    {
      id: 'why-grey',
      title: 'Why It Should Look Unfinished',
      blocks: [
        {
          kind: 'p',
          text: 'Show somebody a polished design and they tell you about the colour. Show them grey boxes and they ask why they have to sign up before they can see anything. The second conversation is the one that saves your project.',
        },
        {
          kind: 'p',
          text: 'A wireframe has one job: to settle what is on each screen and what happens next, while changing your mind still costs a minute. No brand, no photographs, no perfect icons. If you catch yourself choosing a shade of blue, stop.',
        },
        {
          kind: 'p',
          text: 'There is one exception. Use real words. “Lorem ipsum” hides every problem that matters, because nobody has ever been confused by a button that says “Lorem”.',
        },
      ],
    },
    {
      id: 'one-journey',
      title: 'Start With One Journey, Not a Site Map',
      blocks: [
        {
          kind: 'p',
          text: 'Finish this sentence: “Somebody opens the app because they want to ___, and they’re done when ___.” For a shopping app: they want to buy a shirt, and they’re done when the order is placed. Everything on that path gets a screen. Settings, profile, password resets and the help page don’t, yet.',
        },
        {
          kind: 'table',
          head: ['Screen', 'The One Thing It Is For'],
          rows: [
            ['Onboarding', 'Say what the app does, in one line'],
            ['Sign In', 'Get past it as fast as possible, or skip it'],
            ['Home', 'Find something worth tapping'],
            ['Product', 'Decide yes or no'],
            ['Checkout', 'Pay, and know that it worked'],
          ],
        },
        {
          kind: 'p',
          text: 'If you can’t fill in the second column, you don’t need the screen. If you need the word “and” twice, you need two.',
        },
      ],
    },
    {
      id: 'open-the-template',
      title: 'Open Five Screens, Already Linked',
      blocks: [{ kind: 'try' }],
    },
    {
      id: 'draw-it',
      title: 'Draw It in an Afternoon',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Sketch on paper first',
              body: 'Four rough versions of the main screen in eight minutes. The first is what you’ve seen elsewhere, and the third is usually the interesting one. Only then open a tool.',
            },
            {
              title: 'Choose the device',
              body: `Start with an iPhone or an Android phone. Each screen is the device’s real size, so what fits is what will fit ([Wireframe Pages](${WIREFRAMES})). Design for a phone in one hand: the main button belongs near the thumb, not at the top.`,
            },
            {
              title: 'Start each screen from a layout',
              body: 'The Layout button above a screen has ready-made ones for sign in, feeds, product pages, checkout, chat, settings and more. Pick the nearest, delete what you don’t need, and change the words.',
            },
            {
              title: 'Give every screen one main button',
              body: 'Make it dark and everything else quiet. Squint at the screen: if you can’t tell what to press, neither can they.',
            },
            {
              title: 'Draw the bad days',
              body: 'What does Home look like with nothing in it? What does Checkout say when the card is declined? These screens get forgotten, and then get designed by whoever is writing the code at 5pm.',
            },
          ],
        },
      ],
    },
    {
      id: 'make-it-clickable',
      title: 'Make It Clickable',
      blocks: [
        {
          kind: 'p',
          text: `Select a button and drag its round link handle onto the screen it leads to. Press Prototype and the screens play one at a time in their phone frame, so you can tap through like a real app. The template’s next steps and back arrows are linked already ([Clickable Prototypes](${PROTOTYPES})).`,
        },
        {
          kind: 'p',
          text: 'Then switch on Flow to see every link as an arrow across the canvas. It is the quickest way to spot a dead end: a screen with an arrow in and none out.',
        },
      ],
    },
    {
      id: 'test-it',
      title: 'Test It on Five People This Week',
      blocks: [
        {
          kind: 'p',
          text: 'Copy the prototype’s link and sit beside someone who has never seen it. Five people will show you most of the big problems. Friends are fine, as long as they aren’t on the project.',
        },
        {
          kind: 'list',
          items: [
            'Give them a goal, not instructions: “Buy a shirt for under £50”. Never “tap the search bar”.',
            'Ask them to think out loud, then stay quiet. The urge to help is the sound of you finding a problem.',
            'Write down where they hesitate, not what they say they like.',
            'If two people get stuck in the same place, fix it before the third.',
          ],
        },
        {
          kind: 'p',
          text: `Change the wireframe between people. That is the point of it being grey boxes. When the last two get through without a pause, you are ready to add colour or hand it over, as a link or an export ([Export](${EXPORT})).`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'What is the difference between a wireframe, a mockup and a prototype?',
      answer:
        'A wireframe shows what is on each screen, in grey. A mockup shows how it will look. A prototype is either of those with the buttons linked, so you can tap through it.',
    },
    {
      question: 'How many screens should I wireframe?',
      answer:
        'Four to eight, for one journey. If it takes twenty, you are designing the whole app before you know whether the middle of it works.',
    },
    {
      question: 'Can I wireframe without design skills?',
      answer:
        'Yes, and it can help: you are less tempted to make it pretty. Start from ready-made screens, move the boxes about, and spend your effort on the words.',
    },
    {
      question: 'Can AI draw the first version?',
      answer: `Yes. Connect Claude to liveworkspace and ask for a set of screens, then edit them like any others ([Connecting an AI Tool](${CONNECT})). Do the “one journey” part yourself first. It can’t know what your app is for.`,
    },
    {
      question: 'Is the template free?',
      answer: `Yes. It opens without signing in and is kept in your browser. A free account saves it and lets you share it ([Templates](${TEMPLATES})).`,
    },
  ],
  try: {
    title: 'Open the Mobile App Wireframe',
    body: 'Onboarding, sign in, home, product and checkout, linked and ready to tap through. No sign-up needed to start.',
    action: 'Use This Template',
    href: MOBILE,
    app: 'livedesign',
    name: 'Mobile App Wireframe',
    hint: 'Five iPhone screens. Press Prototype to click through them.',
  },
  related: ['public-roadmap', 'claude-architecture-diagram', 'quarterly-business-review'],
};
