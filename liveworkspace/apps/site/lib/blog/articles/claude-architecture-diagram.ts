import type { BlogArticle } from '../types';

// Checked against main: the liveworkspace MCP server (its one address, the approval page, read-only access, drawing a
// graph or Mermaid onto a canvas), Diagram Check, exports, and the `cloud-architecture`, `system-architecture` and C4
// templates. Signed-in only, and not in Claude's own directory yet, so it is added by address. The still is the
// template, not something Claude drew, so its alt text says so.

const CONNECT = '/help/account-and-data/connect-ai-mcp/';
const CLIENTS = '/help/account-and-data/connect-ai-mcp/ai-clients/';
const CHECK = 'https://www.livediagram.app/help/canvas/diagram-check/';
const DRAW = 'https://www.livediagram.app/help/canvas/draw-with-ai/';
const IMPORT = '/help/tabs/import-tabs/';
const EXPORT = '/help/tabs/export-tabs/';
const CLOUD = 'https://www.livediagram.app/new?template=cloud-architecture';

export const claudeArchitectureDiagram: BlogArticle = {
  slug: 'claude-architecture-diagram',
  title: 'Draw Architecture Diagrams With Claude',
  searchTerm: 'claude architecture diagram',
  description:
    'Connect Claude to a real canvas and ask for an architecture diagram from your own code. The prompts that work, and how to check what it draws.',
  lede: 'Point Claude at your code, get a diagram you can move and edit, then check it like you would a pull request.',
  summary:
    'Point Claude at your code, get a diagram you can edit, and check it before you trust it.',
  apps: ['livediagram'],
  topic: 'ai',
  published: '2026-12-29',
  updated: '2027-01-02',
  owner: 'livediagram',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'cloud-architecture.webp',
    alt: 'livediagram’s Cloud Architecture template: a food delivery service on AWS, from the customer’s app through an API gateway to services, queues and databases.',
    tint: 'livediagram',
    prompt: 'Read this repository and draw how an order gets from the app to the kitchen.',
  },
  answer: `Add liveworkspace to Claude as a connector, then ask it to draw your system on a livediagram canvas. With Claude Code it can read the repository first, so the boxes come from your code and not from a guess. You get a real diagram, with shapes you can move, rename and share, rather than a picture ([Connecting an AI Tool](${CONNECT})).`,
  sections: [
    {
      id: 'why-a-canvas',
      title: 'Why Not Just Ask for Mermaid?',
      blocks: [
        {
          kind: 'p',
          text: 'You can, and for a five-box sketch in a README it is the right answer. Claude has always been able to write diagram code. The trouble starts at box twelve, when the layout ties itself in a knot and the only way to move one box is to argue with it.',
        },
        {
          kind: 'p',
          text: `Drawing on a canvas means the first draft comes from Claude and the last ten per cent comes from you. Drag the database where people expect it, delete the box that doesn’t matter, and send your team a link. If you have Mermaid already, livediagram imports it, so nothing is wasted ([Import](${IMPORT})).`,
        },
      ],
    },
    {
      id: 'connect',
      title: 'Connect Claude Once',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Add the connector',
              body: 'In Claude, open Settings, then Connectors, and add a custom connector with the address https://mcp.liveworkspace.app/mcp. In Claude Code, run: claude mcp add --transport http liveworkspace https://mcp.liveworkspace.app/mcp',
            },
            {
              title: 'Approve it',
              body: 'A liveworkspace page opens and lists the apps it can use. Leave livediagram ticked. Keep Read-only access off, or Claude will be able to look at diagrams and not draw them.',
            },
            {
              title: 'Check it works',
              body: 'Ask “What diagrams do I have?”. If it answers with real names, you are done.',
            },
          ],
        },
        {
          kind: 'p',
          text: `You need a free liveworkspace account, because what Claude draws is saved to it. Cursor, ChatGPT and others connect the same way ([Steps for Each App](${CLIENTS})).`,
        },
      ],
    },
    {
      id: 'ask-well',
      title: 'Ask for One Question, Not the Whole System',
      blocks: [
        {
          kind: 'p',
          text: '“Draw our architecture” gets you forty boxes and no point. A good diagram answers one question for one reader. Say what the question is, who is reading, and what to leave out:',
        },
        {
          kind: 'table',
          head: ['You Want', 'Ask'],
          rows: [
            [
              'The overview for a new starter',
              '“Read this repository. Draw the services, what stores data, and the outside systems we call. No more than twelve boxes. Leave out tests and tooling.”',
            ],
            [
              'One request, end to end',
              '“Trace what happens when a customer places an order, from the API route to the database. Label each arrow with what is sent.”',
            ],
            [
              'What breaks if this breaks',
              '“Draw everything that depends on the payments service, and mark which calls have no timeout.”',
            ],
            [
              'Before and after',
              '“Draw the queue as it works now on one tab, and with a dead-letter queue on a second.”',
            ],
          ],
        },
        {
          kind: 'p',
          text: 'In Claude Code, add one more line: “Put the file each box comes from in its label, and tell me anything you weren’t sure about.” It turns checking from a memory test into a matter of opening a few files.',
        },
      ],
    },
    { id: 'open-the-template', title: 'Or Start From a Finished One', blocks: [{ kind: 'try' }] },
    {
      id: 'check-it',
      title: 'Check It Like a Pull Request',
      blocks: [
        {
          kind: 'p',
          text: 'A diagram looks finished long before it is right. A neat wrong diagram does more harm than none, because people believe it. Before you share one:',
        },
        {
          kind: 'list',
          items: [
            'Pick three arrows at random and find them in the code. If one is wrong, check them all.',
            'Look for what is missing. Claude draws what it read, so scheduled jobs, manual steps and anything set up in a console tend to be absent.',
            'Check the direction. “A calls B” and “A reads from B’s queue” are easy to swap, and they fail differently.',
            'Ask the person who gets paged. They will find the mistake in about nine seconds.',
          ],
        },
        {
          kind: 'p',
          text: `For the tidying, Diagram Check finds overlapping boxes and arrows that run behind things, and fixes them ([Diagram Check](${CHECK})).`,
        },
      ],
    },
    {
      id: 'keep-it-current',
      title: 'Keep It Current',
      blocks: [
        {
          kind: 'p',
          text: 'This is where the connection pays for itself. When something changes, open Claude and say “We moved emails to a queue. Update the Orders diagram to match.” It edits the diagram you already have, so your layout and your team’s comments stay put. Do it in the same week as the change, while somebody still remembers.',
        },
        {
          kind: 'p',
          text: `Then put the diagram where people will trip over it: export it as an SVG or as Mermaid for the README, with a link to the live one beside it ([Export](${EXPORT})). If your team reviews everything in pull requests, [keep the diagram in the repository](/blog/diagram-version-control) and each change to it arrives with a before and after picture.`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Can Claude see all of my diagrams?',
      answer: `It can reach what your account can reach in the apps you approve. Switch on Read-only access if it should only look, and remove the connection in Settings whenever you like ([Connecting an AI Tool](${CONNECT})).`,
    },
    {
      question: 'Does my code go to liveworkspace?',
      answer:
        'Claude reads your code wherever you run it. liveworkspace receives the diagram Claude draws, with the words in its boxes and arrows. If a service name is a secret, tell Claude to use another one.',
    },
    {
      question: 'Can I do this without connecting anything?',
      answer: `Yes. Draw with AI is in livediagram’s Tools menu: describe the diagram, check the preview and accept it. It uses your AI credits, needs you to be signed in, and can’t read your code, so describe the system yourself ([Draw with AI](${DRAW})).`,
    },
    {
      question: 'Which kind of diagram should I ask for?',
      answer:
        'For most teams, a simple overview and one flow for each thing that matters. If your team knows C4, ask for a container diagram by name. The more formal the notation, the fewer people will read it.',
    },
  ],
  try: {
    title: 'Open the Cloud Architecture Template',
    body: 'A real-looking service on AWS, with its network, queues and databases. No sign-up needed to start.',
    action: 'Use This Template',
    href: CLOUD,
    app: 'livediagram',
    name: 'Cloud Architecture',
    hint: 'Regions, subnets and services already laid out. Rename it into yours.',
  },
  related: ['connect-claude-to-project-board', 'incident-postmortem', 'process-map'],
};
