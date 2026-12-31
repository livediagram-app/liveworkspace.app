import type { ComparisonRow, Faq } from '@liveworkspace/comparisons';

// Our side of the rows most pages share, written once so the six pages cannot drift apart.
export const US = {
  price: 'Free to start. Ask runs on built-in AI, included, or your own key',
  open: 'Yes, MIT-licensed',
  account:
    'Yes: write as a guest, kept in your browser. Verify, Ask and sharing need a free account',
  trust:
    'An owner, a verified tick with a name and a date, and a review that comes due, on every page',
  ask: 'Cited answers from your pages on built-in AI, or a Claude or OpenAI key you add. It says what the pages do not cover',
  agents:
    'An MCP server and a CLI in pages and passages, trust fields on every passage, edits as suggestions unless AI Editing allows more',
  permissions: 'Per knowledgebase: Editor, Participant, Viewer. No page-level permissions',
  search: 'Keyword search over passages. No semantic search',
  mobile: 'In a phone’s browser. No native app',
  integrations:
    'Live embeds from the other liveworkspace apps, Ask over connected items, Automations, a REST API, the MCP server and the CLI',
  publish:
    'Publish to the Web, with Pro: a public, searchable site from saved pages. No custom domain',
};

export const row = (label: string, us: string, them: string): ComparisonRow => ({
  label,
  us,
  them,
});

export const FREE_FAQ: Faq = {
  q: 'Is liveknowledge really free?',
  a: 'It is MIT-licensed open source, and the hosted version is free to start. Ask runs on built-in AI, included at no cost; a team may add its own Claude or OpenAI key instead.',
};

export const COURSES =
  'Courses turn a knowledgebase’s own pages into something a team takes: read a page, answer a few questions on it, and see who has finished, with a course assigned to chosen people.';

export const AGENTS_SECTION = {
  heading: 'Agents as readers',
  paragraphs: [
    'liveknowledge treats an agent as a reader with the same rights as the person it acts for. Its MCP server and command line speak in pages and passages: the pages a team marks Always in Context first, then passages by search, then a whole page when it is needed.',
    'Every passage arrives with how far to trust it: whether the page is verified, when, whether its review is due, and any page it is known to disagree with. By default an agent’s edit lands as a suggestion a person accepts; an Editor’s AI Editing setting decides whether agents may change unverified pages, or any page, themselves. A question no page answered is recorded so someone can write that page.',
  ],
};

export const STRUCTURE_US = 'Knowledgebases, each a page tree up to eight levels deep';
