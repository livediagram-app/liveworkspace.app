import type { BlogArticle } from '../types';

// Checked against main: livediagram's process templates (`swimlane` Swimlane Flowchart, `flowchart`,
// `value-stream-map`, `bpmn-process`, `approval-workflow`), lanes, and Make Plan Cards (shapes become cards, arrows
// Blocked By, lanes columns or labels, dates Start and Due; signed in, never for a canvas saved only in this
// browser). There is no template named "process map" or SIPOC, so none is claimed.

const MAKE_PLAN_CARDS = 'https://www.livediagram.app/help/collaboration/make-plan-cards/';
const LANES = 'https://www.livediagram.app/help/palette/lanes/';
const FLOWCHARTS = 'https://www.livediagram.app/help/palette/flowcharts/';
const BPMN = 'https://www.livediagram.app/help/palette/bpmn/';
const TEMPLATES = '/help/canvas/templates/';
const DIAGRAM_LINKS = 'https://www.liveplanner.app/help/plan/diagram-links/';
const SWIMLANE = 'https://www.livediagram.app/new?template=swimlane';

export const processMap: BlogArticle = {
  slug: 'process-map',
  title: 'How to Make a Process Map, Then Turn It Into a Plan',
  searchTerm: 'process map template',
  description:
    'Draw how the work really happens in a free swimlane process map, find the waits and hand-offs, then turn every fix into a card with an owner.',
  lede: 'Draw how the work really happens, spot the waits, and make each fix a card with an owner.',
  summary:
    'Draw how the work really happens, spot the waits, and make each fix a card with an owner.',
  apps: ['livediagram', 'liveplanner'],
  topic: 'planning',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'livediagram',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'process-map.webp',
    alt: 'A process drawn in livediagram as lanes from Clients to Data, with each step a box and arrows between them.',
    tint: 'livediagram',
  },
  answer: `A process map is a drawing of the steps a piece of work goes through, who does each one, and what passes between them. Put each person or team in a lane, draw the steps in order with arrows, mark where the work waits, and turn each fix into a task. In livediagram, Make Plan Cards turns the drawing into liveplanner cards in one go ([Make Plan Cards](${MAKE_PLAN_CARDS})).`,
  sections: [
    {
      id: 'pick-a-kind',
      title: 'Pick the Right Kind of Map',
      blocks: [
        {
          kind: 'p',
          text: `Most teams need a swimlane map: it shows the hand-offs, which is where work usually stalls. Each of these is a livediagram template that opens without signing in ([Templates](${TEMPLATES})).`,
        },
        {
          kind: 'table',
          head: ['Map', 'Shows', 'Use It When'],
          rows: [
            [
              '[Swimlane Flowchart](https://www.livediagram.app/new?template=swimlane)',
              'Steps in a lane for each person or team',
              'Work passes between people',
            ],
            [
              '[Flowchart](https://www.livediagram.app/new?template=flowchart)',
              'Steps and decisions in order',
              'One person or team does it all',
            ],
            [
              '[Value Stream Map](https://www.livediagram.app/new?template=value-stream-map)',
              'Steps with the time each one takes and waits',
              'You need to find where the time goes',
            ],
            [
              '[BPMN Process](https://www.livediagram.app/new?template=bpmn-process)',
              'Events, tasks and gateways in a standard notation',
              'The map is handed to people who read BPMN',
            ],
          ],
        },
      ],
    },
    {
      id: 'draw-it',
      title: 'Draw It in Five Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Name the start and the end',
              body: 'Write down what starts the process (“a customer asks for a refund”) and what ends it (“the money is back in their account”). Anything outside those two is a different map.',
            },
            {
              title: 'Add a lane for each person or team',
              body: `Open the [Swimlane Flowchart](${SWIMLANE}) and rename its lanes for the people involved: Support, Finance, the customer. A lane moves its shapes with it, so you can reorder them as you learn ([Lanes](${LANES})).`,
            },
            {
              title: 'Draw the steps as they happen today',
              body: `One box per step, in the lane of whoever does it, joined by arrows. Use a Decision where the work splits, its exits labelled Yes and No ([Flowcharts](${FLOWCHARTS})). Draw what really happens, not what the policy says: ask the people who do the work.`,
            },
            {
              title: 'Mark the waits and the rework',
              body: 'Every arrow that crosses a lane is a hand-off, and every hand-off is a chance to wait. Mark where work waits the longest, and every arrow that loops back for rework. These are your fixes.',
            },
            {
              title: 'Write each fix as a step',
              body: 'Add a box for each change, with an owner and a day in its words, such as “Approve refunds under £50 in Support @Sam by 12 Jan”. Join the fixes with arrows where one must happen before another.',
            },
          ],
        },
      ],
    },
    { id: 'open-the-template', title: 'Open the Swimlane Template', blocks: [{ kind: 'try' }] },
    {
      id: 'turn-it-into-a-plan',
      title: 'Turn the Map Into a Plan',
      blocks: [
        {
          kind: 'p',
          text: `A map nobody acts on is a poster. Once the fixes are drawn, sign in and open the tab’s menu, then press Make Plan Cards. Pick a liveplanner plan, its board and the column new cards land in, then check the preview ([Make Plan Cards](${MAKE_PLAN_CARDS})):`,
        },
        {
          kind: 'list',
          items: [
            'Each shape with words becomes a card.',
            'Each arrow becomes a Blocked By link, so the order you drew is the order of the work.',
            'Each lane becomes a column or a label, so every card knows whose it is.',
            'Dates written on a shape become the card’s Start and Due days.',
          ],
        },
        {
          kind: 'p',
          text: 'To send only the fixes, select those shapes first, press More, choose Send To and press Plan. Each shape keeps a small chip that shows where its card stands, so the map shows progress as the plan moves.',
        },
        {
          kind: 'p',
          text: `It works the other way too: a plan can colour or badge the shapes on a diagram from its rows, so the map shows which steps are done ([Diagram Links](${DIAGRAM_LINKS})).`,
        },
      ],
    },
    {
      id: 'keep-it-true',
      title: 'Keep the Map True',
      blocks: [
        {
          kind: 'p',
          text:
            'A process changes as soon as you fix it. Redraw the steps you changed when their cards are done, so the map stays the way the work really happens, and the next person to join reads today’s process, not last year’s. Need the formal version? Draw it again in the [BPMN Process](https://www.livediagram.app/new?template=bpmn-process) template, with the standard events, tasks and gateways ([BPMN](' +
            BPMN +
            ')).',
        },
      ],
    },
  ],
  faq: [
    {
      question: 'What is the difference between a process map and a flowchart?',
      answer:
        'A flowchart shows the steps and decisions in order. A process map usually adds who does each step, in lanes, so you can see the hand-offs. A swimlane flowchart is both.',
    },
    {
      question: 'Who should help draw it?',
      answer:
        'The people who do the work, from every lane. Draw it together on one board, so each person can correct their own steps as you go.',
    },
    {
      question: 'Is the template free?',
      answer: `Yes. It opens without signing in and is kept in your browser. Turning it into plan cards needs a free account, because the cards go into one of your plans ([Make Plan Cards](${MAKE_PLAN_CARDS})).`,
    },
  ],
  try: {
    title: 'Open the Swimlane Template',
    body: 'Lanes, steps and decisions ready to rename. No sign-up needed to start.',
    action: 'Use This Template',
    href: SWIMLANE,
    app: 'livediagram',
    name: 'Swimlane Flowchart',
    hint: 'A lane for each team, steps and arrows ready to rename.',
  },
  related: [
    'sprint-retrospective',
    'connect-claude-to-project-board',
    'virtual-office-remote-teams',
  ],
};
