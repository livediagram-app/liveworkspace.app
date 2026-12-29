import type { BlogArticle } from '../types';

// Checked against main: livediagram's `incident-postmortem` template, opened and read (summary, phased timeline, five
// whys, what we learned, action items with an owner and due date, its slide deck), Send to Plan and Presenting. The
// example's figures are the template's own.

const SEND_TO_PLAN = '/help/collaboration/send-to-plan/';
const PRESENTING = '/help/selection-modes/slide-deck/presenting/';
const VOTING = '/help/collaboration/session-tools/voting/';
const ASK = 'https://www.liveknowledge.app/help/knowledgebase/ask/';
const AUTOMATIONS = 'https://www.liveplanner.app/help/plan/automations/';
const POSTMORTEM = 'https://www.livediagram.app/new?template=incident-postmortem';

export const incidentPostmortem: BlogArticle = {
  slug: 'incident-postmortem',
  title: 'How to Write a Blameless Incident Postmortem',
  searchTerm: 'incident postmortem template',
  description:
    'Write an incident postmortem people learn from: a timeline, five whys that end at the system, and actions that get done. With a worked example.',
  lede: 'Ask how the system made it easy to get wrong, then change the system.',
  summary: 'A clear timeline, five whys that end at the system, and actions that really get done.',
  apps: ['livediagram', 'liveplanner'],
  topic: 'knowledge',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livediagram',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'incident-postmortem.webp',
    alt: 'A postmortem of a checkout outage in livediagram: a summary, a coloured timeline from trigger to resolution, five whys and a table of actions.',
    tint: 'livediagram',
  },
  answer: `A postmortem is a short record of an incident: what happened, who it affected, why it was possible, and what you will change. Blameless means you assume everyone acted sensibly on what they knew, and ask how the system let it go wrong. Write it within a week, from a timeline, and finish with a few actions that each have an owner and a date. The [Incident Postmortem template](${POSTMORTEM}) has a worked example.`,
  sections: [
    {
      id: 'what-blameless-means',
      title: 'What Blameless Really Means',
      blocks: [
        {
          kind: 'p',
          text: 'It doesn’t mean pretending nobody did anything. It means that “Sam deployed the wrong version” is where the questions start, not where they stop. Why was the wrong version there to deploy? Why did it look like the right one? Why did nothing stop it?',
        },
        {
          kind: 'p',
          text: 'There is a practical reason as well as a kind one. If people think they will be blamed, they leave things out. The detail they leave out is the one you needed, and the same thing happens again in March.',
        },
        {
          kind: 'table',
          head: ['Instead Of', 'Write'],
          rows: [
            [
              '“Sam forgot to set the timeout”',
              '“Nothing prompts us to choose a timeout, so the library’s default was used”',
            ],
            [
              '“The on-call engineer was slow”',
              '“The alert fired nine minutes after customers were affected”',
            ],
            ['“Human error”', 'Nothing. It isn’t a cause. Ask why again'],
            ['“We should be more careful”', 'The change that means you don’t have to be'],
          ],
        },
      ],
    },
    {
      id: 'write-it',
      title: 'Write It in Five Parts',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'The summary',
              body: 'Three sentences somebody outside the team can follow. Adapted from the template: “At the dinner peak, 38% of checkouts failed for 81 minutes. A new payments retry client held database connections while our payments provider slowed. Rolling back restored checkout; nobody was charged twice.”',
            },
            {
              title: 'The timeline',
              body: 'Times and facts, in one time zone: when it started, when you noticed, when you began to respond, when it stopped hurting customers, and when it was over. Build it from logs and chat, not from memory. Memory puts the clever idea earlier than it was.',
            },
            {
              title: 'The whys',
              body: 'Start from what the customer saw and keep asking why. Checkouts failed. Why? The API returned errors. Why? Its database connections ran out. Why? Each one waited 30 seconds. Stop when the answer is something about how you work that you can change.',
            },
            {
              title: 'What helped, and where you were lucky',
              body: 'Write down what went well, so you keep it. Then be honest about luck: “It was a Thursday, not the Friday peak, at three times the traffic.” Luck is a risk that hasn’t sent its bill yet.',
            },
            {
              title: 'The actions',
              body: 'Three to five. Each has one owner, one date and a ticket. If it wouldn’t have prevented this, shortened it or made it hurt less, it belongs in the backlog and not here.',
            },
          ],
        },
      ],
    },
    { id: 'open-the-template', title: 'Open the Postmortem Template', blocks: [{ kind: 'try' }] },
    {
      id: 'run-the-review',
      title: 'Run the Review in 45 Minutes',
      blocks: [
        {
          kind: 'list',
          items: [
            'Hold it within a week, while people remember, but not the next morning, while they’re exhausted.',
            'Have somebody who wasn’t in the incident run it. They ask the obvious questions.',
            'Share the draft first and spend the first five minutes reading it in silence. Some people won’t have.',
            'Walk the timeline and stop at each gap: “What did we know at 18:14? What did we think was happening?”',
            `If there are more ideas than time, vote on which actions matter most, and drop the rest ([Voting](${VOTING})).`,
          ],
        },
        {
          kind: 'p',
          text: `Measure three gaps on the timeline: how long until you noticed, until customers stopped being affected, and until it was fixed. In the example that is 9, 42 and 81 minutes. Next to each other they usually show where to spend your effort, and it is rarely where people expect.`,
        },
      ],
    },
    {
      id: 'make-actions-happen',
      title: 'Make the Actions Actually Happen',
      blocks: [
        {
          kind: 'p',
          text: `Most postmortems fail here. The write-up is excellent and the actions are still open when the same thing happens again. So don’t leave them in the document. Send each one to the board your team works from every day, where it competes with everything else in plain sight ([Send to Plan](${SEND_TO_PLAN})).`,
        },
        {
          kind: 'list',
          items: [
            'Agree a rule for the serious ones, such as “P1 actions are finished before the next release”.',
            `Let the board do the nagging: a rule can remind the owner a few days before the date ([Automations](${AUTOMATIONS})).`,
            'Go through the open ones once a month. If one has been moved three times, either do it or admit that you won’t.',
          ],
        },
      ],
    },
    {
      id: 'share-it',
      title: 'Share It Wider Than Feels Comfortable',
      blocks: [
        {
          kind: 'p',
          text: `An incident is expensive training, so get the most from it. The template includes a slide deck of the same board, so you can present it at the next all-hands without making slides ([Presenting](${PRESENTING})). Then keep every postmortem in one place people can search. In a Knowledgebase, somebody can ask “have we had a connection pool problem before?” and be shown the page that says so ([Ask](${ASK})).`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Which incidents need a postmortem?',
      answer:
        'Any that customers noticed, that lost or exposed data, or that woke somebody up. Near misses are worth one too: they teach the same lesson for much less money.',
    },
    {
      question: 'How long should it be?',
      answer:
        'One page or one board. If it needs ten pages, the timeline is probably standing in for the thinking. Link to the logs instead of pasting them.',
    },
    {
      question: 'Who should write it?',
      answer:
        'Someone who was there, with help from everyone else who was. Share the job round. Writing one is the quickest way to learn how the system really behaves.',
    },
    {
      question: 'Do the five whys have to be five?',
      answer:
        'No. Stop when you reach something you can change, which may be the third or the seventh. If the answers split in two, follow both. Big incidents rarely have only one cause.',
    },
    {
      question: 'Is the template free?',
      answer:
        'Yes. It opens without signing in and is kept in your browser. A free account saves it and lets you work on it with your team.',
    },
  ],
  try: {
    title: 'Open the Incident Postmortem',
    body: 'A finished postmortem of a checkout outage to write over. No sign-up needed to start.',
    action: 'Use This Template',
    href: POSTMORTEM,
    app: 'livediagram',
    name: 'Incident Postmortem',
    hint: 'Summary, timeline, five whys, lessons and actions on one board.',
  },
  related: ['claude-architecture-diagram', 'sprint-retrospective', 'ai-knowledge-base'],
};
