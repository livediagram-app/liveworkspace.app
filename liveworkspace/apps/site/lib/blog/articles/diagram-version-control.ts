import type { BlogArticle } from '../types';

// Checked against production and the published command line (liveworkspace 0.4.41) on 2027-01-02. Every command and
// file under Set It Up and Change the Diagram was run as written on an empty private repository, and the before and
// after pictures are the ones that run's pull request got. Locking (`in_charge`, connecting GitHub, unlocking) follows
// the help (account-and-data/diagrams-in-github); it was not part of that run.

const HELP = 'https://www.livediagram.app/help';
const KEPT = `${HELP}/account-and-data/diagrams-in-github/`;
const LINK = `${HELP}/developers/repositories/`;
const PICTURES = `${LINK}#diagram-changes-in-pull-requests`;
const PUBLIC = `${LINK}#public-repositories`;
const CLI = `${HELP}/developers/cli/`;
const HISTORY = '/help/collaboration/snapshots/';
const PRO = '/help/account-and-data/pro/';
const NEW_DIAGRAM = 'https://www.livediagram.app/new?template=blank';
const OURS = 'https://github.com/livediagram-app/liveworkspace.app';

export const diagramVersionControl: BlogArticle = {
  slug: 'diagram-version-control',
  title: 'Diagram Version Control: Keep Architecture Diagrams in GitHub',
  searchTerm: 'diagram version control',
  description:
    'Keep your architecture diagrams in your GitHub repo, and see each change before and after on the pull request. Every command to set it up from nothing.',
  lede: 'The diagram in the wiki is out of date because the work happens somewhere else. Move it next to the code.',
  summary: 'Review diagram changes as pictures, beside the code.',
  apps: ['livediagram'],
  topic: 'planning',
  published: '2026-12-31',
  updated: '2027-01-02',
  owner: 'livediagram',
  reviewBy: '2027-04-02',
  picture: {
    kind: 'shot',
    src: 'diagram-version-control.webp',
    alt: 'An architecture diagram in livediagram marked In Review, with a panel showing the pull request it is waiting on and the steps from Locked to Merged.',
    tint: 'livediagram',
  },
  answer: `Keep a copy of each diagram in the repository, beside the code it describes. You still draw by dragging boxes in livediagram. One command writes the diagram’s files, and a GitHub workflow puts a before and after picture on every pull request that changes them ([Diagrams in your repository](${LINK})). If a diagram should only ever change by review, you can lock it too.`,
  sections: [
    {
      id: 'out-of-date',
      title: 'Why the Diagram Is Always Out of Date',
      blocks: [
        {
          kind: 'p',
          text: 'There is an architecture diagram in your wiki. It was right on the day someone drew it. Then a queue was added and a service was split in two. Nobody opened the wiki, because the work was in the repository and the diagram wasn’t.',
        },
        {
          kind: 'p',
          text: 'So put the diagram where the work is. Whoever adds the queue changes the code and the diagram in one pull request, and the reviewer sees both. This one put a queue in front of a shop’s email worker:',
        },
        {
          kind: 'compare',
          before: {
            src: 'diagram-review-before.webp',
            alt: 'Before: a Web App points to a Shop API, which points to an Orders Database and straight to an Email Worker. The arrow to the worker is outlined in red dots, and the worker in amber dashes.',
          },
          after: {
            src: 'diagram-review-after.webp',
            alt: 'After: the Shop API points to a new Email Queue, which points to the Email Worker below it. The queue and its two arrows are outlined in green, and the worker in amber dashes.',
          },
          width: 1000,
          height: 724,
          caption:
            'The pictures from a real pull request, for a made-up shop. Green is added, amber dashes are changed, red dots are removed.',
        },
        {
          kind: 'p',
          text: 'The workflow posts them in a comment and redraws them each time you push. The reviewer doesn’t need a livediagram account, or to read a diagram as text.',
        },
      ],
    },
    {
      id: 'what-goes-in',
      title: 'What Goes in the Repository',
      blocks: [
        {
          kind: 'list',
          items: [
            '`livediagram.toml` says which diagrams belong to this repository. It holds ids and settings, never a password or token.',
            'The `diagrams` folder holds two files for each diagram: the drawing itself, and a short text outline that people and coding agents can read.',
            'A workflow file draws the pictures when a pull request changes a diagram.',
          ],
        },
        {
          kind: 'p',
          text: `We keep our own this way, and the repository is public, so you can see a real one: [our livediagram.toml](${OURS}/blob/main/livediagram.toml), [our workflow](${OURS}/blob/main/.github/workflows/diagram-changes.yml) and [our diagrams](${OURS}/tree/main/docs/diagrams), which are the architecture behind our apps and their database schema.`,
        },
      ],
    },
    {
      id: 'two-ways',
      title: 'Should You Write Diagrams as Code Instead?',
      blocks: [
        {
          kind: 'table',
          head: ['', 'Written as code', 'Drawn, kept in GitHub'],
          rows: [
            ['You edit', 'Text, such as Mermaid', 'The drawing itself'],
            ['The layout is', 'Worked out by the tool', 'Where you put things'],
            ['A reviewer sees', 'Changed lines of text', 'Before and after pictures'],
            ['Best for', 'Small diagrams in a README', 'Diagrams people present and discuss'],
          ],
        },
        {
          kind: 'p',
          text: 'Text is a good answer when a diagram is small and everyone who edits it is an engineer. It gets harder when the layout carries meaning, or when the person with the correction has never opened a Mermaid file. The rest of this guide is for drawn diagrams.',
        },
      ],
    },
    {
      id: 'set-it-up',
      title: 'Set It Up From Nothing',
      blocks: [
        {
          kind: 'p',
          text: 'You need Node 22 or later, a GitHub repository and a free liveworkspace account. Everything from step 3 on is copied from a run on an empty repository.',
        },
        {
          kind: 'steps',
          steps: [
            {
              title: 'Install the command line and sign in',
              body: `Signing in opens your browser. The last command says who you are signed in as ([The CLI](${CLI})).`,
              code: [
                {
                  code: `npm install -g liveworkspace@latest
livediagram auth login
livediagram auth status`,
                },
              ],
            },
            {
              title: 'Have a diagram to keep',
              body: `Use one you already have, or [start a blank one](${NEW_DIAGRAM}) while signed in: a box for each service, an arrow for each call, and a name you will recognise.`,
            },
            {
              title: 'Link it to the repository',
              body: `Run this at the top of your repository, with your diagram’s full name in the quotes. To link a whole folder of diagrams, use \`--folder\` and its name ([Diagrams in your repository](${LINK})).`,
              code: [
                {
                  code: 'livediagram link init --doc "Shop Architecture (Article Demo)" --level files',
                },
                {
                  name: 'livediagram.toml, as it writes it',
                  code: `# This repository's diagrams live in livediagram; see https://www.livediagram.app/help/developers/repositories/
host = "https://www.livediagram.app"

[covers]
documents = ["0a9e24de-990d-440c-964d-9be3ef40268b"]

[mirror]
level = "files"`,
                },
              ],
            },
            {
              title: 'Write the diagram’s files',
              body: 'This makes the `diagrams` folder, with the drawing, its outline and an index.',
              code: [{ code: 'livediagram sync' }],
            },
            {
              title: 'Add the workflow',
              body: `Save this file in your repository. It needs no secrets and no livediagram sign-in ([Pictures on pull requests](${PICTURES})).`,
              code: [
                {
                  name: '.github/workflows/diagram-changes.yml',
                  code: `name: Diagram changes
on:
  pull_request:
    types: [opened, synchronize, reopened, closed]
permissions:
  contents: write
  pull-requests: write
jobs:
  diagrams:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 0
      - uses: livediagram-app/liveworkspace.app/livediagram/apps/cli/github-action@main`,
                },
              ],
            },
            {
              title: 'Commit it all to your default branch',
              body: 'Use a pull request if your branch is protected.',
              code: [
                {
                  code: `git add livediagram.toml diagrams .github
git commit -m "Keep the architecture diagram with the code"
git push -u origin main`,
                },
              ],
            },
          ],
        },
      ],
    },
    { id: 'try-it', title: 'Start With One Diagram', blocks: [{ kind: 'try' }] },
    {
      id: 'change-it',
      title: 'Change the Diagram With the Code',
      blocks: [
        {
          kind: 'steps',
          steps: [
            {
              title: 'Start a branch, then edit both',
              body: 'Change the code as usual. Then open the diagram in livediagram and make the same change there: add the queue, move the arrow.',
              code: [{ code: 'git switch -c add-email-queue' }],
            },
            {
              title: 'Sync and push',
              body: 'The sync writes only what changed.',
              code: [
                {
                  code: `livediagram sync
git add diagrams
git commit -m "Send order emails through a queue"
git push -u origin add-email-queue`,
                },
              ],
            },
            {
              title: 'Open the pull request',
              body: 'Open it on GitHub as you always do, or with GitHub’s command line. Ours had its pictures about a minute later.',
              code: [
                {
                  code: 'gh pr create --title "Send order emails through a queue" --body "Emails no longer wait on the Shop API."',
                },
              ],
            },
          ],
        },
        {
          kind: 'p',
          text: `To see the pictures before you push, commit and run \`livediagram link review origin/main\`. It saves them in a folder called \`livediagram-review\`, which you can delete afterwards ([Pictures on pull requests](${PICTURES})).`,
        },
      ],
    },
    {
      id: 'who-is-in-charge',
      title: 'Who Is in Charge: livediagram or the Repository?',
      blocks: [
        {
          kind: 'p',
          text: 'With the setup above, livediagram is in charge. Anyone who can edit the diagram can change it at any time, and the repository catches up when someone runs a sync. You can turn that round, so the diagram is locked and only changes by pull request.',
        },
        {
          kind: 'table',
          head: ['', 'livediagram in charge', 'The repository in charge'],
          rows: [
            ['To change it', 'Edit it, then sync', 'Unlock, edit, lock, review'],
            ['Who can', 'Anyone who can edit the diagram', 'Anyone who can push'],
            ['A change is final', 'Straight away', 'When it is merged'],
            ['Cost', 'Free', 'Pro'],
            ['Pick it when', 'The diagram is still moving', 'People rely on it being right'],
          ],
        },
        {
          kind: 'p',
          text: `Start with livediagram in charge. Hand over the few diagrams people make decisions from once they have settled. To do that, add \`in_charge = true\` under \`[mirror]\` in \`livediagram.toml\`, merge it into your default branch with the diagram’s files, then open Tools in the editor, choose GitHub and press Connect GitHub. Pick only the repositories you need. Each diagram locks within a minute, or the page says why it didn’t ([Diagrams kept in GitHub](${KEPT})).`,
        },
      ],
    },
    {
      id: 'make-a-change',
      title: 'Unlock, Edit, Lock, Review',
      blocks: [
        {
          kind: 'p',
          text: `Once the repository is in charge, you no longer run a sync. Press Unlock to Edit, and livediagram asks GitHub whether you can push. If you can, the diagram is yours to edit, and everyone else sees your name on it. Make the change, then press Lock and Open Pull Request. The pull request is in your name, and nothing goes straight to your default branch ([Diagrams kept in GitHub](${KEPT})).`,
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
      ],
    },
    {
      id: 'permissions',
      title: 'What the Workflow Is Allowed to Do',
      blocks: [
        {
          kind: 'p',
          text: 'The file asks GitHub for two permissions, and each has one job:',
        },
        {
          kind: 'list',
          items: [
            '`contents: write` saves the pictures on a branch of your repository called `livediagram-previews`. They are removed when the pull request closes.',
            '`pull-requests: write` posts the comment and updates it.',
          ],
        },
        {
          kind: 'p',
          text: `GitHub can’t limit \`contents: write\` to one branch, so protect your default branch if you haven’t already. If your team pins its actions, put a commit’s id in place of \`main\` on the last line. The pictures are drawn from the files in your repository, inside the workflow, with the workflow’s own token ([Pictures on pull requests](${PICTURES})).`,
        },
      ],
    },
    {
      id: 'private-or-public',
      title: 'Private and Public Repositories',
      blocks: [
        {
          kind: 'p',
          text: 'In a private repository, only people who can read the repository can see the diagram’s files and pictures. The setup is the same for both.',
        },
        {
          kind: 'p',
          text: `In a public one, the diagrams are public too. Anyone can read the files, see the pictures and go back through old versions, even after you delete them. The index also lists each diagram’s name and the folder it is in. Before you link a diagram, check it for anything you wouldn’t publish, such as internal addresses or customers’ names ([Public repositories](${PUBLIC})).`,
        },
        {
          kind: 'p',
          text: `Public repositories also get pull requests from forks. GitHub gives those a token that can’t comment, so the pictures are attached to the workflow run instead ([Pictures on pull requests](${PICTURES})).`,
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
            'Ask for the diagram in the same review as the code. “Does the diagram still match?” is a fair question on any pull request that adds a service.',
            'Keep the few diagrams people rely on, such as the system overview and the data flow. Leave sketches and workshop boards out.',
            'Keep each change small. One new queue is easy to review. A redrawn estate gets a thumbs up from someone who didn’t look.',
            'Say why in the pull request’s description. The picture shows what moved, and only you know the reason.',
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Is it free?',
      answer: `Linking a repository, keeping copies of your diagrams in it and the pictures on pull requests are free. Locking diagrams so they change by pull request comes with Pro, on the space the diagram is in ([Pro](${PRO})).`,
    },
    {
      question: 'Why have the pictures gone from an old pull request?',
      answer: `They are removed when it closes, so the branch they are on doesn’t keep growing. To keep them, leave \`closed\` out of \`types\` in the workflow ([Pictures on pull requests](${PICTURES})).`,
    },
    {
      question: 'If we connect GitHub, what can livediagram do in our repository?',
      answer: `Read and write files and open pull requests, only in the repositories you pick. It never pushes to your default branch and can’t change your workflows or settings ([Diagrams kept in GitHub](${KEPT})).`,
    },
    {
      question: 'Can people without GitHub still see a locked diagram?',
      answer:
        'Yes. Anyone you shared it with can open it, comment on it and export it as before. Only changing the boxes, arrows, tabs and slides needs someone who can push.',
    },
    {
      question: 'What if someone unlocks a diagram and goes on holiday?',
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
