import type { BlogArticle } from '../types';

// Checked against main: the User Journey template (five stages, five rows and its vote), comments, voting and Send to
// Plan. The yoga studio is the template's own example. No figures about journey maps in general are claimed.

const TEMPLATE = 'https://www.livediagram.app/new?template=journey';
const VOTING = '/help/collaboration/session-tools/voting/';
const COMMENTS = '/help/collaboration/comments/';
const SEND = '/help/collaboration/send-to-plan/';
const FORMS = 'https://www.liveplanner.app/help/plan/forms/';

export const customerJourneyMap: BlogArticle = {
  slug: 'customer-journey-map',
  title: 'How to Make a Customer Journey Map People Use',
  searchTerm: 'customer journey map template',
  description:
    'Make a journey map from what customers told you, not guesses: five stages, five rows, one pain to fix first. With a worked example and a free template.',
  lede: 'Most journey maps end up as wall art. This one ends with something to fix on Monday.',
  summary: 'Five stages, five rows, and one pain point your team agrees to fix first.',
  apps: ['livediagram'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'customer-journey-map.webp',
    alt: 'A customer journey map of someone booking a first yoga class, with five stages across and rows for doing, thinking, feeling, pain points and opportunities.',
    tint: 'livediagram',
  },
  answer:
    'Pick one customer and one goal. Write the stages they go through across the top, then fill five rows under each: what they do, think and feel, what gets in their way, and what you could do about it. Use real evidence, such as interviews and support emails. Then choose one pain point to fix first. A map without that last step is a poster.',
  sections: [
    {
      id: 'pick-one-journey',
      title: 'Pick One Person and One Goal',
      blocks: [
        {
          kind: 'p',
          text: '“The customer journey” is too big to map. Everyone in the room will picture a different customer, and the map will be true of none of them.',
        },
        {
          kind: 'p',
          text: 'Go smaller. The template follows Sam, who wants to book a first yoga class. Not regulars, not people buying a gift card. It has a clear start (hearing about the studio) and a clear end (coming back for a second class). Yours needs the same.',
        },
        {
          kind: 'list',
          items: [
            'A good one: a new customer places their first order and it arrives.',
            'A good one: an existing customer moves house and takes their contract with them.',
            'Too big: how people experience our brand.',
          ],
        },
        {
          kind: 'p',
          text: 'Not sure which to choose? Pick the one with the most complaints. You will have more evidence, and people will thank you sooner.',
        },
      ],
    },
    {
      id: 'the-five-rows',
      title: 'The Five Rows That Matter',
      blocks: [
        {
          kind: 'table',
          head: ['Row', 'The question it answers', 'From Sam’s journey'],
          rows: [
            ['Doing', 'What do they actually do?', 'Creates an account to buy an intro pass'],
            ['Thinking', 'What are they asking themselves?', '“Why do I need an account to pay?”'],
            ['Feeling', 'Up or down, and why?', 'Keen at first, then fed up'],
            ['Pain points', 'What gets in the way?', 'A seven-step sign-up'],
            ['Opportunities', 'What could we do about it?', 'Guest checkout with Apple Pay'],
          ],
        },
        {
          kind: 'p',
          text: 'You will see maps with twelve rows: channels, owners, systems, metrics. Add one when you miss it, not before. Five rows can be read in a minute, and a map that can be read gets used.',
        },
      ],
    },
    { id: 'template', title: 'Start From a Finished Map', blocks: [{ kind: 'try' }] },
    {
      id: 'evidence',
      title: 'Fill It With Evidence, Not Opinions',
      blocks: [
        {
          kind: 'p',
          text: 'The quickest way to a useless map is a room full of colleagues guessing. They know the product too well to be confused by it. You don’t need a research team to do better, only a few hours:',
        },
        {
          kind: 'steps',
          steps: [
            {
              title: 'Read thirty support messages',
              minutes: 60,
              body: 'Copy the exact words into the map. “I couldn’t find the entrance” is worth ten stickies that say “wayfinding”.',
            },
            {
              title: 'Talk to five customers',
              minutes: 150,
              body: 'Ask them to tell you about the last time, start to finish. Don’t ask what they would like. Ask what happened next.',
            },
            {
              title: 'Do it yourself, on your phone',
              minutes: 30,
              body: 'Use your own money and a new email address. Write down every time you hesitate.',
            },
            {
              title: 'Mark what is still a guess',
              minutes: 10,
              body: 'Colour those stickies differently. A guess you can see is fine. A guess dressed as a fact is how teams fix the wrong thing.',
            },
          ],
        },
        {
          kind: 'p',
          text: `If you can’t reach people to talk, a short form helps: ask what nearly stopped them, and leave a box for the answer ([Forms](${FORMS})).`,
        },
      ],
    },
    {
      id: 'choose-one',
      title: 'Choose One Pain to Fix First',
      blocks: [
        {
          kind: 'p',
          text: `Get the people who can change things in a room, walk the map once from left to right, and then stop talking. Give everyone a few votes on the pain points ([Voting](${VOTING})). Take the top one and ask two questions: how many people does it hit, and what would we have to do by the end of the month?`,
        },
        {
          kind: 'p',
          text: `Turn the answer into a card with an owner and a date before you leave ([Send to plan](${SEND})). In Sam’s case that is “let people pay as a guest”, not “improve onboarding”. If it has no verb a developer could act on, it isn’t finished.`,
        },
        {
          kind: 'p',
          text: `Then leave the map somewhere people can find it and comment on it ([Comments](${COMMENTS})). When the fix ships, go back and change the map. That small habit is what turns it from a workshop souvenir into the page your team argues over.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'How many stages should a journey map have?',
      answer:
        'Four to seven. The template has five: Discover, Compare, Book, First class and Come back. Name them from the customer’s side. They “compare”; they don’t “enter the consideration phase”.',
    },
    {
      question: 'How long does it take?',
      answer:
        'About a day in total: half of it gathering evidence, two hours filling in the map and an hour choosing what to fix. A first version from evidence you already have can be done in an afternoon.',
    },
    {
      question: 'What is the difference between a journey map and a service blueprint?',
      answer:
        'A journey map shows the customer’s side. A service blueprint adds what your own people and systems do behind each step. Make the blueprint when the fix involves several teams.',
    },
    {
      question: 'How often should we update it?',
      answer:
        'Whenever you ship something that changes a stage, and once a quarter for the feeling and pain rows. If nobody can remember when it last changed, treat it as out of date.',
    },
  ],
  try: {
    title: 'Open the Journey Map',
    body: 'A complete example of someone booking a first yoga class. Replace it stage by stage with your own.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livediagram',
    name: 'User Journey',
    hint: 'No sign-up needed to start.',
  },
  related: ['user-story-map', 'process-map', 'swot-analysis'],
};
