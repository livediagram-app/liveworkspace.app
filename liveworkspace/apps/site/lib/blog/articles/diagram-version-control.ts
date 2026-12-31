import type { BlogArticle } from '../types';

// Checked against main: diagrams kept in GitHub (docs in account-and-data/diagrams-in-github), the repository link's
// `in_charge` setting and its pull request pictures (developers/repositories), and that keeping is Pro's. That GitHub
// is asked who may push, that one person edits at a time, and what locks and what doesn't are said as the help says.

const HELP = 'https://www.livediagram.app/help';
const KEPT = `${HELP}/account-and-data/diagrams-in-github/`;
const LINK = `${HELP}/developers/repositories/`;
const PICTURES = `${HELP}/developers/repositories/#diagram-changes-in-pull-requests`;
const CLI = `${HELP}/developers/cli/`;
const HISTORY = '/help/collaboration/snapshots/';
const PRO = '/help/account-and-data/pro/';
const NEW_DIAGRAM = 'https://www.livediagram.app/new?template=blank';

export const diagramVersionControl: BlogArticle = {
  slug: 'diagram-version-control',
  title: 'Diagram Version Control: Review Diagram Changes in Pull Requests',
  searchTerm: 'diagram version control',
  description:
    'Keep architecture diagrams in GitHub: they lock in livediagram, every change opens a pull request, and your team reviews the picture with the code.',
  lede: 'Nobody merges code without a review. The diagram that explains it can have the same.',
  summary: 'Lock your diagrams to a GitHub repository, so every change to one is a pull request.',
  apps: ['livediagram'],
  topic: 'planning',
  published: '2026-12-31',
  updated: '2026-12-31',
  owner: 'livediagram',
  reviewBy: '2027-03-31',
  picture: {
    kind: 'shot',
    src: 'diagram-version-control.webp',
    alt: 'An architecture diagram in livediagram marked In Review, with a panel showing the pull request it is waiting on and the steps from Locked to Merged.',
    tint: 'livediagram',
  },
  answer: `Put the diagram’s file in your repository and make the repository the one in charge. In livediagram, link the repository, set \`in_charge = true\`, and connect GitHub. The diagram then locks. To change it, someone who can push unlocks it, draws, and locks it again, which opens a pull request ([Diagrams kept in GitHub](${KEPT})). You still draw by dragging boxes, and nobody has to learn a diagram language.`,
  sections: [
    {
      id: 'why',
      title: 'Why Put a Diagram Under Version Control?',
      blocks: [
        {
          kind: 'p',
          text: 'Diagrams go wrong quietly. Someone moves an arrow while thinking aloud in a meeting, or deletes a service that was only being renamed. No one is told. Months later the diagram and the system disagree, and nobody can say which of them changed, or why.',
        },
        {
          kind: 'p',
          text: 'Code had this problem and solved it: one agreed version, changes proposed in the open, a second pair of eyes, and a record of who did what. A diagram that describes the code deserves the same, and it is most useful in the same pull request queue your team already reads.',
        },
      ],
    },
    {
      id: 'two-ways',
      title: 'Two Ways to Do It',
      blocks: [
        {
          kind: 'table',
          head: ['', 'Diagrams written as code', 'Diagrams kept in GitHub'],
          rows: [
            ['You edit', 'Text, such as Mermaid', 'The drawing itself'],
            ['The layout is', 'Worked out by the tool', 'Where you put things'],
            ['A change arrives as', 'A commit you write', 'A pull request opened for you'],
            ['Best for', 'Small diagrams beside the code', 'Diagrams people present and discuss'],
            ['Who can change it', 'Anyone who can push', 'Anyone who can push'],
          ],
        },
        {
          kind: 'p',
          text: 'Writing diagrams as text is a good answer when they are small and everyone who edits them is an engineer. It gets harder when the layout carries meaning, or when the person with the correction works in product or support and has never opened a Mermaid file. The rest of this guide is the second way.',
        },
      ],
    },
    {
      id: 'set-it-up',
      title: 'Set It Up in Four Steps',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Link the repository',
              body: `Install the latest [command line](${CLI}) and sign in. In your repository, run \`livediagram link init --level files\` and pick a folder of diagrams from the list, or name a single diagram with \`--doc\`. It writes a small file, \`livediagram.toml\`, with no password or token in it ([Diagrams in your repository](${LINK})).`,
            },
            {
              title: 'Put the repository in charge',
              body: `Add \`in_charge = true\` under \`[mirror]\` in that file, then run \`livediagram sync\` to write each diagram’s file ([Diagrams in your repository](${LINK})).`,
            },
            {
              title: 'Merge both into your default branch',
              body: 'Send the setting and the diagram files in one pull request. Nothing locks until it is merged, so the team can agree to it first.',
            },
            {
              title: 'Connect GitHub',
              body: `In the editor, open Tools, then GitHub, and press Connect GitHub. Pick only the repositories you need. The diagrams lock within a minute, and the page says why if one didn’t ([Diagrams kept in GitHub](${KEPT})).`,
            },
          ],
        },
      ],
    },
    { id: 'try-it', title: 'Start With One Diagram', blocks: [{ kind: 'try' }] },
    {
      id: 'make-a-change',
      title: 'What a Change Looks Like',
      blocks: [
        {
          kind: 'p',
          text: `Say the payments service now writes to a queue. You press Unlock to Edit, and livediagram asks GitHub whether you can push to that repository. If you can, the diagram is yours to edit, and everyone else sees your name on it. You add the queue, then press Lock and Open Pull Request. The pull request is in your name, and it never goes straight to your default branch ([Diagrams kept in GitHub](${KEPT})).`,
        },
        {
          kind: 'p',
          text: 'What happens next depends on the review:',
        },
        {
          kind: 'list',
          items: [
            'Merged: the diagram matches your default branch again, within a minute.',
            `Closed: the diagram goes back to what it was, and your edits stay in [History](${HISTORY}) in case you want them.`,
            'Changes asked for: unlock it and lock it again. The same pull request is updated.',
            'The file changed on both sides: the diagram says Clash and nothing is overwritten. You settle it in the pull request.',
          ],
        },
        {
          kind: 'p',
          text: `Reviewers shouldn’t have to read a diagram as text. Add the GitHub Action and each pull request gets a comment with every changed tab drawn before and after, with what was added, changed and removed outlined ([Pictures on pull requests](${PICTURES})).`,
        },
      ],
    },
    {
      id: 'habits',
      title: 'Habits That Make It Stick',
      blocks: [
        {
          kind: 'list',
          items: [
            'Lock the few diagrams people rely on, such as the system overview and the data flow. Leave sketches and workshop boards free.',
            'Ask for the diagram in the same review as the code. “Does the diagram still match?” is a fair question on any pull request that adds a service.',
            'Keep each change small. One new queue is easy to review. A redrawn estate gets a thumbs up from someone who didn’t look.',
            'Say why in the pull request’s description. The picture shows what moved, and only you know the reason.',
            'Use comments for questions. People can still comment on a locked diagram, so a correction doesn’t need push access to be heard.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Is it free?',
      answer: `Linking a repository and keeping copies of your diagrams in it is free. Locking diagrams so they change by pull request comes with Pro, on the space the diagram is in ([Pro](${PRO})).`,
    },
    {
      question: 'What can livediagram do in our repository?',
      answer: `Read and write files and open pull requests, only in the repositories you pick. It never pushes to your default branch and can’t change your workflows or settings ([Diagrams kept in GitHub](${KEPT})).`,
    },
    {
      question: 'Can people without GitHub still see the diagram?',
      answer:
        'Yes. Anyone you shared it with can open it, comment on it and export it as before. Only changing the boxes, arrows, tabs and slides needs someone who can push.',
    },
    {
      question: 'What if someone unlocks it and goes on holiday?',
      answer: `After an hour with nothing happening, it locks itself again. The version from before comes back, and their edits are kept in [History](${HISTORY}).`,
    },
    {
      question: 'Can we stop later?',
      answer: `Yes. Take the diagram out of \`livediagram.toml\`, or press Disconnect. It unlocks and stays in livediagram as it is ([Diagrams kept in GitHub](${KEPT})).`,
    },
  ],
  try: {
    title: 'Draw the Diagram Worth Reviewing',
    body: 'Start with the one your team argues about most. You can link it to a repository once it is right.',
    action: 'Start a Diagram',
    href: NEW_DIAGRAM,
    app: 'livediagram',
    name: 'Blank diagram',
    hint: 'Your system overview is a good first one.',
  },
  related: ['terraform-diagram', 'mermaid-diagram-editor', 'claude-architecture-diagram'],
};
