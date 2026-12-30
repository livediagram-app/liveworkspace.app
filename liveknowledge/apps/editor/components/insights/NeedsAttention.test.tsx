// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetKnowledgeTiersForTests, setKnowledgeTier } from '@/lib/knowledge-tier';
import {
  NeedsAttention,
  conflictCostSentence,
  goToAttentionKind,
  type NeedsAttentionProps,
} from './NeedsAttention';

// The conflict check's cost, said where its findings are (docs/specs/030-knowledgebase/tiers.md "What people see"):
// on built-in AI with Pro on only.

afterEach(() => {
  cleanup();
  forgetKnowledgeTiersForTests();
});

const noop = () => {};
const shown = (
  overview: Partial<NeedsAttentionProps['overview']>,
  extra: Partial<NeedsAttentionProps> = {},
) =>
  render(
    <NeedsAttention
      overview={{
        conflicts: [],
        suggestions: [],
        questions: [],
        hasAi: true,
        hasKey: false,
        ...overview,
      }}
      show="all"
      onShow={noop}
      canResolve
      canDraft
      canManageAi
      canAskOwners
      busy={new Set()}
      drafting={null}
      now={0}
      onOpenPage={noop}
      onDismissConflict={noop}
      onAskOwners={noop}
      onDraft={noop}
      onDismissQuestion={noop}
      onAccept={noop}
      onDismissSuggestion={noop}
      onOpenAiSettings={noop}
      {...extra}
    />,
  );
const note = () => document.querySelector('[data-conflict-cost]');

describe('the conflict check’s cost', () => {
  it('says it on built-in AI with Pro on', () => {
    setKnowledgeTier('kb', { pagesMax: 100, historyDays: 30, owner: 'p:user_o' });
    shown({});
    expect(note()?.textContent).toBe('Each check after an edit uses 1 AI credit.');
    expect(conflictCostSentence()).toBe('Each check after an edit uses 1 AI credit.');
  });

  it('says nothing with Pro off, or on the team’s key', () => {
    shown({});
    expect(note()).toBeNull();
    cleanup();
    setKnowledgeTier('kb', { pagesMax: 100, historyDays: 30, owner: 'p:user_o' });
    shown({ hasKey: true });
    expect(note()).toBeNull();
  });
});

const container = (name: string) => within(screen.getByRole('region', { name }));
const DAY = 86_400_000;
const conflict = (id: string, foundAt: number) => ({
  id,
  question: `Question ${id}?`,
  foundAt,
  a: {
    passageId: `${id}a`,
    tab: 'a',
    firstBlock: 'b',
    title: 'Refund Policy',
    text: 'A',
    trust: 'verified' as const,
  },
  b: {
    passageId: `${id}b`,
    tab: 'b',
    firstBlock: 'b',
    title: 'Expense Rules',
    text: 'B',
    trust: 'verified' as const,
  },
});
const question = (key: string, asked: number) => ({
  key,
  question: `Where is ${key}?`,
  asked,
  byPeople: asked,
  agents: [],
  lastAt: 0,
});

// Work Tracker 1703: a container a kind, in urgency order, each with its heading, count and empty line.
describe('the containers', () => {
  it('draws the five kinds in urgency order, each folded to one line with none', () => {
    shown({});
    const kinds = [...document.querySelectorAll('[data-attention-kind]')].map((el) =>
      el.getAttribute('data-attention-kind'),
    );
    expect(kinds).toEqual(['conflicts', 'approvals', 'suggestions', 'comments', 'questions']);
    expect(document.querySelectorAll('[data-attention-none]')).toHaveLength(5);
    expect(container('Pages That Disagree').getByText('None')).toBeTruthy();
    expect(
      container('Waiting for Approval').getByText(
        'A page sent for approval shows here until it is decided.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Show' })).toBeNull();
  });

  it('keeps each kind in its own card with its count, 3 rows then Show All', async () => {
    shown({
      conflicts: [conflict('c1', 0)],
      questions: ['a', 'b', 'c', 'd', 'e'].map((key, at) => question(key, 10 - at)),
    });
    expect(container('Pages That Disagree').getByText('Question c1?')).toBeTruthy();
    expect(container('Pages That Disagree').queryByText('Where is a?')).toBeNull();
    const asked = container('Open Questions');
    expect(asked.getByText('5')).toBeTruthy();
    expect(asked.getAllByRole('listitem')).toHaveLength(3);
    // The design's left-aligned link, its name the same.
    const showAll = asked.getByRole('button', { name: 'Show All 5' });
    expect(showAll.hasAttribute('data-show-all-link')).toBe(true);
    expect(showAll.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(showAll);
    const fewer = await asked.findByRole('button', { name: 'Show Fewer' });
    expect(fewer.hasAttribute('data-show-all-link')).toBe(true);
    expect(fewer.getAttribute('aria-expanded')).toBe('true');
    expect(asked.getAllByRole('listitem')).toHaveLength(5);
    // The kinds with nothing fold, in their places.
    expect(document.querySelectorAll('[data-attention-none]')).toHaveLength(3);
  });

  it('says when each pair of pages that disagree was found', () => {
    shown({ conflicts: [conflict('c1', 0), conflict('c2', 8 * DAY)] }, { now: 9 * DAY });
    const found = [...document.querySelectorAll('[data-conflict-found]')].map(
      (el) => el.textContent,
    );
    expect(found).toContain('Found 9 days ago');
    expect(found).toContain('Found yesterday');
  });

  it('puts the key note in Pages That Disagree, folded or not', () => {
    shown({ hasAi: false });
    expect(container('Pages That Disagree').getByRole('note')).toBeTruthy();
    cleanup();
    shown({ hasAi: false, conflicts: [conflict('c1', 0)] });
    expect(container('Pages That Disagree').getByRole('note')).toBeTruthy();
  });

  it('goes to the kind the address names: scrolled to and focused', () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    shown({}, { show: 'suggestions' });
    const card = document.querySelector('[data-ai-section="ai-attention-suggestions"]');
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(card);
    // Going to another replaces the address and goes there.
    const onShow = vi.fn();
    goToAttentionKind('questions', onShow);
    expect(onShow).toHaveBeenCalledWith('questions');
    expect(document.activeElement).toBe(
      document.querySelector('[data-ai-section="ai-attention-questions"]'),
    );
  });
});

// Work Tracker 1701: open comments and pages waiting for approval, each a filter with its own empty state.
describe('open comments and waiting approvals', () => {
  const thread = {
    tab: 'p1',
    title: 'Release Process',
    id: 't1',
    line: 'Is Friday still frozen?',
    author: 'Priya',
    createdAt: 0,
    replies: 1,
  };
  const approval = { tab: 'p2', title: 'Hotfixes', requestedAt: 0 };

  it('says what lands in each when none waits', () => {
    shown({});
    expect(
      container('Open Comments').getByText(
        'A comment thread at a page’s foot shows here until it is resolved.',
      ),
    ).toBeTruthy();
    expect(container('Waiting for Approval').getByText('None')).toBeTruthy();
  });

  it('counts both beside the heading and opens each its own way, or the page without one', () => {
    const onOpenComment = vi.fn();
    const onOpenApproval = vi.fn();
    shown(
      {
        openComments: { total: 3, threads: [thread] },
        approvals: { total: 1, pages: [approval] },
      },
      { onOpenComment, onOpenApproval },
    );
    // Each counts every one waiting, not just those the read carries.
    expect(container('Open Comments').getByText('3')).toBeTruthy();
    expect(container('Waiting for Approval').getByText('1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open the Comment' }));
    expect(onOpenComment).toHaveBeenCalledWith(thread);
    fireEvent.click(screen.getByRole('button', { name: 'Open the Approval' }));
    expect(onOpenApproval).toHaveBeenCalledWith('p2');
    cleanup();
    const onOpenPage = vi.fn();
    shown(
      { openComments: { total: 1, threads: [thread] }, approvals: { total: 1, pages: [approval] } },
      { onOpenPage },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open the Comment' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open the Approval' }));
    expect(onOpenPage.mock.calls).toEqual([['p1'], ['p2']]);
  });

  it('links an address in a comment’s line, unless the line was cut through it (linked-text.md)', () => {
    const threads = [
      { ...thread, line: 'See https://example.com/a' },
      { ...thread, id: 't2', line: 'See https://example.com/lo…' },
    ];
    shown({ openComments: { total: 2, threads } });
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual([
      'https://example.com/a',
    ]);
  });

  it('marks a wait of a week or more, and an agent’s request with the AI sparkle', () => {
    shown(
      {
        approvals: {
          total: 1,
          pages: [{ ...approval, requestedAt: 0, agent: 'Claude', by: { name: 'Thomas' } }],
        },
      },
      { now: 8 * DAY },
    );
    expect(screen.getByText('Claude for Thomas')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Asked by AI' })).toBeTruthy();
    expect(screen.getByText('Waiting 8 days').className).toContain('amber');
  });
});
