import type { BlogArticle } from '../types';

// Checked against main: livediagram's Estimate card (its scales, face-down answers, Reveal, the spread and the ringed
// ends, New Round, who may reveal), run in the app, plus session tools, share roles through a Participant pass, and
// liveplanner's Estimate field. The still's answers were set up for the picture.

const ESTIMATE = 'https://www.livediagram.app/help/palette/collaborate/estimate-cards/';
const FACILITATOR = '/help/collaboration/facilitator/';
const TIMER = '/help/collaboration/session-tools/timer/';
const GUESTS = '/help/getting-started/guest-vs-account/';
const CARDS = 'https://www.liveplanner.app/help/plan/cards/';
const FORECAST = 'https://www.liveplanner.app/help/plan/forecast/';
const SPRINT_PLANNING = 'https://www.livediagram.app/new?template=sprint-planning';

export const planningPoker: BlogArticle = {
  slug: 'planning-poker',
  title: 'Planning Poker Online, Free for the Whole Team',
  searchTerm: 'planning poker online',
  description:
    'Run planning poker online with estimate cards that stay face down until the reveal. How to play, which scale to use, and what to do when nobody agrees.',
  lede: 'Everyone picks in secret, all the cards turn over at once, and the odd ones out talk first.',
  summary:
    'How to play, which scale to use, and what to do when one person says 3 and another says 13.',
  apps: ['livediagram', 'liveplanner'],
  topic: 'meetings',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livediagram',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'planning-poker.webp',
    alt: 'Three estimate cards in livediagram: one where all five people said 8, one with a spread from 3 to 13, and one still face down.',
    tint: 'livediagram',
  },
  answer: `Planning poker is a way to estimate work as a team without the loudest person setting the number. Someone reads out a story, everyone picks a card in secret, and all the cards turn over together. The highest and lowest explain themselves, then you go again. In livediagram, put an Estimate card on the board for each story and press Reveal when everyone has answered ([Estimate Cards](${ESTIMATE})).`,
  sections: [
    {
      id: 'why-secret',
      title: 'Why the Cards Stay Face Down',
      blocks: [
        {
          kind: 'p',
          text: 'Ask a room “is this about a 5?” and it becomes a 5. Nobody lies. They just hear a number first and adjust from there, and the new starter who was thinking 13 decides they must have missed something. They hadn’t. They had remembered the payment provider’s test environment is down until Thursday.',
        },
        {
          kind: 'p',
          text: `Picking in secret keeps that 13 alive long enough to be useful. An Estimate card shows who has answered, such as “3/5 answered”, but never what they said until it is revealed ([Estimate Cards](${ESTIMATE})).`,
        },
      ],
    },
    {
      id: 'how-to-play',
      title: 'How to Play, Step by Step',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Set up a card for each story',
              body: 'In Workshop mode, open the Facilitate category and add an Estimate card from Polls & Votes. Choose a scale, then double-click its title to name the story. Copy it for the rest, so they all use the same scale.',
            },
            {
              title: 'Read the story out',
              body: 'The product owner says what it is for and how you will know it’s done. Take questions for two minutes at most. If it needs longer, it isn’t ready to estimate.',
            },
            {
              title: 'Everyone picks',
              body: 'Tap a value. Tap another to change your mind, or the same one to take it back. Stay quiet: “ooh, that’s a big one” is an estimate too.',
            },
            {
              title: 'Reveal',
              body: 'Press Reveal and every card turns over at once, sorted low to high. The card calls out the spread, such as “Spread 3 → 13”, and rings the lowest and highest answers.',
            },
            {
              title: 'Let the two ends talk',
              body: 'Only the people who said 3 and 13 speak first. One of them knows something the others don’t: a shortcut, or a trap. Then press New Round and pick again.',
            },
            {
              title: 'Write the number down',
              body: 'Two rounds is usually enough. If you are split between neighbours, take the higher one and move on. The number is a guess, and arguing over it won’t make it a fact.',
            },
          ],
        },
        {
          kind: 'p',
          text: `If one person runs the session, have them take the facilitator role. Reveal and New Round then belong to them, and nobody turns the cards early by accident ([Facilitator](${FACILITATOR})). A timer of five minutes a story keeps things moving ([Timer](${TIMER})).`,
        },
      ],
    },
    { id: 'open-the-template', title: 'Open a Board to Play On', blocks: [{ kind: 'try' }] },
    {
      id: 'pick-a-scale',
      title: 'Which Scale to Use',
      blocks: [
        {
          kind: 'table',
          head: ['Scale', 'Values', 'Good For'],
          rows: [
            [
              'Fibonacci',
              '1 2 3 5 8 13 21 ?',
              'Sprint work. The gaps widen as your certainty drops',
            ],
            ['T-shirt', 'XS S M L XL ?', 'Rough sizing of a roadmap, or people new to estimating'],
            ['Powers of two', '1 2 4 8 16 ?', 'Teams who think in “about twice as big as that”'],
          ],
        },
        {
          kind: 'p',
          text: 'Pick one and stick to it. Points only mean something compared with your own earlier points, so swapping scales throws away what you have learned. And use the question mark. “I can’t size this” is the most honest card in the pack, and three of them together means the story needs work, not another round.',
        },
        {
          kind: 'p',
          text: 'Before you start, agree one story everyone remembers as your reference: “the promo code fix was a 3”. Every other guess is then bigger or smaller than something real.',
        },
      ],
    },
    {
      id: 'when-nobody-agrees',
      title: 'What the Spread Is Telling You',
      blocks: [
        {
          kind: 'list',
          items: [
            'Everyone agrees: great, stop talking. Unanimous on the first go doesn’t need a discussion to celebrate it.',
            'Neighbours, such as 5 and 8: take the 8 and carry on.',
            'A wide gap, such as 3 and 13: people are picturing different work. Agree what is included before you pick again.',
            'All high, 13 or 21: it is several stories in one. Split it and estimate the parts.',
            'Still wide after three rounds: park it. Give someone a day to find out, and estimate it next time.',
          ],
        },
      ],
    },
    {
      id: 'use-the-numbers',
      title: 'Put the Numbers Somewhere Useful',
      blocks: [
        {
          kind: 'p',
          text: `Copy each number into the Estimate field on its card in liveplanner, so the sprint board can add them up ([Cards](${CARDS})). Then use them for one thing: deciding how much to take on next sprint. They aren’t for comparing people, or teams. The week that starts, everybody’s 3 becomes an 8.`,
        },
        {
          kind: 'p',
          text: `For “when will all of this be done?”, how fast you finish cards is often a better guide than points. Forecast works that out from your plan’s history without using estimates at all ([Forecast](${FORECAST})).`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Is there a limit on players or stories?',
      answer:
        'There is no charge per player or per story. In practice, keep it to the people who will do the work. Past about nine, rounds slow down and people stop listening.',
    },
    {
      question: 'Does everyone need an account?',
      answer: `No. Share a link that lets people take part and they can pick a card as a guest ([Guests and Accounts](${GUESTS})). To share the board, whoever made it saves it to the server first, which Share offers to do.`,
    },
    {
      question: 'Should the product owner vote?',
      answer:
        'No. They explain the story and answer questions. The people who will build and test it make the estimate.',
    },
    {
      question: 'Can we estimate without meeting?',
      answer:
        'Yes. Leave the cards on the board and let people answer through the day, face down as usual. Then meet for ten minutes to reveal them and talk only about the wide ones.',
    },
  ],
  try: {
    title: 'Open the Sprint Planning Template',
    body: 'A backlog of example stories to estimate. Add Estimate cards from Facilitate. No sign-up needed to start.',
    action: 'Use This Template',
    href: SPRINT_PLANNING,
    app: 'livediagram',
    name: 'Sprint Planning',
    hint: 'A goal, a backlog and room to put your Estimate cards beside them.',
  },
  related: ['sprint-planning', 'sprint-retrospective', 'leave-jira'],
};
