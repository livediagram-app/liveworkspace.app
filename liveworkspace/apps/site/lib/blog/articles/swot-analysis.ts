import type { BlogArticle } from '../types';

// Checked against main: the SWOT template (its four boxes, the So What? pairings and the vote), voting, live editing
// and Send to Plan. The coffee shop is the template's own example.

const TEMPLATE = 'https://www.livediagram.app/new?template=swot';
const PRESENCE = '/help/collaboration/live-presence/';
const VOTING = '/help/collaboration/session-tools/voting/';
const TIMER = '/help/collaboration/session-tools/timer/';
const SEND = '/help/collaboration/send-to-plan/';

export const swotAnalysis: BlogArticle = {
  slug: 'swot-analysis',
  title: 'SWOT Analysis That Ends in Decisions',
  searchTerm: 'swot analysis template',
  description:
    'Run a SWOT analysis that leads somewhere: ask one question, write facts not adjectives, then pair the boxes into moves. Worked example and free template.',
  lede: 'Four boxes of adjectives never changed anything. The fifth box does.',
  summary: 'Ask one question, fill the boxes with facts, then pair them into moves.',
  apps: ['livediagram'],
  topic: 'meetings',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'swot-analysis.webp',
    alt: 'A SWOT analysis asking whether a coffee company should open in York, with facts in four boxes and a So what? row pairing them into moves.',
    tint: 'livediagram',
  },
  answer:
    'Start with a decision, not a company: “Should we open in York?” Fill the four boxes with facts you could check, one to a note. Strengths and weaknesses are about you, today. Opportunities and threats are about the world outside. Then pair them: which strength lets you take which opportunity, and which weakness does a threat hit? Each pair becomes a move. Choose three and give each an owner.',
  sections: [
    {
      id: 'why-they-fail',
      title: 'Why Most SWOTs Go Nowhere',
      blocks: [
        {
          kind: 'p',
          text: 'You have sat through one. The Strengths box says “our people” and “strong brand”. Weaknesses says “communication”. Someone photographs the wall, and the photo is never opened again.',
        },
        {
          kind: 'p',
          text: 'There are two reasons. Nobody said what the analysis was for, so nothing could be left out. And it stopped at the four boxes, which are the ingredients rather than the meal.',
        },
      ],
    },
    {
      id: 'ask-a-question',
      title: 'Ask One Question, Then Write Facts',
      blocks: [
        {
          kind: 'p',
          text: 'Put a decision at the top, one that somebody has to make soon. The template asks whether Brightside Coffee should open in York. With that in place, you can test every note: does it matter to York? If not, it goes.',
        },
        {
          kind: 'p',
          text: 'Then swap adjectives for things you could check:',
        },
        {
          kind: 'table',
          head: ['Box', 'Instead of', 'Write'],
          rows: [
            ['Strengths (us, now)', 'Loyal customers', 'Regulars visit four times a week'],
            ['Weaknesses (us, now)', 'Stretched team', 'Only Jo can train baristas'],
            [
              'Opportunities (out there)',
              'York is growing',
              'York’s new station quarter opens in May',
            ],
            ['Threats (out there)', 'Competition', 'A national chain is opening two doors down'],
          ],
        },
        {
          kind: 'p',
          text: 'The right-hand column starts arguments you can settle. “Only Jo can train baristas” leads somewhere in about four seconds. “Stretched team” leads to nodding.',
        },
      ],
    },
    { id: 'template', title: 'Open a Finished One', blocks: [{ kind: 'try' }] },
    {
      id: 'run-it',
      title: 'Run It in an Hour',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Agree the question',
              minutes: 5,
              body: 'Write it so it can be answered yes, no or “only if”. Say who will decide, and when.',
            },
            {
              title: 'Fill the boxes quietly',
              minutes: 15,
              body: `Everyone adds notes at once, on their own screen, one fact to each ([Live presence](${PRESENCE})). Put a timer on it ([Timer](${TIMER})). Going round the table instead gets you the boss’s SWOT.`,
            },
            {
              title: 'Challenge the vague ones',
              minutes: 10,
              body: 'Read each aloud and ask “how do we know?” Make it a fact, mark it as a guess to check, or take it off.',
            },
            {
              title: 'Vote on what matters',
              minutes: 5,
              body: `Three votes each, across all four boxes ([Voting](${VOTING})). You are choosing what to think harder about.`,
            },
            {
              title: 'Pair them into moves',
              minutes: 20,
              body: 'Use only the notes with votes. This is the part that makes the hour worth it.',
            },
            {
              title: 'Pick three',
              minutes: 5,
              body: 'An owner and a date for each, before anyone closes their laptop.',
            },
          ],
        },
      ],
    },
    {
      id: 'so-what',
      title: 'So What? Turn Pairs Into Moves',
      blocks: [
        {
          kind: 'p',
          text: 'Put one inside note against one outside note and ask what you would do about it. There are four kinds of pair:',
        },
        {
          kind: 'table',
          head: ['Pair', 'The question', 'In the example'],
          rows: [
            [
              'Strength + opportunity',
              'How do we use this to grab that?',
              'Open next to York station, with the loyalty app on day one',
            ],
            [
              'Weakness + opportunity',
              'What must we fix first?',
              'Hire a head trainer before the lease is signed',
            ],
            [
              'Strength + threat',
              'How does this protect us?',
              'Lock in regulars with a subscription only our roastery can offer',
            ],
            [
              'Weakness + threat',
              'How do we avoid being caught out?',
              'Trial a pop-up for three months before a full site',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'Look at what happened to the question. It began as “should we open in York?” and now has an answer worth having: yes, if we hire a trainer first and start with a pop-up. That is a decision someone can sign.',
        },
        {
          kind: 'p',
          text: `Send those moves to a plan so they become work with names on ([Send to plan](${SEND})). Keep the SWOT itself for one more thing. In six months, open it and see which of your facts turned out to be wrong. It is the quickest way to get better at the next one.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'What is the difference between a weakness and a threat?',
      answer:
        'A weakness is inside: you could fix it yourself. A threat is outside: it would be there even if your company weren’t. “Our prices are high” is a weakness. “Bean prices are up 30%” is a threat.',
    },
    {
      question: 'How many points should go in each box?',
      answer:
        'Three to five after you have cut. If there are fifteen, nobody has chosen, and choosing is the job.',
    },
    {
      question: 'Who should be in the room?',
      answer:
        'Four to seven people, including whoever decides and at least one who will be blunt. Someone who talks to customers all day is worth two people who don’t.',
    },
    {
      question: 'Is SWOT out of date?',
      answer:
        'It is old and easily done badly, which isn’t the same. It suits a quick, shared look at one decision. For a deep look at a market you will want more than four boxes and an hour.',
    },
  ],
  try: {
    title: 'Open the SWOT Analysis',
    body: 'A finished example with all four boxes and the So What? row. Change the question and make it yours.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livediagram',
    name: 'SWOT',
    hint: 'No sign-up needed to start.',
  },
  related: ['okrs', 'fishbone-diagram', 'customer-journey-map'],
};
