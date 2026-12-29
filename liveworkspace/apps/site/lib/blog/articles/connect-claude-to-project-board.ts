import type { BlogArticle } from '../types';

// Checked against main: the one MCP's address and approval page, Claude's custom connector and Claude Code's
// `claude mcp add` (help: account-and-data/connect-ai-mcp/ai-clients), liveplanner's tools (create_plan, add_board,
// change_cards, import_board; connect-ai-mcp "What the AI can do"), liveknowledge's (connecting-an-agent,
// liveknowledge-mcp-tools). livehuddle has no MCP, and the connector is not claimed to be in Claude's directory yet.

const AI_CLIENTS = '/help/account-and-data/connect-ai-mcp/ai-clients/';
const CONNECT = '/help/account-and-data/connect-ai-mcp/';
const KNOWLEDGE_AGENT = 'https://www.liveknowledge.app/help/knowledgebase/connecting-an-agent/';
const KNOWLEDGE_TOOLS = 'https://www.liveknowledge.app/help/developers/liveknowledge-mcp-tools/';

export const connectClaude: BlogArticle = {
  slug: 'connect-claude-to-project-board',
  title: 'Connect Claude to Your Project Board With MCP',
  searchTerm: 'connect claude to project board',
  description:
    'Connect Claude to a liveplanner project board over MCP in two minutes, then ask for a plan in plain words and watch the cards arrive. Free, one address.',
  lede: 'Ask for a plan in plain words and watch the cards arrive. Set up once, then use it in every app.',
  summary:
    'Ask for a plan in plain words and watch the cards arrive. Set up once, then use it in every app.',
  apps: ['liveplanner', 'liveknowledge'],
  topic: 'ai',
  published: '2026-12-29',
  updated: '2026-12-29',
  owner: 'liveplanner',
  reviewBy: '2027-03-29',
  picture: {
    kind: 'shot',
    src: 'claude-board.webp',
    alt: 'A prompt asking Claude to plan a website relaunch, over a liveplanner board with its timeline and cards.',
    tint: 'liveplanner',
    prompt: 'Plan the website relaunch. Launch is 12 January.',
  },
  answer: `Add one address, https://mcp.liveworkspace.app/mcp, to Claude as a custom connector, approve it on the page that opens, and Claude can read and change your liveplanner boards: make a plan, add cards, move them between columns. The same connection reaches your liveknowledge pages, so it can plan from what your team has written down ([Connecting AI Tools](${AI_CLIENTS})).`,
  sections: [
    {
      id: 'what-mcp-is',
      title: 'What MCP Is, in One Paragraph',
      blocks: [
        {
          kind: 'p',
          text: 'The Model Context Protocol (MCP) is a standard way for an AI tool to use other apps. Claude asks the app what it can do, and the app answers with a list of tools, such as “list cards” or “change cards”. When you ask for something, Claude picks the tools that do it. You approve the connection once, and you can make it read-only.',
        },
      ],
    },
    {
      id: 'connect',
      title: 'Connect Claude in Two Minutes',
      blocks: [
        {
          kind: 'p',
          text: `There is one address for every liveworkspace app, and nothing to install: \`https://mcp.liveworkspace.app/mcp\`. You need a free liveworkspace account, so Claude’s work is saved to you ([Connect AI Tools](${CONNECT})).`,
        },
        {
          kind: 'steps',
          steps: [
            {
              title: 'Add it to Claude',
              body: `In Claude on the web, open Settings, then Connectors, and add a custom connector. Name it “liveworkspace” and paste the address as its URL. Claude Desktop uses the same connectors, so it appears there too ([Connecting AI Tools](${AI_CLIENTS})).`,
            },
            {
              title: 'Approve the connection',
              body: 'Choose to connect it. A liveworkspace page opens, titled Connect and Claude’s name. It lists every app, ticked: keep liveplanner and liveknowledge. Switch on Read-only access if Claude should only find and read, then choose Connect.',
            },
            {
              title: 'Ask for a plan',
              body: 'Back in Claude, ask in plain words and name the app, so Claude knows where the work goes: “Make a liveplanner plan for the website relaunch, a Kanban board with a card for each task, launch on 12 January.”',
            },
          ],
        },
        {
          kind: 'p',
          text: `Using Claude Code? Run \`claude mcp add --transport http liveworkspace https://mcp.liveworkspace.app/mcp\` in your terminal, then \`/mcp\` in a session to approve it. Add \`--scope user\` to have it in every project ([Connecting AI Tools](${AI_CLIENTS})).`,
        },
      ],
    },
    {
      id: 'what-claude-can-do',
      title: 'What Claude Can Do on Your Board',
      blocks: [
        {
          kind: 'p',
          text: `liveplanner gives Claude its own tools, named by what they make ([What the AI Can Do](${CONNECT})):`,
        },
        {
          kind: 'list',
          items: [
            'Make a plan from a ready-made one, such as a Kanban board or a budget sheet, then fill it in.',
            'Add a board from a ready-made one (Kanban, Sprint, Bug Triage) or with the columns you name.',
            'Add cards, move them to another column, and change their fields.',
            'Bring in a board from another tool: a Trello JSON export, or an Asana, Jira or Linear CSV.',
            'Read and reply to a card’s comment threads, and work with sheets, forms and automation rules.',
          ],
        },
        {
          kind: 'p',
          text: 'Everything Claude makes lands in your account, and you and your team see each change live, as if a colleague were making it.',
        },
      ],
    },
    {
      id: 'plan-from-knowledge',
      title: 'Plan From What Your Team Knows',
      blocks: [
        {
          kind: 'p',
          text: `A plan is only as good as what it is based on. With liveknowledge ticked on the same connection, Claude can search your team’s pages before it plans: it reads the knowledgebase’s context, searches the pages, and reads each with how far it can be trusted ([Connecting an Agent](${KNOWLEDGE_AGENT})).`,
        },
        {
          kind: 'p',
          text: `Try: “Read our Release Process page in the Handbook knowledgebase, then make a liveplanner board with a card for each step.” Claude can also suggest an edit to a page for a person to accept, so the process stays written down as it changes ([The liveknowledge MCP Tools](${KNOWLEDGE_TOOLS})).`,
        },
      ],
    },
    { id: 'try-it', title: 'Connect Claude', blocks: [{ kind: 'try' }] },
    {
      id: 'prompts',
      title: 'Prompts That Work Well',
      blocks: [
        {
          kind: 'table',
          head: ['Ask', 'What Happens'],
          rows: [
            [
              '“Make a sprint board in liveplanner for the next two weeks.”',
              'A new plan with a Sprint board, ready for cards',
            ],
            [
              '“Move every card about the pricing page to Review.”',
              'Claude lists the cards, then moves the ones that match',
            ],
            [
              '“Import this Trello export as a new board.”',
              'The board arrives as a new tab, its people matched by email',
            ],
            [
              '“Turn the Onboarding page in our knowledgebase into a checklist plan.”',
              'Claude reads the page, then makes a card for each step',
            ],
          ],
        },
      ],
    },
  ],
  faq: [
    {
      question: 'Is it free?',
      answer:
        'Yes. Connecting is free on a free liveworkspace account, and so is every app it reaches. Claude’s own plan is separate.',
    },
    {
      question: 'Can I stop Claude changing things?',
      answer: `Yes. Switch on Read-only access when you approve, and Claude can only find and read. To disconnect, revoke its token in Settings, Developers, API Tokens ([Connecting AI Tools](${AI_CLIENTS})).`,
    },
    {
      question: 'Does it work with other AI tools?',
      answer: `Yes. The same address works in ChatGPT, Cursor, VS Code and any tool that connects to a remote MCP server ([Connecting AI Tools](${AI_CLIENTS})).`,
    },
    {
      question: 'Which apps does the connection reach?',
      answer:
        'One connection reaches livediagram, liveplanner, livedocuments, livedesign and liveknowledge. livehuddle has no MCP tools.',
    },
  ],
  try: {
    title: 'Connect Claude',
    body: 'Every step, the address to copy and prompts that cross apps, on one page.',
    action: 'Connect Your AI',
    href: '/ai',
    app: 'liveplanner',
    note: 'Free, on your liveworkspace account.',
    name: 'Build with AI',
    hint: 'One address for every app. Approve it once, make it read-only if you like.',
  },
  related: ['move-wiki-from-notion', 'process-map', 'sprint-retrospective'],
};
