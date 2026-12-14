// @vitest-environment jsdom

// The Insights dashboard (docs/specs/030-knowledgebase/blueprints/insights-ui.md "The dashboard"): the four topic
// tiles, their figures, previews and marks; a tile opening its page by the address, Back and the header's way back (the
// dashboard where it was left); AI Editing read live into the agents' chips and "may write"; a reload at
// a topic and at a filter; Needs Attention's figure tiles pressed and unpressed; the caps and Show All; Most Read and
// Not Read on their pages.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KnowledgeOverviewResponse, KnowledgeQuestion } from '@liveknowledge/api-schema';
import type { AskRights } from '@/lib/knowledge-ask/ask-rights';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';
import { backToInsightsDashboard, resetInsightsTopic } from '@/lib/knowledge-ask/insights-topic';
import { resetKnowledgeViewTrail } from '@/lib/knowledge-ask/knowledge-view';
import { track } from '@/lib/telemetry';
import { InsightsDashboard, type DashboardActions } from './InsightsDashboard';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const question = (n: number, asked = n): KnowledgeQuestion => ({
  key: `q${n}`,
  question: `Question number ${n}?`,
  asked,
  byPeople: asked,
  agents: [],
  lastAt: n,
});

const overview = (over: Partial<KnowledgeOverviewResponse> = {}): KnowledgeOverviewResponse => ({
  agents: [
    {
      id: 'a1',
      name: 'Coding Agent',
      scopes: ['read', 'suggest', 'write'],
      readsThisWeek: 3,
      topPages: [],
    },
    { id: 'a2', name: 'CLI', readsThisWeek: 1, topPages: [] },
  ],
  questions: [question(1), question(2, 5)],
  conflicts: [],
  suggestions: [],
  context: { budget: 8000, used: 0, pages: [] },
  health: { verified: 2, reviewDue: 1, neverVerified: 0, total: 3 },
  reviewEvery: 90,
  hasKey: true,
  hasAi: true,
  reviewEmails: { available: false },
  reads: {
    // Seven quiet days, then a week of 3 people and 1 agent a day.
    days: Array.from({ length: 14 }, (_, at) => ({
      day: `2026-11-${String(at + 7).padStart(2, '0')}`,
      people: at < 7 ? 0 : 3,
      agents: at < 7 ? 0 : 1,
    })),
    mostRead: [
      { tab: 'p1', title: 'Release Process', people: 20, agents: 4 },
      { tab: 'p2', title: '', people: 1, agents: 0 },
    ],
  },
  ...over,
});

const RIGHTS: AskRights = {
  askOff: null,
  manageAi: true,
  makePages: true,
  resolve: true,
  acceptSuggestions: true,
  context: true,
  manageAgents: true,
  emailOwners: true,
};

const SUGGESTION = {
  id: 's1',
  tab: 'p1',
  title: 'Release Process',
  agent: 'CLI',
  reason: 'Fix the day.',
  summary: 'Fix the day.',
  kind: 'replace' as const,
  before: 'Friday',
  after: 'Thursday',
  createdAt: 1,
};

// The knowledgebase drawn, under Edit Unverified Pages unless a test sets another level.
const KB = 'kb-dash';
const aiEditingIs = (level: 'suggest' | 'unverified' | 'any') =>
  knowledgeSettingsStore.setAiEditing(KB, { level, unverifies: false });
beforeEach(() => {
  aiEditingIs('unverified');
});

function draw(data = overview(), rights = RIGHTS) {
  // The period the read says, as the live store holds it for an open knowledgebase.
  knowledgeSettingsStore.set(KB, data.reviewEvery);
  const actions = Object.fromEntries(
    [
      'openPage',
      'connect',
      'openAiSettings',
      'dismissConflict',
      'askOwners',
      'draft',
      'dismissQuestion',
      'accept',
      'dismissSuggestion',
      'remindOwners',
      'addContext',
      'removeContext',
    ].map((name) => [name, vi.fn()]),
  ) as unknown as DashboardActions & Record<string, ReturnType<typeof vi.fn>>;
  render(
    <div data-insights="">
      <InsightsDashboard
        overview={data}
        documentId={KB}
        rights={rights}
        busy={new Set()}
        drafting={null}
        canEmailOwners={false}
        now={Date.UTC(2026, 10, 20)}
        actions={actions}
      />
    </div>,
  );
  return actions;
}

/** The address a topic's page is at, as a reload or a link would have it. */
const at = (query: string) =>
  window.history.replaceState(null, '', `/document/d1?view=insights${query}`);
const tile = (name: RegExp) => screen.getByRole('button', { name });
const region = (name: string) => screen.getByRole('region', { name });
// Needs Attention's containers (Work Tracker 1703), and one kind's.
const attention = () => document.querySelector<HTMLElement>('[data-attention-kinds]')!;
const kindCard = (kind: string) =>
  document.querySelector<HTMLElement>(`[data-ai-section="ai-attention-${kind}"]`);
const topicTile = (topic: string) =>
  document.querySelector<HTMLElement>(`[data-topic-tile="${topic}"]`)!;

beforeEach(() => at(''));
afterEach(() => {
  cleanup();
  resetInsightsTopic();
  resetKnowledgeViewTrail();
  vi.clearAllMocks();
});

describe('the dashboard', () => {
  it('draws a tile a topic, in order, each opening its page', () => {
    draw();
    expect(
      [...document.querySelectorAll<HTMLElement>('[data-topic-tile]')].map(
        (t) => t.dataset.topicTile,
      ),
    ).toEqual(['attention', 'health', 'reads', 'agents']);
    expect(
      ['Open Needs Attention', 'Open Page Health', 'Open Reading', 'Open Connected Agents'].map(
        (name) => screen.getByRole('button', { name }).dataset.topicOpen,
      ),
    ).toEqual(['attention', 'health', 'reads', 'agents']);
    // Each tile is named by its topic.
    expect(region('Needs Attention')).toBe(topicTile('attention'));
  });

  it('Needs Attention: how many wait, the three counts and the most urgent first', () => {
    draw(overview({ suggestions: [SUGGESTION] }));
    const card = within(topicTile('attention'));
    expect(card.getByText('3')).toBeTruthy();
    expect(card.getByText('waiting for someone, most urgent first')).toBeTruthy();
    expect(card.getByRole('button', { name: 'Questions: 2' })).toBeTruthy();
    expect(card.getByRole('button', { name: 'Disagreements: 0' })).toBeTruthy();
    expect(card.getByRole('button', { name: 'Suggested Edits: 1' })).toBeTruthy();
    expect(
      within(card.getByRole('list', { name: 'Most urgent' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Release Process: Fix the day.', 'Question number 2?', 'Question number 1?']);
    expect(topicTile('attention').querySelector('[data-attention]')).not.toBeNull();
  });

  // Work Tracker 1701: open comments and waiting approvals counted, each a button opening its filter.
  it('Needs Attention counts open comments and waiting approvals, each opening its filter', () => {
    draw(
      overview({
        questions: [],
        openComments: {
          total: 60,
          threads: [
            {
              tab: 'p1',
              title: 'Release Process',
              id: 't1',
              line: 'Is Friday still frozen?',
              author: 'Priya',
              createdAt: 5,
              replies: 0,
            },
          ],
        },
        approvals: {
          total: 1,
          pages: [{ tab: 'p2', title: 'Holidays', requestedAt: 1 }],
        },
      }),
    );
    const card = within(topicTile('attention'));
    expect(card.getByText('61')).toBeTruthy();
    expect(card.getByRole('button', { name: 'Comments: 60' })).toBeTruthy();
    expect(
      within(card.getByRole('list', { name: 'Most urgent' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Holidays: waiting for approval', 'Release Process: Is Friday still frozen?']);
    // The rest of the 60 are counted, past the 50 the read carries.
    expect(card.getByText('59 more')).toBeTruthy();
    fireEvent.click(card.getByRole('button', { name: 'Approvals: 1' }));
    expect(window.location.search).toBe('?view=insights&topic=attention&show=approvals');
    cleanup();
    at('');
    draw(overview({ questions: [] }));
    fireEvent.click(screen.getByRole('button', { name: 'Comments: 0' }));
    expect(window.location.search).toBe('?view=insights&topic=attention&show=comments');
  });

  it('Needs Attention past three says how many more, and with none what lands there', () => {
    draw(overview({ questions: Array.from({ length: 5 }, (_, n) => question(n + 1)) }));
    expect(within(topicTile('attention')).getByText('2 more')).toBeTruthy();
    cleanup();
    draw(overview({ questions: [] }));
    const card = within(topicTile('attention'));
    expect(card.getByText('Nothing waiting for anyone')).toBeTruthy();
    expect(card.getByText(/land here/)).toBeTruthy();
    expect(topicTile('attention').querySelector('[data-attention]')).toBeNull();
  });

  // Work Tracker 1694: the average leads, its gauge the picture, pages verified the line under it.
  it('Page Health: the average health with its word, verified as the second line, the lowest pages and the pages nobody read', () => {
    draw(
      overview({
        health: { verified: 2, reviewDue: 1, neverVerified: 0, total: 3, average: 71 },
        lowHealth: [
          {
            tab: 'l1',
            title: 'Old Page',
            score: 30,
            label: 'needs-work',
            reason: 'Never verified',
          },
        ],
        notRead: { pages: [], total: 4 },
      }),
    );
    const card = within(topicTile('health'));
    expect(card.getByText('71')).toBeTruthy();
    expect(card.getByText('Fair')).toBeTruthy();
    expect(card.getByText('average health across 3 pages')).toBeTruthy();
    expect(card.getByText('66% of pages verified: 2 verified, 1 due')).toBeTruthy();
    expect(card.getByRole('list', { name: 'Lowest health' }).textContent).toContain('Old Page');
    expect(card.getByText('4 pages not read in 90 days')).toBeTruthy();
    // The gauge fills to the average in the word's colour.
    const gauge = topicTile('health').querySelector<HTMLElement>('[data-health-gauge]')!;
    expect(gauge.dataset.healthGauge).toBe('fair');
    expect(gauge.style.width).toBe('71%');
    expect(topicTile('health').querySelector('[data-tile-visual="verified"]')).toBeNull();
    expect(topicTile('health').querySelector('[data-attention]')).not.toBeNull();
    const about = screen
      .getByRole('button', { name: 'Open Page Health' })
      .getAttribute('aria-describedby')!;
    expect(document.getElementById(about)!.textContent).toContain(
      'Average health 71 of 100, Fair. 66% of pages verified: 2 verified, 1 due.',
    );
  });

  it('Page Health with every page healthy, or no pages, says so', () => {
    draw(overview({ lowHealth: [] }));
    expect(within(topicTile('health')).getByText('Every page scores 75 or more.')).toBeTruthy();
    cleanup();
    draw(
      overview({
        lowHealth: [],
        health: { verified: 0, reviewDue: 0, neverVerified: 0, total: 0 },
      }),
    );
    expect(within(topicTile('health')).getByText('None')).toBeTruthy();
    expect(within(topicTile('health')).getByText('No pages yet')).toBeTruthy();
    // No NaN, no 0%: no word, the gauge's bare track and no verified line.
    expect(topicTile('health').textContent).not.toMatch(/NaN|0%/);
    expect(topicTile('health').querySelector('[data-health-gauge]')).toBeNull();
    expect(topicTile('health').querySelector('[data-tile-visual="health"]')).not.toBeNull();
    expect(topicTile('health').querySelector('[data-verified-line]')).toBeNull();
    // No pages: none to call healthy.
    expect(within(topicTile('health')).queryByText('Every page scores 75 or more.')).toBeNull();
  });

  it('Page Health under a Review Period of Never leads with the average, and no bar', () => {
    draw(
      overview({
        reviewEvery: 'never',
        health: { verified: 2, reviewDue: 1, neverVerified: 0, total: 3, average: 74 },
      }),
    );
    const card = within(topicTile('health'));
    expect(card.getByText('74')).toBeTruthy();
    expect(card.getByText('average health across 3 pages')).toBeTruthy();
    // The verified line is hidden; the average and its gauge stay.
    expect(topicTile('health').querySelector('[data-verified-line]')).toBeNull();
    expect(topicTile('health').querySelector('[data-health-gauge]')).not.toBeNull();
    expect(topicTile('health').querySelector('[data-attention]')).toBeNull();
  });

  it('Reading: the week, said apart and as a sparkline, and the pages read most', () => {
    draw(
      overview({
        requiredReading: [{ tab: 'r1', title: 'Rules', audience: 'everyone', done: 1, total: 4 }],
      }),
    );
    const card = within(topicTile('reads'));
    expect(card.getByText('28')).toBeTruthy();
    expect(topicTile('reads').textContent).toContain('21 by people');
    expect(topicTile('reads').textContent).toContain('7 by agents');
    expect(
      within(card.getByRole('list', { name: 'Read most this week' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Release Process24 reads', 'Untitled Page1 read']);
    expect(card.getByText('1 page asked to be read')).toBeTruthy();
    const about = screen
      .getByRole('button', { name: 'Open Reading' })
      .getAttribute('aria-describedby')!;
    expect(document.getElementById(about)!.textContent).toContain(
      'Reads by day over the last 14 days: 21 by people, 7 by agents.',
    );
    cleanup();
    draw(overview({ reads: { days: overview().reads.days, mostRead: [] } }));
    expect(within(topicTile('reads')).getByText(/No reads yet/)).toBeTruthy();
  });

  it('Agents: how many, how many may write, who reads most and the context budget', () => {
    draw(
      overview({
        context: { budget: 8000, used: 4410, pages: [{ tab: 'p1', title: 'A', tokens: 4410 }] },
      }),
    );
    const card = within(topicTile('agents'));
    expect(card.getByText('2')).toBeTruthy();
    // The CLI only reads: said beside the one that may write.
    expect(card.getByText('connected in 30 days, 1 may write, 1 read only')).toBeTruthy();
    expect(
      within(card.getByRole('list', { name: 'Agents and context' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'Coding Agent3 reads',
      'CLI1 read',
      'Always in Context: 1 page4,410 of 8,000 tokens',
    ]);
    // Whose agent it is (Work Tracker 1697): the preview and the caption name the person.
    cleanup();
    draw(
      overview({
        agents: [
          {
            id: 'a1',
            name: 'Claude Code',
            person: { name: 'Thomas' },
            readsThisWeek: 3,
            topPages: [],
          },
          { id: 'a2', name: 'CLI', readsThisWeek: 1, topPages: [] },
        ],
      }),
    );
    expect(topicTile('agents').textContent).toContain('Claude Code for Thomas3 reads');
    expect(topicTile('agents').textContent).toContain('Claude Code for Thomas, 75% of reads');
    cleanup();
    draw(
      overview({
        context: { budget: 8000, used: 4410, pages: [{ tab: 'p1', title: 'A', tokens: 4410 }] },
      }),
    );
    // Under Suggest Edits Only no agent writes, whatever its role (Work Tracker 1542), and the figure follows at once.
    act(() => {
      aiEditingIs('suggest');
    });
    expect(within(topicTile('agents')).getByText('connected in 30 days, 1 read only')).toBeTruthy();
    cleanup();
    draw(overview({ agents: [] }));
    expect(within(topicTile('agents')).getByText('No agents connected yet')).toBeTruthy();
    cleanup();
    draw(
      overview({
        agents: [{ id: 'a', name: 'R', scopes: ['read'], readsThisWeek: 0, topPages: [] }],
      }),
    );
    // A read-only token never suggests: the line says so, not "all read and suggest".
    expect(
      within(topicTile('agents')).getByText('connected in 30 days, all read only'),
    ).toBeTruthy();
    cleanup();
    draw(
      overview({
        agents: [
          { id: 'a', name: 'S', scopes: ['read', 'suggest'], readsThisWeek: 0, topPages: [] },
        ],
      }),
    );
    expect(
      within(topicTile('agents')).getByText('connected in 30 days, all read and suggest'),
    ).toBeTruthy();
  });
});

describe('opening a topic', () => {
  it('opens its page as a new entry, focused, and the way back returns to the dashboard where it was left', async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollTo = scrolled;
    draw();
    const scroller = document.querySelector<HTMLElement>('[data-insights]')!;
    scroller.scrollTop = 240;
    const length = window.history.length;
    fireEvent.click(screen.getByRole('button', { name: 'Open Page Health' }));
    expect(window.location.search).toBe('?view=insights&topic=health');
    expect(window.history.length).toBe(length + 1);
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'InsightsTopic');
    expect(document.activeElement).toBe(region('Insights, Page Health'));
    expect(scrolled).toHaveBeenCalledWith({ top: 0 });
    expect(region('Knowledge Health')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Open Reading' })).toBeNull();
    // No way back in the page: it is the header's (InsightsView), and the cards start at the top.
    expect(region('Insights, Page Health').firstElementChild?.tagName).not.toBe('NAV');
    expect(screen.queryByRole('button', { name: /^Insights/ })).toBeNull();
    act(() => backToInsightsDashboard());
    await vi.waitFor(() => expect(window.location.search).toBe('?view=insights'));
    expect(await screen.findByRole('button', { name: 'Open Reading' })).toBeTruthy();
    // Where it was left, the topic's tile focused.
    expect(scrolled).toHaveBeenLastCalledWith({ top: 240 });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open Page Health' }));
  });

  it('opens Needs Attention at a count’s container, focused', () => {
    draw(overview({ suggestions: [SUGGESTION] }));
    fireEvent.click(screen.getByRole('button', { name: 'Suggested Edits: 1' }));
    expect(window.location.search).toBe('?view=insights&topic=attention&show=suggestions');
    expect(document.activeElement).toBe(kindCard('suggestions'));
    expect(kindCard('suggestions')!.querySelectorAll('[data-attention-item]')).toHaveLength(1);
    for (const [count, show] of [
      ['Questions: 2', 'questions'],
      ['Disagreements: 0', 'conflicts'],
    ] as const) {
      cleanup();
      at('');
      draw(overview({ suggestions: [SUGGESTION] }));
      fireEvent.click(screen.getByRole('button', { name: count }));
      expect(window.location.search).toBe(`?view=insights&topic=attention&show=${show}`);
    }
  });

  it('a topic opened by its address goes back to the dashboard in its own entry', () => {
    at('&topic=agents');
    draw();
    // The page is Connected Agents (Work Tracker 1698); its first card is Agents, so the words are not said twice.
    expect(region('Insights, Connected Agents')).toBeTruthy();
    expect(region('Agents')).toBeTruthy();
    expect(region('Always in Context')).toBeTruthy();
    expect(region('What an Agent Sees')).toBeTruthy();
    const length = window.history.length;
    const scrolled = vi.fn();
    Element.prototype.scrollTo = scrolled;
    act(() => backToInsightsDashboard());
    expect(window.location.search).toBe('?view=insights');
    // Nothing was left: the dashboard starts at the top.
    expect(scrolled).toHaveBeenLastCalledWith({ top: 0 });
    expect(window.history.length).toBe(length);
    expect(screen.getByRole('button', { name: 'Open Connected Agents' })).toBeTruthy();
  });

  it('an unknown topic is the dashboard, and an unknown kind the page from its top', () => {
    at('&topic=nowhere');
    draw();
    expect(screen.getByRole('button', { name: 'Open Needs Attention' })).toBeTruthy();
    cleanup();
    at('&topic=attention&show=nothing');
    draw();
    expect(attention().querySelectorAll('[data-attention-kind]').length).toBeGreaterThan(0);
    expect(document.activeElement?.closest('[data-attention-kinds]')).toBeNull();
  });
});

describe('Needs Attention’s page', () => {
  it('goes to a kind’s container from a figure tile, replacing the address; a tile is never pressed', () => {
    at('&topic=attention');
    draw(overview({ suggestions: [SUGGESTION] }));
    const rowsOf = (kind: string) =>
      [...kindCard(kind)!.querySelectorAll<HTMLElement>('[data-attention-item]')].map(
        (li) => li.dataset.attentionItem,
      );
    // Each kind in its own container, the most asked question first.
    expect(rowsOf('suggestions')).toEqual(['suggestion']);
    expect(rowsOf('questions')).toEqual(['question', 'question']);
    expect(kindCard('conflicts')!.hasAttribute('data-attention-none')).toBe(true);
    const tiles = within(screen.getByRole('group', { name: 'Needs Attention at a glance' }))
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'));
    expect(tiles).toEqual([
      'Open Questions: 2, needs attention',
      'Pages That Disagree: 0',
      'Suggested Edits: 1, needs attention',
    ]);
    expect(tile(/^Open Questions/).textContent).toContain('Asked 6 times');
    const length = window.history.length;
    for (const [name, kind] of [
      [/^Open Questions/, 'questions'],
      [/^Pages That Disagree/, 'conflicts'],
      [/^Suggested Edits/, 'suggestions'],
      [/^Open Questions/, 'questions'],
    ] as const) {
      fireEvent.click(tile(name));
      expect(window.location.search).toBe(`?view=insights&topic=attention&show=${kind}`);
      expect(document.activeElement).toBe(kindCard(kind));
      expect(tile(name).hasAttribute('aria-pressed')).toBe(false);
    }
    expect(window.history.length).toBe(length);
  });

  it('lands at the kind through a reload, and the phone strip goes to each kind', () => {
    at('&topic=attention&show=questions');
    draw(overview({ suggestions: [SUGGESTION] }));
    expect(document.activeElement).toBe(kindCard('questions'));
    const strip = within(screen.getByRole('navigation', { name: 'Go to' }));
    expect(strip.getAllByRole('button').map((b) => b.textContent)).toEqual([
      '0 Disagree',
      '0 Approvals',
      '1 Edits',
      '0 Comments',
      '2 Questions',
    ]);
    fireEvent.click(strip.getByRole('button', { name: '1 Edits' }));
    expect(window.location.search).toBe('?view=insights&topic=attention&show=suggestions');
    expect(document.activeElement).toBe(kindCard('suggestions'));
  });

  it('shows three of a kind before Show All, and Show Fewer folds them', async () => {
    at('&topic=attention');
    draw(overview({ questions: Array.from({ length: 13 }, (_, n) => question(n + 1)) }));
    const card = kindCard('questions')!;
    const rows = () => card.querySelectorAll('[data-attention-item]').length;
    expect(rows()).toBe(3);
    const more = within(card).getByRole('button', { name: 'Show All 13' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(more);
    await within(card).findByRole('button', { name: 'Show Fewer' });
    expect(rows()).toBe(13);
    fireEvent.click(within(card).getByRole('button', { name: 'Show Fewer' }));
    expect(rows()).toBe(3);
  });
});

describe('the other pages', () => {
  it('Agents caps the cards at four, and offers Connect an Agent', () => {
    at('&topic=agents');
    const agents = Array.from({ length: 6 }, (_, n) => ({
      id: `a${n}`,
      name: `Agent ${n}`,
      readsThisWeek: 0,
      topPages: [],
    }));
    const actions = draw(overview({ agents }));
    const card = within(region('Agents'));
    expect(document.querySelectorAll('[data-agent]')).toHaveLength(4);
    fireEvent.click(card.getByRole('button', { name: 'Show All 6' }));
    expect(document.querySelectorAll('[data-agent]')).toHaveLength(6);
    fireEvent.click(card.getByRole('button', { name: 'Connect an Agent' }));
    expect(actions.connect).toHaveBeenCalled();
  });

  it('Reading: the 14 days drawn tall, Most Read by its reads opening its page, and Required Reading', () => {
    at('&topic=reads');
    const actions = draw(overview({ requiredReading: [] }));
    const trend = within(region('Reads Over 14 Days'));
    expect(trend.getByText('28')).toBeTruthy();
    expect(trend.getByRole('img').getAttribute('aria-label')).toBe(
      'Reads by day over the last 14 days: 21 by people, 7 by agents.',
    );
    // Seven quiet days are hairlines; seven read days are bars.
    expect(document.querySelectorAll('[data-spark-day]')).toHaveLength(7);
    const card = within(region('Most Read'));
    const rows = card.getAllByRole('listitem').filter((li) => li.dataset.mostRead);
    expect(rows.map((li) => li.textContent)).toEqual([
      'Release Process2420 reads by people, 4 by agents',
      'Untitled Page11 read by people, 0 by agents',
    ]);
    fireEvent.click(within(rows[0]!).getByRole('button'));
    expect(actions.openPage).toHaveBeenCalledWith('p1');
    expect(region('Required Reading')).toBeTruthy();
  });

  it('Reading with no reads says how one is counted', () => {
    at('&topic=reads');
    draw(overview({ reads: { days: overview().reads.days, mostRead: [] } }));
    expect(within(region('Most Read')).getByText('No Reads Yet')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Required Reading' })).toBeNull();
  });

  it('Not Read in 90 Days: each page oldest first, its last edit, opening its page, and the rest counted', () => {
    at('&topic=health');
    const now = Date.UTC(2026, 10, 20);
    const actions = draw(
      overview({
        notRead: {
          pages: [
            { tab: 'n1', title: 'Old Onboarding' },
            { tab: 'n2', title: '', touchedAt: now - 150 * 86_400_000 },
            { tab: 'n3', title: 'Vendors', touchedAt: now - 100 * 86_400_000 },
          ],
          total: 7,
        },
      }),
    );
    const card = within(region('Not Read in 90 Days'));
    const rows = card.getAllByRole('listitem').filter((li) => li.dataset.notRead);
    expect(rows.map((li) => li.textContent)).toEqual([
      'Old OnboardingLast edit not kept',
      'Untitled PageLast edited 5 months ago',
      'VendorsLast edited 100 days ago',
    ]);
    expect(card.getByText('4 more not listed')).toBeTruthy();
    expect(card.getByText('7')).toBeTruthy();
    fireEvent.click(within(rows[2]!).getByRole('button'));
    expect(actions.openPage).toHaveBeenCalledWith('n3');
  });

  it('Not Read in 90 Days says every page was read, and is not drawn from an older api', () => {
    at('&topic=health');
    draw(overview({ notRead: { pages: [], total: 0 } }));
    expect(screen.getByText('Every Page Was Read')).toBeTruthy();
    cleanup();
    draw();
    expect(screen.queryByRole('region', { name: 'Not Read in 90 Days' })).toBeNull();
  });

  it('Not Read names the days the tier keeps reads, where fewer than 90', () => {
    at('&topic=health');
    draw(overview({ notRead: { pages: [], total: 0, days: 30 } }));
    expect(region('Not Read in 30 Days')).toBeTruthy();
    expect(
      screen.getByText(
        'Each page older than 30 days was opened, or read by an agent, in that time.',
      ),
    ).toBeTruthy();
  });

  // Work Tracker 1694: the average leads in its ring, pages verified is the secondary figure.
  it('leads Knowledge Health with the average in its ring, verified second, and under Never the average alone', () => {
    at('&topic=health');
    draw(
      overview({ health: { verified: 2, reviewDue: 1, neverVerified: 0, total: 3, average: 86 } }),
    );
    const card = region('Knowledge Health');
    const health = within(card);
    expect(card.querySelector('[data-health-average]')!.getAttribute('data-health-average')).toBe(
      'healthy',
    );
    expect(card.querySelector('[data-score-arc]')).not.toBeNull();
    expect(health.getByText('86')).toBeTruthy();
    expect(health.getByText('Healthy')).toBeTruthy();
    expect(health.getByText('Average health 86 of 100, Healthy.')).toBeTruthy();
    expect(health.getByText('average health across 3 pages')).toBeTruthy();
    // The average comes before the verified share.
    const order = [...card.querySelectorAll('[data-health-average], [data-verified-share]')];
    expect(order.map((el) => el.hasAttribute('data-health-average'))).toEqual([true, false]);
    expect(card.querySelector('[data-verified-share]')!.textContent).toContain(
      '66%of pages verified',
    );
    cleanup();
    draw(
      overview({
        reviewEvery: 'never',
        health: { verified: 2, reviewDue: 1, neverVerified: 0, total: 3, average: 40 },
      }),
    );
    const never = region('Knowledge Health');
    expect(never.querySelector('[data-verified-share]')).toBeNull();
    expect(within(never).getByText('40')).toBeTruthy();
    expect(within(never).getByText('Needs Work')).toBeTruthy();
    cleanup();
    draw(
      overview({
        lowHealth: [],
        health: { verified: 0, reviewDue: 0, neverVerified: 0, total: 0 },
      }),
    );
    expect(within(region('Knowledge Health')).getByText('No Pages Yet')).toBeTruthy();
    expect(region('Knowledge Health').textContent).not.toMatch(/NaN|0%/);
  });

  // Work Tracker 1705.
  it('lists Pages With the Best Health beside Knowledge Health, five before Show All, each opening its page', () => {
    at('&topic=health');
    const best = Array.from({ length: 7 }, (_, n) => ({
      tab: `b${n}`,
      title: n === 0 ? '' : `Best ${n}`,
      score: 95 - n,
      label: 'healthy' as const,
      ...(n === 1 ? { owner: { name: 'Priya Shah' } } : {}),
    }));
    const actions = draw(overview({ bestHealth: best }));
    const card = within(region('Pages With the Best Health'));
    expect(document.querySelectorAll('[data-best-health-page]')).toHaveLength(5);
    expect(document.querySelector('[data-best-health-page="b1"]')!.textContent).toContain(
      'Owned by Priya Shah',
    );
    expect(document.querySelector('[data-best-health-page="b0"]')!.textContent).toContain(
      'Untitled PageNo owner95 Healthy',
    );
    fireEvent.click(card.getByRole('button', { name: 'Show All 7' }));
    expect(document.querySelectorAll('[data-best-health-page]')).toHaveLength(7);
    fireEvent.click(card.getByRole('button', { name: /Best 2/ }));
    expect(actions.openPage).toHaveBeenCalledWith('b2');
    cleanup();
    draw(overview({ bestHealth: [] }));
    expect(screen.getByText('No Healthy Pages Yet')).toBeTruthy();
    cleanup();
    draw(
      overview({
        bestHealth: [],
        health: { verified: 0, reviewDue: 0, neverVerified: 0, total: 0 },
      }),
    );
    expect(within(region('Pages With the Best Health')).getByText('No Pages Yet')).toBeTruthy();
    cleanup();
    // An older api: not drawn.
    draw();
    expect(screen.queryByRole('region', { name: 'Pages With the Best Health' })).toBeNull();
  });

  // Work Tracker 1702.
  it('lists Most Liked with its top emoji and Most Followed on Reading, each row opening its page', () => {
    at('&topic=reads');
    const actions = draw(
      overview({
        mostLiked: [{ tab: 'l1', title: 'Launch Notes', reactions: 5, emoji: '🎉', emojiCount: 3 }],
        mostFollowed: [
          { tab: 'f1', title: 'On Call', followers: 4 },
          { tab: 'f2', title: '', followers: 1 },
        ],
      }),
    );
    const liked = within(region('Most Liked'));
    expect(liked.getByText('5 reactions, 3 of them 🎉')).toBeTruthy();
    fireEvent.click(liked.getByRole('button', { name: /Launch Notes/ }));
    expect(actions.openPage).toHaveBeenCalledWith('l1');
    const followed = within(region('Most Followed'));
    expect(followed.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'On Call4 followers',
      'Untitled Page1 follower',
    ]);
    fireEvent.click(followed.getByRole('button', { name: /On Call/ }));
    expect(actions.openPage).toHaveBeenCalledWith('f1');
    cleanup();
    draw(overview({ mostLiked: [], mostFollowed: [] }));
    expect(screen.getByText('No Reactions Yet')).toBeTruthy();
    expect(screen.getByText('No Followers Yet')).toBeTruthy();
    cleanup();
    draw();
    expect(screen.queryByRole('region', { name: 'Most Liked' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Most Followed' })).toBeNull();
  });
});

it('follows a change of the Review Period at once, from the live settings store, with no new read', () => {
  const data = overview({
    health: { verified: 2, reviewDue: 1, neverVerified: 0, total: 3, average: 74 },
  });
  const read = vi.fn(() => data);
  knowledgeSettingsStore.take('kb-live', { reviewEvery: 90 });
  render(
    <InsightsDashboard
      overview={read()}
      documentId="kb-live"
      rights={RIGHTS}
      busy={new Set()}
      drafting={null}
      canEmailOwners={false}
      now={Date.UTC(2026, 10, 20)}
      actions={{} as DashboardActions}
    />,
  );
  const health = () => within(topicTile('health'));
  const verified = '66% of pages verified: 2 verified, 1 due';
  expect(health().getByText(verified)).toBeTruthy();
  act(() => void knowledgeSettingsStore.take('kb-live', { reviewEvery: 'never' }));
  expect(health().getByText('average health across 3 pages')).toBeTruthy();
  expect(health().queryByText(verified)).toBeNull();
  act(() => void knowledgeSettingsStore.take('kb-live', { reviewEvery: 90 }));
  expect(health().getByText(verified)).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(1);
});
