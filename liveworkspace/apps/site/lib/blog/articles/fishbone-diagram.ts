import type { BlogArticle } from '../types';

// Checked against main: the Fishbone template (its six bones, its causes and the two marked to test), live editing,
// voting and assigned actions. The late-orders example is the template's own.

const TEMPLATE = 'https://www.livediagram.app/new?template=fishbone';
const PRESENCE = '/help/collaboration/live-presence/';
const VOTING = '/help/collaboration/session-tools/voting/';
const TIMER = '/help/collaboration/session-tools/timer/';
const ACTIONS = '/help/collaboration/assigned-actions/';

export const fishboneDiagram: BlogArticle = {
  slug: 'fishbone-diagram',
  title: 'Fishbone Diagrams: Find the Real Cause',
  searchTerm: 'fishbone diagram',
  description:
    'Use a fishbone diagram to find why a problem keeps coming back: six groups of causes, five whys and a cheap test. With a worked example and free template.',
  lede: 'You have fixed this problem twice already. This is how to fix it once.',
  summary: 'Six groups of causes, a few honest whys, and a cheap test before you spend.',
  apps: ['livediagram'],
  topic: 'meetings',
  published: '2026-12-30',
  updated: '2026-12-30',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'fishbone-diagram.webp',
    alt: 'A fishbone diagram asking why orders ship two days late, with causes on six bones: people, process, tools, materials, measurement and environment.',
    tint: 'livediagram',
  },
  answer:
    'Write the problem at the head of the fish as something you can measure, such as “orders ship two days late”. Draw six bones: people, process, tools, materials, measurement and environment. Add possible causes to each, and ask why until you reach something you could change. Then pick the likeliest two and test them before you fix anything. A fishbone gives you suspects, not a verdict.',
  sections: [
    {
      id: 'when-to-use-it',
      title: 'When a Fishbone Is Worth Drawing',
      blocks: [
        {
          kind: 'p',
          text: 'Use one when a problem keeps coming back and everyone has a different explanation. The warehouse blames the courier. The courier blames the cut-off. Somebody blames the printer, and it turns out they have a point.',
        },
        {
          kind: 'p',
          text: 'The shape is what helps. It makes people look in six places instead of the one they always look in, and it puts everyone’s theory on the same page, where it can be compared rather than defended. Kaoru Ishikawa made it popular in Japanese industry in the 1960s, so you will also see it called an Ishikawa diagram.',
        },
        {
          kind: 'p',
          text: 'Don’t bother if you already know the cause and just haven’t fixed it. That isn’t a mystery. It is a priority.',
        },
      ],
    },
    {
      id: 'the-six-bones',
      title: 'The Six Bones',
      blocks: [
        {
          kind: 'table',
          head: ['Bone', 'Ask', 'From the example'],
          rows: [
            [
              'People',
              'Does anyone lack time, training or permission?',
              'New packers aren’t trained on the scanners',
            ],
            [
              'Process',
              'Is a step late, missing or in the wrong place?',
              'Orders are batched daily, not hourly',
            ],
            [
              'Tools',
              'What breaks, or slows down when it is busy?',
              'The label printer jams at volume',
            ],
            [
              'Materials',
              'Do we run out of something, or get it wrong?',
              'Common box sizes run out',
            ],
            [
              'Measurement',
              'Are we even counting the right thing?',
              'The clock starts at payment, not at the order',
            ],
            ['Environment', 'What is outside our control?', 'The courier’s cut-off is 3pm'],
          ],
        },
        {
          kind: 'p',
          text: 'These six come from factories. Rename them if yours isn’t one. A software team might swap materials for data. Keep Measurement whatever you do: now and then the answer is that the problem is smaller than it looked, and somebody’s report was wrong.',
        },
      ],
    },
    { id: 'template', title: 'Open a Worked Example', blocks: [{ kind: 'try' }] },
    {
      id: 'run-it',
      title: 'Run It in 45 Minutes',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Agree the head of the fish',
              minutes: 5,
              body: 'A measurable problem, with no cause hidden in it. “Orders ship two days late” is good. “The warehouse is slow” is an accusation.',
            },
            {
              title: 'Add causes in silence',
              minutes: 10,
              body: `Everyone adds to every bone at the same time, from their own screen ([Live presence](${PRESENCE})). Set a timer, and don’t discuss anything yet ([Timer](${TIMER})). Quiet people know things.`,
            },
            {
              title: 'Ask why, three to five times',
              minutes: 15,
              body: 'Take each promising cause and dig. Why does the printer jam? It overheats. Why? It prints everything at two o’clock. Why? We batch once a day. Now you are somewhere useful.',
            },
            {
              title: 'Vote on the two likeliest',
              minutes: 5,
              body: `Two votes each ([Voting](${VOTING})). Look out for causes that turn up on more than one bone. In the example, daily batching could be behind both the jammed printer and the missed courier.`,
            },
            {
              title: 'Plan a test for each',
              minutes: 10,
              body: `Give each one a person and a date before anyone leaves ([Assigned actions](${ACTIONS})).`,
            },
          ],
        },
        {
          kind: 'p',
          text: 'Invite someone who does the job every day. Five managers and no packer will produce a very tidy diagram of what managers think.',
        },
      ],
    },
    {
      id: 'test-before-you-fix',
      title: 'Test the Cause Before You Fix It',
      blocks: [
        {
          kind: 'p',
          text: 'This is the step people skip, and it is why the problem came back last time. A vote tells you what the room believes. It doesn’t make it true. Before you buy a printer, find a test that is quick, cheap and could prove you wrong:',
        },
        {
          kind: 'list',
          items: [
            'Look back. Were orders late on days when the printer worked? If so, it isn’t the printer.',
            'Try it small. Batch every hour for three days, on one product line, and count.',
            'Turn it off and on. If the problem goes when you change something and returns when you change it back, you have found it.',
          ],
        },
        {
          kind: 'p',
          text: 'Then fix that one thing, and check the number at the head of the fish again in a month. If it hasn’t moved, go back to the diagram. The other suspects are still there, and you have ruled one out.',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'What is the difference between a fishbone and the five whys?',
      answer:
        'The five whys follow one line of questions down. A fishbone looks across several kinds of cause first. Use them together: the fishbone to find the promising threads, the whys to pull on them.',
    },
    {
      question: 'How many causes should there be?',
      answer:
        'Two to five on each bone. An empty bone is worth a second look, and one with a dozen usually means the group stayed where it was comfortable.',
    },
    {
      question: 'What if a cause is a person?',
      answer:
        'Ask why once more. “Sam forgot” becomes “only Sam knows, and Sam was on leave”, which is about how the work is set up. You can fix that. If people think the meeting is about blame, you will get a very empty diagram.',
    },
    {
      question: 'Should I use this after an outage?',
      answer:
        'It can help you look widely, but start with a timeline of what happened. A blameless postmortem gives you that, and you can draw a fishbone inside it for the question you can’t answer.',
    },
  ],
  try: {
    title: 'Open the Fishbone',
    body: 'A finished example about late orders, with causes on all six bones. Change the head and start again.',
    action: 'Use This Template',
    href: TEMPLATE,
    app: 'livediagram',
    name: 'Fishbone',
    hint: 'No sign-up needed to start.',
  },
  related: ['incident-postmortem', 'process-map', 'swot-analysis'],
};
