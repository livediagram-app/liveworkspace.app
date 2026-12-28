// @vitest-environment jsdom

// Insights (docs/specs/030-knowledgebase/insights.md, "Share roles"): one read when the view opens and one
// after each action, every section with its rows or its empty state, and each Editor action per role.
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
  type BoundFunctions,
  type queries,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KnowledgeOverviewResponse } from '@liveknowledge/api-schema';
import { ApiError } from '@liveworkspace/workbench/lib/api/api-error';

const api = vi.hoisted(() => ({
  apiKnowledgeOverview: vi.fn(),
  apiDismissKnowledgeConflict: vi.fn(),
  apiDismissKnowledgeQuestion: vi.fn(),
  apiSetPageKnowledge: vi.fn(),
}));
vi.mock('@/lib/api/knowledge', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/knowledge')>()),
  ...api,
}));
const emailsApi = vi.hoisted(() => ({ apiAskConflictOwners: vi.fn(), apiRemindOwners: vi.fn() }));
vi.mock('@/lib/api/knowledge-emails', () => emailsApi);
const aiEditing = vi.hoisted(() => ({ openAiEditing: vi.fn() }));
vi.mock('@/lib/knowledge-settings/ai-editing-open', async (actual) => ({
  ...(await actual<typeof import('@/lib/knowledge-settings/ai-editing-open')>()),
  ...aiEditing,
}));
const suggestionsApi = vi.hoisted(() => ({
  apiAcceptKnowledgeSuggestion: vi.fn(),
  apiDismissKnowledgeSuggestion: vi.fn(),
}));
vi.mock('@/lib/knowledge-ask/suggestions-api', async (actual) => ({
  ...(await actual<typeof import('@/lib/knowledge-ask/suggestions-api')>()),
  ...suggestionsApi,
}));
const ask = vi.hoisted(() => ({ apiAskKnowledge: vi.fn() }));
vi.mock('@/lib/api/knowledge-ask', () => ask);
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const offline = vi.hoisted(() => ({ value: false }));
vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({
  useIsOfflineDocument: () => offline.value,
}));
const toast = vi.hoisted(() => ({
  error: vi.fn(),
  info: vi.fn(),
  action:
    vi.fn<
      (offer: {
        key: string;
        message: string;
        actions?: { label: string; onSelect: () => void }[];
      }) => void
    >(),
  dismissAction: vi.fn<(key: string) => void>(),
}));
vi.mock('@/hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('@/lib/knowledge/go-to-block', () => ({ BLOCK_HIT_MS: 1600, goToBlock: vi.fn() }));
// The part of the page (a thread, the approval pill) is looked for on a timer for 4 s; it is tested on its own
// (go-to-page-part.test.ts), so here it only records what was asked for, and no timer outlives the test.
const pagePart = vi.hoisted(() => ({ whenPagePart: vi.fn() }));
vi.mock('@/lib/knowledge/go-to-page-part', async (actual) => ({
  ...(await actual<typeof import('@/lib/knowledge/go-to-page-part')>()),
  ...pagePart,
}));

import { ContextBudgetError } from '@/lib/api/knowledge';
import { APPROVAL_PILL_SELECTOR, pageThreadSelector } from '@/lib/knowledge/go-to-page-part';
import { track } from '@/lib/telemetry';
import { goToBlock } from '@/lib/knowledge/go-to-block';
import { closeAiSettings, useAiSettingsOpen } from '@/lib/knowledge-ask/ai-settings-open';
import {
  ROLES,
  chromeValue,
  renderInEditor,
  settleRead,
  type Role,
} from '@/components/ask/test-chrome';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';
import { resetKnowledgeViewTrail } from '@/lib/knowledge-ask/knowledge-view';
import {
  resetInsightsTopic,
  showInsightsTopic,
  type InsightsTopic,
} from '@/lib/knowledge-ask/insights-topic';
import type { EditorChromeStore } from '@/app/document/[id]/EditorContext';
import type { Tab } from '@liveknowledge/document';
import { wantsTitleFocus } from '@/lib/page-title-focus';
import { InsightsView } from './InsightsView';

const VERIFIED_AT = new Date(2026, 10, 8).getTime();
const full = (over: Partial<KnowledgeOverviewResponse> = {}): KnowledgeOverviewResponse => ({
  agents: [
    {
      id: 'a1',
      name: 'Coding Agent',
      door: 'mcp',
      // An Editor's connection: what it writes is AI Editing's (Work Tracker 1542).
      scopes: ['read', 'suggest', 'write'],
      lastSeenAt: Date.now() - 2 * 86_400_000,
      readsThisWeek: 12,
      topPages: [
        { tab: 'p1', title: 'Release Process' },
        { tab: 'p2', title: 'Hotfixes' },
      ],
    },
    { id: 'a2', name: 'CLI', readsThisWeek: 1, topPages: [] },
  ],
  questions: [
    {
      key: 'approve release who',
      question: 'Who approves a release?',
      asked: 4,
      byPeople: 3,
      agents: [{ name: 'Coding Agent', asked: 1 }],
      lastAt: 5,
    },
  ],
  conflicts: [
    {
      id: 'c1',
      question: 'Which day do we release?',
      a: {
        passageId: 'p1:0',
        tab: 'p1',
        firstBlock: 'b7',
        title: 'Release Process',
        text: 'We release on Thursdays.',
        trust: 'verified',
        verifiedAt: VERIFIED_AT,
      },
      b: {
        passageId: 'p2:0',
        tab: 'p2',
        firstBlock: 'b3',
        title: 'Hotfixes',
        text: '<b>We release on Fridays.</b>',
        trust: 'never-verified',
      },
      foundAt: 6,
    },
  ],
  suggestions: [
    {
      id: 's1',
      tab: 'p2',
      title: 'Hotfixes',
      agent: 'Coding Agent',
      reason: 'The release day changed.\nSee the release page.',
      summary: 'The release day changed.',
      kind: 'replace',
      before: 'We release on Fridays.',
      after: 'We release on Thursdays.\nHotfixes go any day.',
      createdAt: 7,
    },
  ],
  context: {
    budget: 8000,
    used: 4410,
    pages: [{ tab: 'p1', title: 'Release Process', tokens: 4410 }],
  },
  reviewEvery: 90,
  health: { verified: 59, reviewDue: 3, neverVerified: 2, total: 64 },
  hasKey: true,
  hasAi: true,
  reviewEmails: { available: true },
  reads: {
    days: Array.from({ length: 14 }, (_, at) => ({
      day: `2026-11-${String(at + 7).padStart(2, '0')}`,
      people: at,
      agents: at % 3,
    })),
    mostRead: [
      { tab: 'p1', title: 'Release Process', people: 30, agents: 12 },
      { tab: 'p2', title: 'Hotfixes', people: 4, agents: 9 },
    ],
  },
  ...over,
});
const empty = (): KnowledgeOverviewResponse =>
  full({
    agents: [],
    questions: [],
    conflicts: [],
    suggestions: [],
    context: { budget: 8000, used: 0, pages: [] },
    health: { verified: 0, reviewDue: 0, neverVerified: 0, total: 0 },
    reads: {
      days: full().reads.days.map((day) => ({ ...day, people: 0, agents: 0 })),
      mostRead: [],
    },
  });

// A date this year reads without its year ("Verified 8 Nov"), so the clock stands in the fixtures' year: on
// the machine's own, every date here grew a year on 1 January. Only Date is faked; timers and waits run as ever.
const TODAY = new Date(2026, 10, 23, 12);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TODAY);
  offline.value = false;
  window.history.replaceState(null, '', '/document/d1?view=insights&topic=attention');
  api.apiKnowledgeOverview.mockResolvedValue(full());
  for (const fn of [
    api.apiDismissKnowledgeConflict,
    api.apiDismissKnowledgeQuestion,
    api.apiSetPageKnowledge,
    suggestionsApi.apiAcceptKnowledgeSuggestion,
    suggestionsApi.apiDismissKnowledgeSuggestion,
  ])
    fn.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  act(() => closeAiSettings());
  window.history.replaceState(null, '', '/document/d1');
  resetInsightsTopic();
  knowledgeSettingsStore.setAiEditing('d1', { level: 'suggest', unverifies: false });
  vi.clearAllMocks();
  vi.useRealTimers();
});

// Each card is on its topic's page (insights.md "The topics"): a test opens Insights at the topic it looks at, as a
// link or a reload would, and `go` moves to another topic in the same view.
async function open(
  role: Role = 'edit',
  over: Record<string, unknown> = {},
  topic: InsightsTopic = 'attention',
) {
  window.history.replaceState(null, '', `/document/d1?view=insights&topic=${topic}`);
  const utils = renderInEditor(<InsightsView />, chromeValue(role, over));
  // The read lands inside act, so the dashboard has subscribed to the settings store before a test changes it
  // (test-chrome.tsx, settleRead).
  await settleRead();
  await waitFor(() =>
    expect(screen.queryByRole('status', { name: 'Loading Insights' })).toBeNull(),
  );
  return utils;
}
const go = (topic: InsightsTopic | null) => act(() => showInsightsTopic(topic, { replace: true }));
const section = (name: string): BoundFunctions<typeof queries> =>
  within(screen.getByRole('region', { name }));
const WHO = { ownerId: 'me', shareCode: null };
const attentionKinds = () =>
  [...document.querySelectorAll<HTMLElement>('[data-attention-item]')].map(
    (li) => li.dataset.attentionItem,
  );
// Needs Attention's containers, a card a kind (Work Tracker 1703).
const kinds = (): BoundFunctions<typeof queries> =>
  within(document.querySelector<HTMLElement>('[data-attention-kinds]')!);

describe('reading it', () => {
  it('asks once when the view opens, and again only after an action', async () => {
    await open();
    expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(1);
    fireEvent.click(section('Pages That Disagree').getByRole('button', { name: 'Not a Conflict' }));
    await waitFor(() => expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(2));
    expect(api.apiDismissKnowledgeConflict).toHaveBeenCalledWith(WHO, 'd1', 'c1');
  });

  it('gives every card a proper empty state, and each Needs Attention container its own', async () => {
    api.apiKnowledgeOverview.mockResolvedValue(empty());
    await open();
    for (const [topic, titles] of [
      ['agents', ['No Agents Yet', 'No Pages in Context Yet']],
      ['health', ['No Pages Yet']],
      ['reads', ['No Reads Yet']],
    ] as const) {
      go(topic);
      for (const title of titles) expect(screen.getByText(title)).toBeTruthy();
      expect(document.querySelectorAll('[data-empty-state]')).toHaveLength(titles.length);
    }
    // Each kind folds to one line in its place, saying what lands there.
    go('attention');
    for (const [title, line] of [
      ['Pages That Disagree', 'Pages are compared when one is verified or saved.'],
      ['Waiting for Approval', 'A page sent for approval shows here until it is decided.'],
      ['Suggested Edits', 'An agent allowed to suggest edits sends its change here'],
      ['Open Comments', 'A comment thread at a page’s foot shows here'],
      ['Open Questions', 'One is logged when Ask finds no page that answers'],
    ] as const) {
      expect(section(title).getByText('None')).toBeTruthy();
      expect(section(title).getByText(new RegExp(`^${line}`))).toBeTruthy();
    }
    // A static sample still shows what an agent sees.
    go('agents');
    expect(
      section('What an Agent Sees').getByLabelText('A sample search result').textContent,
    ).toContain('search_knowledge("release process")');
  });

  it('says so when it cannot be read, and reads it again when asked', async () => {
    api.apiKnowledgeOverview.mockRejectedValueOnce(new Error('down'));
    await open();
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Insights Could Not Be Read');
    fireEvent.click(within(alert).getByRole('button', { name: 'Try Again' }));
    await screen.findByRole('region', { name: 'Pages That Disagree' });
  });

  it('keeps a topic’s way back over the loading placeholders', async () => {
    api.apiKnowledgeOverview.mockReturnValue(new Promise(() => {}));
    window.history.replaceState(null, '', '/document/d1?view=insights&topic=health');
    renderInEditor(<InsightsView />);
    expect(screen.getByRole('status', { name: 'Loading Insights' })).toBeTruthy();
    // The header names the topic, its way back before it (Work Tracker 1543).
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Page Health');
    fireEvent.click(screen.getByRole('button', { name: 'Back to Insights' }));
    expect(window.location.search).toBe('?view=insights');
  });

  it('reads nothing for a knowledgebase kept Offline', async () => {
    offline.value = true;
    renderInEditor(<InsightsView />);
    expect(screen.getByText('No Insights in an Offline Knowledgebase')).toBeTruthy();
    expect(api.apiKnowledgeOverview).not.toHaveBeenCalled();
  });
});

describe('what it shows', () => {
  it('an agent card: its name, how it connects, what it does, its reads and top pages', async () => {
    await open('edit', {}, 'agents');
    const card = within(document.querySelector<HTMLElement>('[data-agent="Coding Agent"]')!);
    expect(card.getByText('Connected')).toBeTruthy();
    expect(card.getByText('Through the MCP server')).toBeTruthy();
    expect(card.getByText('Last seen 2 days ago')).toBeTruthy();
    expect(
      within(card.getByRole('list', { name: 'What it may do' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Reads', 'Suggests Edits']);
    expect(card.getByText('12 pages read this week')).toBeTruthy();
    fireEvent.click(card.getByRole('button', { name: 'Hotfixes' }));
    expect(vi.mocked(goToBlock).mock.calls[0]!.slice(1)).toEqual(['p2', '']);
    go('agents');
    const cli = within(document.querySelector<HTMLElement>('[data-agent="CLI"]')!);
    expect(cli.getByText('Through the command line')).toBeTruthy();
    expect(cli.getByText('1 page read this week')).toBeTruthy();
    // Known only by its reads: it reads, and nothing on a card changes an agent.
    expect(cli.getByRole('list', { name: 'What it may do' }).textContent).toBe('Reads');
    expect(screen.queryByRole('button', { name: /^More for/ })).toBeNull();
  });

  it('an Editor’s agent edits as far as AI Editing allows, the card following a change at once', async () => {
    await open('view', {}, 'agents');
    const chips = () =>
      within(document.querySelector<HTMLElement>('[data-agent="Coding Agent"]')!)
        .getAllByRole('listitem')
        .filter((li) => li.closest('[aria-label="What it may do"]'))
        .map((li) => li.textContent);
    expect(chips()).toEqual(['Reads', 'Suggests Edits']);
    for (const [level, chip] of [
      ['unverified', 'Edits Unverified Pages'],
      ['any', 'Edits Any Page'],
    ] as const) {
      act(() => {
        knowledgeSettingsStore.setAiEditing('d1', { level, unverifies: false });
      });
      expect(chips()).toEqual(['Reads', 'Suggests Edits', chip]);
    }
  });

  it('a conflict: the question and both passages as text, each with its page trust', async () => {
    await open();
    const conflicts = section('Pages That Disagree');
    expect(conflicts.getByText('Which day do we release?')).toBeTruthy();
    expect(conflicts.getByText('Verified 8 Nov')).toBeTruthy();
    expect(conflicts.getByText('Never Verified')).toBeTruthy();
    expect(conflicts.getByText('<b>We release on Fridays.</b>')).toBeTruthy();
    expect(document.querySelector('[data-conflict] b')).toBeNull();
  });

  it('a question: how often it was asked and by whom', async () => {
    await open();
    expect(
      section('Open Questions').getByText('Asked 4 times by people and Coding Agent'),
    ).toBeTruthy();
  });

  it('a suggestion: the page, the agent, the reason and the lines taken out and put in', async () => {
    await open();
    const card = document.querySelector<HTMLElement>('[data-suggestion="s1"]')!;
    expect(card.textContent).toContain('The release day changed.');
    expect([...card.querySelectorAll('del')].map((el) => el.textContent)).toEqual([
      '−Removed: We release on Fridays.',
    ]);
    expect([...card.querySelectorAll('ins')].map((el) => el.textContent)).toEqual([
      '+Added: We release on Thursdays.',
      '+Added: Hotfixes go any day.',
    ]);
  });

  it('Knowledge Health as one labelled bar, its parts sized by their pages, with a legend', async () => {
    await open('edit', {}, 'health');
    const bar = section('Knowledge Health').getByRole('img');
    expect(bar.getAttribute('aria-label')).toBe(
      'Of 64 pages: 59 verified, 3 review due, 2 never verified.',
    );
    const parts = [...bar.querySelectorAll<HTMLElement>('[data-health-part]')];
    expect(parts.map((p) => [p.dataset.healthPart, p.style.flexGrow])).toEqual([
      ['verified', '59'],
      ['reviewDue', '3'],
      ['neverVerified', '2'],
    ]);
    expect(
      within(section('Knowledge Health').getByRole('list', { name: 'Legend' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Verified59', 'Review Due3', 'Never Verified2']);
  });

  it('Always in Context: each page with its size, against the budget', async () => {
    await open('edit', {}, 'agents');
    const context = section('Always in Context');
    expect(context.getByText('4,410 of 8,000 tokens')).toBeTruthy();
    expect(context.getByText('4,410 tokens')).toBeTruthy();
    expect(context.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('4410');
  });

  it('What an Agent Sees, from a real passage when there is one', async () => {
    await open('edit', {}, 'agents');
    const sample =
      section('What an Agent Sees').getByLabelText('A sample search result').textContent;
    expect(sample).toContain('1. Release Process');
    expect(sample).toContain('trust: verified 8 Nov');
    expect(sample).toContain('"We release on Thursdays."');
  });

  it('says nothing of a key when built-in AI checks for conflicts', async () => {
    api.apiKnowledgeOverview.mockResolvedValue(full({ hasKey: false, hasAi: true, conflicts: [] }));
    renderInEditor(<InsightsView />);
    await screen.findByRole('region', { name: 'Pages That Disagree' });
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('with no key and no built-in AI, says so quietly in Pages That Disagree alone', async () => {
    api.apiKnowledgeOverview.mockResolvedValue(
      full({ hasKey: false, hasAi: false, conflicts: [] }),
    );
    const Open = () => <output data-testid="open">{String(useAiSettingsOpen())}</output>;
    renderInEditor(
      <>
        <InsightsView />
        <Open />
      </>,
    );
    await screen.findByRole('region', { name: 'Pages That Disagree' });
    // The key is never a blocker: it is one quiet line in Pages That Disagree alone.
    expect(within(screen.getByRole('note')).getByRole('button')).toBeTruthy();
    expect(section('Pages That Disagree').getByRole('note')).toBeTruthy();
    const note = within(screen.getByRole('note'));
    expect(
      note.getByText(
        "This server has no built-in AI, so finding pages that disagree needs your team's AI key.",
      ),
    ).toBeTruthy();
    fireEvent.click(note.getByRole('button', { name: 'Open AI Settings' }));
    expect(screen.getByTestId('open').textContent).toBe('true');
  });
});

// insights.md "Share roles": everyone sees it; every action below is a writer's (an Editor or a Participant),
// but Change on the AI Editing line and AI Settings, which are an Editor's.
describe.each(ROLES)('as %s', (role) => {
  const editor = role === 'edit';
  const writer = role !== 'view';
  const has = (scope: ReturnType<typeof section>, name: string | RegExp) =>
    scope.queryByRole('button', { name }) !== null;

  it(`${writer ? 'offers' : 'hides'} every writer's action, and shows everything else`, async () => {
    await open(role);
    const conflicts = section('Pages That Disagree');
    expect(has(conflicts, 'Release Process Is Right')).toBe(writer);
    expect(has(conflicts, 'Hotfixes Is Right')).toBe(writer);
    expect(has(conflicts, 'Not a Conflict')).toBe(writer);
    expect(has(conflicts, 'Ask Both Owners')).toBe(writer);
    const questions = section('Open Questions');
    expect(has(questions, 'Draft a Page')).toBe(writer);
    expect(has(questions, 'Dismiss: Who approves a release?')).toBe(writer);
    const suggestions = section('Suggested Edits');
    // Accepting or dismissing a suggested edit is an Editor's alone (as the api's); a Participant opens the page.
    expect(has(suggestions, 'Accept')).toBe(editor);
    expect(has(suggestions, 'Dismiss')).toBe(editor);
    expect(has(suggestions, 'Open the Page')).toBe(true);
    go('health');
    expect(has(section('Knowledge Health'), 'Remind the Owners')).toBe(writer);
    go('agents');
    const context = section('Always in Context');
    expect(has(context, 'Add a Page')).toBe(writer);
    expect(has(context, /Remove .* from Always in Context/)).toBe(writer);
    // The chips and the AI Editing line are everyone's; Change, which opens AI Editing, is an Editor's. No card has
    // a menu (Work Tracker 1542).
    const agent = within(document.querySelector<HTMLElement>('[data-agent="Coding Agent"]')!);
    expect(agent.getByRole('list', { name: 'What it may do' }).textContent).toBe(
      'ReadsSuggests Edits',
    );
    expect(agent.queryByRole('button', { name: 'More for Coding Agent' })).toBeNull();
    expect(section('Agents').getByText(/^AI Editing: Suggest Edits Only\./)).toBeTruthy();
    expect(has(section('Agents'), 'Change AI Editing')).toBe(editor);
    // Everyone signed in may connect an agent, a Viewer's reading (mcp-connect.md "Share roles"): in the header and
    // beside Connected Agents' heading, and see how the key stands.
    expect(screen.getAllByRole('button', { name: 'Connect an Agent' })).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'AI Settings' })).toBeTruthy();
  });

  // Work Tracker 1697, 1701, 1702, 1705: every new list is every role's to see, with nothing to press but a way in.
  it('shows open comments, approvals, whose agent each is, best health and most liked and followed', async () => {
    api.apiKnowledgeOverview.mockResolvedValue(
      full({
        agents: [
          {
            id: 'a1',
            name: 'Claude Code',
            person: { name: 'Thomas Owner', color: '#f97316' },
            readsThisWeek: 2,
            topPages: [],
          },
          {
            id: 'a2',
            name: 'Claude Code',
            person: { name: 'Priya Shah' },
            readsThisWeek: 2,
            topPages: [],
          },
        ],
        openComments: {
          total: 1,
          threads: [
            {
              tab: 'p1',
              title: 'Release Process',
              id: 't1',
              line: 'Is Friday still frozen?',
              author: 'Thomas Owner',
              ai: true,
              agent: 'Claude',
              createdAt: Date.now() - 3 * 86_400_000,
              replies: 2,
            },
          ],
        },
        approvals: {
          total: 1,
          pages: [
            {
              tab: 'p2',
              title: 'Hotfixes',
              requestedAt: Date.now() - 8 * 86_400_000,
              by: { name: 'Priya Shah' },
            },
          ],
        },
        bestHealth: [{ tab: 'p1', title: 'Release Process', score: 92, label: 'healthy' }],
        mostLiked: [
          { tab: 'p1', title: 'Release Process', reactions: 2, emoji: '👍', emojiCount: 2 },
        ],
        mostFollowed: [{ tab: 'p2', title: 'Hotfixes', followers: 3 }],
        edits: {
          days: [
            { day: '2026-12-10', people: 3, agents: 0 },
            { day: '2026-12-11', people: 1, agents: 2 },
          ],
        },
        writers: [{ agent: 'Claude Code', person: { name: 'Priya Shah' }, pages: 4, lastAt: 0 }],
        oneWriter: {
          total: 1,
          pages: [{ tab: 'p2', title: 'Hotfixes', writer: { name: 'Priya Shah' }, lastAt: 0 }],
        },
      }),
    );
    await open(role);
    const attention = kinds();
    const comment = within(document.querySelector<HTMLElement>('[data-open-comment="t1"]')!);
    expect(comment.getByText('Is Friday still frozen?')).toBeTruthy();
    expect(comment.getByText('Claude for Thomas Owner')).toBeTruthy();
    expect(comment.getByText('Opened 3 days ago')).toBeTruthy();
    expect(comment.getByText('2 replies')).toBeTruthy();
    const approval = within(document.querySelector<HTMLElement>('[data-waiting-approval="p2"]')!);
    expect(approval.getByText('Priya Shah')).toBeTruthy();
    expect(approval.getByText('Waiting 8 days')).toBeTruthy();
    // The approval waits on a person, before the agents' and the comments; nothing on either row decides anything.
    expect([...attentionKinds()].slice(0, 4)).toEqual([
      'conflict',
      'approval',
      'suggestion',
      'comment',
    ]);
    expect(has(attention, 'Approve')).toBe(false);
    fireEvent.click(comment.getByRole('button', { name: 'Open the Comment' }));
    expect(vi.mocked(goToBlock).mock.calls.at(-1)!.slice(1)).toEqual(['p1', '']);
    expect(pagePart.whenPagePart.mock.calls.at(-1)![0]).toBe(pageThreadSelector('t1'));
    // Pages showed; back at Needs Attention for the approval.
    go('attention');
    fireEvent.click(
      within(document.querySelector<HTMLElement>('[data-waiting-approval="p2"]')!).getByRole(
        'button',
        { name: 'Open the Approval' },
      ),
    );
    expect(vi.mocked(goToBlock).mock.calls.at(-1)!.slice(1)).toEqual(['p2', '']);
    expect(pagePart.whenPagePart.mock.calls.at(-1)![0]).toBe(APPROVAL_PILL_SELECTOR);
    go('agents');
    // Two agents of one name from two people: two cards, each naming its own person.
    const people = [...document.querySelectorAll<HTMLElement>('[data-agent="Claude Code"]')].map(
      (card) => card.querySelector('p')!.textContent,
    );
    expect(people).toEqual(['Claude Code for Thomas Owner', 'Claude Code for Priya Shah']);
    go('health');
    expect(section('Pages With the Best Health').getByText('Release Process')).toBeTruthy();
    go('reads');
    expect(section('Most Liked').getByText('Release Process')).toBeTruthy();
    expect(section('Most Followed').getByText('3 followers')).toBeTruthy();
    // Writing (Work Tracker 1699, 1700): every role sees who writes, and a one-writer page opens.
    expect(section('Edits Over 14 Days').getByText('Agents made 2 of the 6 edits.')).toBeTruthy();
    expect(
      section('Top Contributors').getByText(/^Claude Code for Priya Shah, 4 pages/),
    ).toBeTruthy();
    fireEvent.click(section('Pages With One Writer').getByRole('button', { name: /^Hotfixes/ }));
    expect(vi.mocked(goToBlock).mock.calls.at(-1)!.slice(1)).toEqual(['p2', '']);
  });

  it('without a key, an Editor gets Open AI Settings and anyone else is told who can add one', async () => {
    api.apiKnowledgeOverview.mockResolvedValue(full({ hasKey: false, hasAi: false }));
    await open(role);
    const note = within(section('Pages That Disagree').getByRole('note'));
    expect(note.queryByRole('button', { name: 'Open AI Settings' }) !== null).toBe(editor);
    expect(
      /Ask an Editor to add one/.test(section('Pages That Disagree').getByRole('note').textContent),
    ).toBe(!editor);
  });
});

describe('an Editor’s actions', () => {
  it('opens the other page to fix, whichever is right', async () => {
    await open();
    const conflicts = section('Pages That Disagree');
    fireEvent.click(conflicts.getByRole('button', { name: 'Release Process Is Right' }));
    // The other page, at the passage that disagrees (it opened the page alone before, at its top).
    expect(vi.mocked(goToBlock).mock.calls[0]!.slice(1)).toEqual(['p2', 'b3']);
    // Pages shows, as a new entry; back on the topic's page, the other side.
    expect(window.location.search).toBe('');
    go('attention');
    fireEvent.click(
      section('Pages That Disagree').getByRole('button', { name: 'Hotfixes Is Right' }),
    );
    expect(vi.mocked(goToBlock).mock.calls[1]!.slice(1)).toEqual(['p1', 'b7']);
  });

  it('dismisses a question, then reads again', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss: Who approves a release?' }));
    await waitFor(() => expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(2));
    expect(api.apiDismissKnowledgeQuestion).toHaveBeenCalledWith(WHO, 'd1', 'approve release who');
  });

  it('drafts a page for a question with one Ask call when there is a key', async () => {
    ask.apiAskKnowledge.mockResolvedValue({
      type: 'done',
      text: 'The release manager.',
      sources: [],
      notUsed: [],
      gaps: [],
      model: 'm',
    });
    const commitTabs = vi.fn();
    await open('edit', { commitTabs });
    fireEvent.click(screen.getByRole('button', { name: 'Draft a Page' }));
    await waitFor(() => expect(commitTabs).toHaveBeenCalledTimes(1));
    expect(ask.apiAskKnowledge.mock.calls[0]![2]).toEqual({
      question: 'Who approves a release?',
      draft: true,
    });
    expect(toast.action.mock.calls[0]![0].message).toBe('Drafted “Who approves a release?”');
  });

  // Work Tracker 1884: with no AI it made a page of the mark and the question alone, left empty.
  it('makes no page and no Ask call when no AI answers here; Write Page makes one to write', async () => {
    api.apiKnowledgeOverview.mockResolvedValue(full({ hasKey: false, hasAi: false }));
    // As the editor does: the tree commits, and the store holds the new page only after the next render.
    let store: EditorChromeStore | null = null;
    const commitTabs = vi.fn((map: (tabs: Tab[]) => Tab[]) => {
      setTimeout(() => store!.set({ ...store!.get(), tabs: map(store!.get().tabs) }), 0);
    });
    store = (await open('edit', { commitTabs })).store;
    fireEvent.click(screen.getByRole('button', { name: 'Draft a Page' }));
    await waitFor(() => expect(toast.action).toHaveBeenCalledTimes(1));
    expect(ask.apiAskKnowledge).not.toHaveBeenCalled();
    expect(commitTabs).not.toHaveBeenCalled();
    const offer = toast.action.mock.calls[0]![0];
    expect(offer.message).toBe(
      'No draft for “Who approves a release?”. No AI is set up here to write one.',
    );
    act(() => offer.actions![0]!.onSelect());
    expect(commitTabs).toHaveBeenCalledTimes(1);
    // The toast closes; once the page is in the store it opens, Pages showing, the caret asked into its title.
    expect(toast.dismissAction).toHaveBeenCalledWith(offer.key);
    await waitFor(() => expect(vi.mocked(goToBlock)).toHaveBeenCalled());
    const added = vi.mocked(goToBlock).mock.calls.at(-1)![1];
    expect(store.get().tabs.find((t) => t.id === added)?.name).toBe('Who approves a release?');
    expect(window.location.search).toBe('');
    expect(wantsTitleFocus(added)).toBe(true);
    // The question settles and Insights reads again, so its row leaves at once.
    await waitFor(() =>
      expect(api.apiDismissKnowledgeQuestion).toHaveBeenCalledWith(WHO, 'd1', 'approv releas'),
    );
    await waitFor(() => expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(2));
  });

  it('accepts and dismisses a suggestion, and says in words when one no longer fits', async () => {
    await open();
    fireEvent.click(section('Suggested Edits').getByRole('button', { name: 'Accept' }));
    await waitFor(() => expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(2));
    expect(suggestionsApi.apiAcceptKnowledgeSuggestion).toHaveBeenCalledWith(WHO, 'd1', 's1');
    fireEvent.click(section('Suggested Edits').getByRole('button', { name: 'Dismiss' }));
    await waitFor(() =>
      expect(suggestionsApi.apiDismissKnowledgeSuggestion).toHaveBeenCalledWith(WHO, 'd1', 's1'),
    );
    await waitFor(() => expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(3));
    suggestionsApi.apiAcceptKnowledgeSuggestion.mockRejectedValue(
      new ApiError('accept suggestion', 409, 'suggestion_stale'),
    );
    fireEvent.click(section('Suggested Edits').getByRole('button', { name: 'Accept' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The page has changed since this was suggested',
    );
    expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(3);
  });

  it('a stale accept is one request, said on its row, which then offers Open the Page and Dismiss', async () => {
    // Work Tracker 2022: the refusal was said above the sections only, out of view in a list scrolled to the row.
    suggestionsApi.apiAcceptKnowledgeSuggestion.mockRejectedValue(
      new ApiError('accept suggestion', 409, 'suggestion_stale'),
    );
    await open();
    fireEvent.click(section('Suggested Edits').getByRole('button', { name: 'Accept' }));
    const said = await section('Suggested Edits').findByRole('alert');
    expect(said.textContent).toContain(
      'The page has changed since this was suggested, so it no longer fits.',
    );
    expect(said.closest('[data-suggestion="s1"]')).toBeTruthy();
    expect(suggestionsApi.apiAcceptKnowledgeSuggestion).toHaveBeenCalledTimes(1);
    // Accept can no longer work, so it goes; the row's way on stays.
    const row = within(said.closest<HTMLElement>('[data-suggestion="s1"]')!);
    expect(row.queryByRole('button', { name: 'Accept' })).toBeNull();
    expect(row.getByRole('button', { name: 'Open the Page' })).toBeTruthy();
    expect(row.getByRole('button', { name: 'Dismiss' })).toBeTruthy();
    // Not above the sections as well, and the overview is not read again for a refusal.
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(1);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('a refused accept for any other reason keeps Accept, and each press is one request', async () => {
    suggestionsApi.apiAcceptKnowledgeSuggestion.mockRejectedValue(
      new ApiError('accept suggestion', 403, 'forbidden'),
    );
    await open();
    fireEvent.click(section('Suggested Edits').getByRole('button', { name: 'Accept' }));
    expect((await section('Suggested Edits').findByRole('alert')).textContent).toBe(
      'Only an Editor can do this.',
    );
    await waitFor(() =>
      expect(
        section('Suggested Edits')
          .getByRole('button', { name: 'Accept' })
          .getAttribute('aria-busy'),
      ).toBeNull(),
    );
    fireEvent.click(section('Suggested Edits').getByRole('button', { name: 'Accept' }));
    await waitFor(() =>
      expect(suggestionsApi.apiAcceptKnowledgeSuggestion).toHaveBeenCalledTimes(2),
    );
    expect(await section('Suggested Edits').findByRole('alert')).toBeTruthy();
    expect(suggestionsApi.apiAcceptKnowledgeSuggestion).toHaveBeenCalledTimes(2);
  });

  it('adds a page to Always in Context from the page picker, and takes one out', async () => {
    await open('edit', {}, 'agents');
    fireEvent.click(section('Always in Context').getByRole('button', { name: 'Add a Page' }));
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Add a Page to Always in Context' }),
    );
    // The page already in is there, dimmed, saying why.
    const already = dialog.getByRole('option', { name: /Release Process/ });
    expect(already.getAttribute('aria-disabled')).toBe('true');
    expect(already.textContent).toContain('Already In');
    fireEvent.click(dialog.getByRole('option', { name: 'Hotfixes' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Add to Context' }));
    await waitFor(() =>
      expect(api.apiSetPageKnowledge).toHaveBeenCalledWith(WHO, 'd1', 'p2', { context: true }),
    );
    await waitFor(() => expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(2));
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Release Process from Always in Context' }),
    );
    await waitFor(() =>
      expect(api.apiSetPageKnowledge).toHaveBeenCalledWith(WHO, 'd1', 'p1', { context: false }),
    );
  });

  it('refuses a page that would pass the budget, in words', async () => {
    api.apiSetPageKnowledge.mockRejectedValue(
      new ContextBudgetError('set knowledge', { tokens: 4000, used: 4410, budget: 8000 }),
    );
    await open('edit', {}, 'agents');
    fireEvent.click(section('Always in Context').getByRole('button', { name: 'Add a Page' }));
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Add a Page to Always in Context' }),
    );
    fireEvent.click(dialog.getByRole('option', { name: 'Hotfixes' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Add to Context' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'This page is 4,000 tokens and 4,410 of 8,000 are in use. Take another page out of Always in Context first.',
    );
  });

  it('opens the Connect view from Connect an Agent, for every role', async () => {
    for (const role of ['edit', 'view'] as const) {
      window.history.replaceState(null, '', '/document/d1?view=insights');
      const { unmount } = await open(role);
      fireEvent.click(screen.getAllByRole('button', { name: 'Connect an Agent' })[0]!);
      expect(window.location.search).toBe('?view=connect');
      expect(track).toHaveBeenCalledWith('UI', 'Opened', 'ConnectAgent');
      expect(screen.queryByRole('dialog')).toBeNull();
      unmount();
    }
  });
});

// insights.md "What agents may change": AI Editing is the one control (Work Tracker 1542), said under Connected
// Agents, and an Editor's Change opens its dialog. No card allows or stops an agent.
// insights.md "Header": no Connect an Agent where no agent can connect.
describe('Connect an Agent where no agent can connect', () => {
  it('is not drawn signed out', async () => {
    await open('view', { accountUserId: null }, 'agents');
    expect(screen.queryByRole('button', { name: 'Connect an Agent' })).toBeNull();
    expect(section('Agents').getByText('Coding Agent')).toBeTruthy();
  });

  it('is not drawn for a knowledgebase kept Offline', () => {
    offline.value = true;
    window.history.replaceState(null, '', '/document/d1?view=insights');
    renderInEditor(<InsightsView />);
    expect(screen.queryByRole('button', { name: 'Connect an Agent' })).toBeNull();
  });
});

describe('what agents may change', () => {
  const line = () => document.querySelector<HTMLElement>('[data-ai-editing-line]')!;

  it('names the level, follows a change of it, and opens AI Editing from Change', async () => {
    await open('edit', {}, 'agents');
    expect(line().textContent).toBe(
      'AI Editing: Suggest Edits Only. It sets what every connected agent may change, within its person’s role.Change',
    );
    act(() => {
      knowledgeSettingsStore.setAiEditing('d1', { level: 'any', unverifies: false });
    });
    expect(line().dataset.aiEditingLine).toBe('any');
    expect(line().textContent).toContain('AI Editing: Edit Any Page.');
    fireEvent.click(within(line()).getByRole('button', { name: 'Change AI Editing' }));
    expect(aiEditing.openAiEditing).toHaveBeenCalledOnce();
    expect(document.body.textContent).not.toMatch(/Allow Writing|Stop Writing/);
  });
});

// insights.md "A topic's page" (Work Tracker 1543): the header names the topic, its way back to the dashboard before
// it; the dashboard keeps Insights and the way out of the view.
describe('the header on a topic’s page', () => {
  const heading = () => screen.getByRole('heading', { level: 1 }).textContent;

  it('names the topic with a way back to Insights, from a link or a reload, and Insights on the dashboard', async () => {
    resetKnowledgeViewTrail();
    await open('view', {}, 'agents');
    expect(heading()).toBe('Connected Agents');
    // No BackBar in the page: its cards start at the top.
    expect(document.querySelector('[data-insights] nav')).toBeNull();
    const back = screen.getByRole('button', { name: 'Back to Insights' });
    fireEvent.click(back);
    await waitFor(() => expect(window.location.search).toBe('?view=insights'));
    expect(heading()).toBe('Insights');
    // The dashboard's chevron is the way out of the view, to Pages when Insights was opened by its link.
    expect(screen.getByRole('button', { name: 'Back to Pages' })).toBeTruthy();
  });
});

// insights.md "Pages that disagree", "Knowledge Health": the two emails an Editor asks for.
describe('emailing the owners', () => {
  const health = () => section('Knowledge Health');
  const conflicts = () => section('Pages That Disagree');

  it('asks both owners of a conflict, says what was sent, and shows when in the button’s place', async () => {
    emailsApi.apiAskConflictOwners.mockResolvedValue({ outcome: 'sent', sent: 2, owners: 2 });
    await open();
    const asked = new Date(2026, 10, 14).getTime();
    const [conflict] = full().conflicts;
    api.apiKnowledgeOverview.mockResolvedValue(
      full({ conflicts: [{ ...conflict!, askedAt: asked }] }),
    );
    fireEvent.click(conflicts().getByRole('button', { name: 'Ask Both Owners' }));
    await waitFor(() => expect(toast.info).toHaveBeenCalledWith('Sent to 2 owners.'));
    expect(emailsApi.apiAskConflictOwners).toHaveBeenCalledWith(WHO, 'd1', 'c1');
    await waitFor(() =>
      expect(conflicts().queryByRole('button', { name: 'Ask Both Owners' })).toBeNull(),
    );
    expect(conflicts().getByText(/^Owners asked 14 Nov/)).toBeTruthy();
  });

  it('reminds the owners, and says so when they were already reminded this week', async () => {
    emailsApi.apiRemindOwners.mockResolvedValue({
      outcome: 'already_sent',
      sentAt: new Date(2026, 10, 18).getTime(),
      nextAt: new Date(2026, 10, 25).getTime(),
    });
    await open('edit', {}, 'health');
    fireEvent.click(health().getByRole('button', { name: 'Remind the Owners' }));
    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith(
        expect.stringMatching(
          /^The owners were already reminded this week\. They can be reminded again on 25 Nov/,
        ),
      ),
    );
    expect(emailsApi.apiRemindOwners).toHaveBeenCalledWith(WHO, 'd1');
    // The toast is said inside the action and the overview re-read follows it on a later render, so wait for it.
    await waitFor(() => expect(api.apiKnowledgeOverview).toHaveBeenCalledTimes(2));
  });

  it('shows when the owners were reminded instead of the button, for a week', async () => {
    api.apiKnowledgeOverview.mockResolvedValue(
      full({ reviewEmails: { available: true, remindedAt: Date.now() - 86_400_000 } }),
    );
    await open('edit', {}, 'health');
    expect(health().queryByRole('button', { name: 'Remind the Owners' })).toBeNull();
    expect(health().getByText(/^Owners reminded /)).toBeTruthy();
  });

  it('says a refusal above the sections', async () => {
    emailsApi.apiRemindOwners.mockRejectedValue(new ApiError('remind owners', 403, 'forbidden'));
    await open('edit', {}, 'health');
    fireEvent.click(health().getByRole('button', { name: 'Remind the Owners' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Only a signed-in Editor can email the owners.',
    );
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('draws neither button where no email is sent, for a guest, or with every page verified', async () => {
    api.apiKnowledgeOverview.mockResolvedValue(full({ reviewEmails: { available: false } }));
    // Ask Both Owners is on Needs Attention's page, Remind the Owners on Page Health's.
    const neither = () => {
      go('attention');
      expect(screen.getByText('Which day do we release?')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Ask Both Owners' })).toBeNull();
      go('health');
      expect(screen.getByRole('region', { name: 'Knowledge Health' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Remind the Owners' })).toBeNull();
    };
    const first = await open();
    neither();
    first.unmount();
    api.apiKnowledgeOverview.mockResolvedValue(full());
    const guest = await open('edit', { accountUserId: null });
    neither();
    guest.unmount();
    api.apiKnowledgeOverview.mockResolvedValue(
      full({ health: { verified: 64, reviewDue: 0, neverVerified: 0, total: 64 } }),
    );
    await open('edit', {}, 'health');
    expect(screen.queryByRole('button', { name: 'Remind the Owners' })).toBeNull();
    go('attention');
    expect(screen.getByRole('button', { name: 'Ask Both Owners' })).toBeTruthy();
  });
});
