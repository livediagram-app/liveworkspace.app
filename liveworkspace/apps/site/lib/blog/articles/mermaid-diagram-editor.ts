import type { BlogArticle } from '../types';

// Checked against main: the Mermaid import (flowcharts, state and ER diagrams only), the Mermaid export (docs in
// tabs/import-tabs and tabs/export-tabs) and drawing one from the command line. Unsupported kinds are named.

const IMPORT = '/help/tabs/import-tabs/';
const EXPORT = '/help/tabs/export-tabs/';
const CLI = 'https://www.livediagram.app/help/developers/cli/livediagram-commands/';
const MCP = '/help/account-and-data/connect-ai-mcp/';
const COMMENTS = '/help/collaboration/comments/';
const NEW_DIAGRAM = 'https://www.livediagram.app/new?template=blank';

export const mermaidDiagramEditor: BlogArticle = {
  slug: 'mermaid-diagram-editor',
  title: 'Turn Mermaid Code Into a Diagram You Can Edit',
  searchTerm: 'mermaid diagram editor',
  description:
    'Paste Mermaid code and get real shapes you can drag, restyle and share. When to keep the code, when to move to a canvas, and how to get Mermaid back out.',
  lede: 'Mermaid is quick to write and hard to nudge. Here is how to have both.',
  summary: 'Paste the code, drag the boxes where you want them, and export Mermaid again.',
  apps: ['livediagram'],
  topic: 'planning',
  published: '2026-12-30',
  updated: '2027-01-02',
  owner: 'livediagram',
  reviewBy: '2027-03-30',
  picture: {
    kind: 'shot',
    src: 'mermaid-diagram.webp',
    alt: 'A checkout flowchart made from pasted Mermaid code in livediagram, each step and decision now a separate shape with its arrows attached.',
    tint: 'livediagram',
  },
  answer: `In livediagram, open Import, choose Mermaid and paste your code. A flowchart, state diagram or ER diagram becomes real shapes, laid out for you, with every connection, label and subgraph kept ([Import](${IMPORT})). Drag, colour and comment on it like anything else. When you need text again, export the tab as Mermaid ([Export](${EXPORT})).`,
  sections: [
    {
      id: 'when-to-switch',
      title: 'Keep the Code, or Move to a Canvas?',
      blocks: [
        {
          kind: 'p',
          text: 'Mermaid is excellent at one thing: living next to code. It sits in a README, GitHub draws it, and a change shows up in a pull request as a line of text. If that is all you need, stay there.',
        },
        {
          kind: 'p',
          text: 'It gets harder when the diagram has to persuade someone. You can’t tell Mermaid to put the customer on the left because that is how your director thinks. So people add invisible links and reorder lines to coax the layout round, which is a strange way to spend an afternoon.',
        },
        {
          kind: 'table',
          head: ['Keep it as Mermaid when', 'Move it to a canvas when'],
          rows: [
            ['It lives in a repository', 'It is going into a meeting or a deck'],
            ['Engineers are the only readers', 'People who don’t read code need to change it'],
            ['The automatic layout is fine', 'Position means something'],
            ['It has under twenty boxes', 'It has grown past what the layout can handle'],
          ],
        },
      ],
    },
    {
      id: 'paste-it',
      title: 'From Code to Canvas',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Copy the code',
              body: 'Take everything from the first line, such as flowchart LR, to the end. Leave the three backticks behind.',
            },
            {
              title: 'Paste it into Import',
              body: `Open a blank diagram, choose Import from the tab’s menu, then Mermaid. Paste the code or drop in a file ([Import](${IMPORT})).`,
            },
            {
              title: 'Move three things',
              body: 'Not thirty. Put the start where people begin reading, pull the main path into a straight line, and push the error cases to one side. The arrows follow.',
            },
            {
              title: 'Use colour once',
              body: 'Pick one meaning, such as “new in this release”, and colour only that. If everything has a colour, nothing stands out.',
            },
          ],
        },
        {
          kind: 'p',
          text: 'No code to hand? Paste these four lines and watch what happens:',
        },
        {
          kind: 'list',
          items: [
            'flowchart LR',
            'A[Basket] --> B{Signed in?}',
            'B -->|Yes| C[Pay]',
            'B -->|No| D[Sign in] --> C',
          ],
        },
      ],
    },
    { id: 'try-it', title: 'Paste Yours In', blocks: [{ kind: 'try' }] },
    {
      id: 'what-works',
      title: 'What Works, and What Doesn’t',
      blocks: [
        {
          kind: 'p',
          text: `Three kinds of Mermaid diagram come in: flowcharts, state diagrams and ER diagrams. Dashed, thick, two-headed and headless lines are kept, along with click links. A subgraph becomes a frame round its boxes, and one inside another works too, up to three deep. ER diagrams get proper crow’s-foot ends ([Import](${IMPORT})).`,
        },
        {
          kind: 'p',
          text: 'Sequence diagrams, Gantt charts, pie charts and Mermaid’s other types aren’t supported. For a sequence diagram written in PlantUML there is a separate PlantUML import. For a Gantt chart you want a planning tool rather than a diagram, because the dates will change next week.',
        },
      ],
    },
    {
      id: 'round-trip',
      title: 'Get Mermaid Back Out',
      blocks: [
        {
          kind: 'p',
          text: `Moving to a canvas isn’t a one-way door. Export the tab as Mermaid and you get flowchart text with every connection in it, and frames written as subgraphs ([Export](${EXPORT})). Paste that into your README and the repository stays in step.`,
        },
        {
          kind: 'p',
          text: 'One warning: Mermaid text holds what connects to what, not where things sit. Your careful layout stays on the canvas, and GitHub will arrange the exported text its own way. Decide which of the two is the real one and say so in the README, in a sentence with a link. If it is the canvas, you can [keep the drawing itself in the repository](/blog/diagram-version-control) and review it as pictures, layout and all.',
        },
        {
          kind: 'p',
          text: `Both directions work from a terminal as well, so a script can turn a .mmd file into a diagram or write one back into your repository ([livediagram commands](${CLI})).`,
        },
      ],
    },
  ],
  faq: [
    {
      question: 'My AI assistant writes Mermaid. Can I use that?',
      answer: `Yes, paste it straight in. If your assistant can connect to other tools, you can skip the pasting: connect it to livediagram and it draws on the canvas itself ([Connect an AI tool](${MCP})).`,
    },
    {
      question: 'Will it look the same as it does on GitHub?',
      answer:
        'The same boxes, words and connections, but not the same picture. The diagram is laid out fresh and takes your tab’s theme, so expect it to look tidier and slightly different.',
    },
    {
      question: 'Does the diagram update if I change the code?',
      answer:
        'No, there is no live link between them. Import the new version into a blank tab, or make the change on the canvas and export again.',
    },
    {
      question: 'Can my team comment on it?',
      answer: `Yes. Share the diagram and people can comment on a single step, which is hard to do on a picture in a README ([Comments](${COMMENTS})).`,
    },
  ],
  try: {
    title: 'Paste Your Mermaid Code',
    body: 'Open a blank diagram, choose Import from the tab’s menu, then Mermaid.',
    action: 'Start a Diagram',
    href: NEW_DIAGRAM,
    app: 'livediagram',
    name: 'Blank diagram',
    hint: 'Flowcharts, state diagrams and ER diagrams.',
  },
  related: ['terraform-diagram', 'er-diagram', 'open-visio-file'],
};
