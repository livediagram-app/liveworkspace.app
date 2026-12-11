// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetKnowledgeTiersForTests, setKnowledgeTier } from '@/lib/knowledge-tier';
import { NeedsAttention, conflictCostSentence, type NeedsAttentionProps } from './NeedsAttention';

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
      filter="conflicts"
      onFilter={noop}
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
    shown({}, { filter: 'comments' });
    expect(screen.getByText('No Open Comments')).toBeTruthy();
    cleanup();
    shown({}, { filter: 'approvals' });
    expect(screen.getByText('No Pages Waiting for Approval')).toBeTruthy();
  });

  it('counts both beside the heading and opens each its own way, or the page without one', () => {
    const onOpenComment = vi.fn();
    const onOpenApproval = vi.fn();
    shown(
      {
        openComments: { total: 3, threads: [thread] },
        approvals: { total: 1, pages: [approval] },
      },
      { filter: 'all', onOpenComment, onOpenApproval },
    );
    expect(document.querySelector('[data-ai-section="ai-attention"] h2')!.textContent).toContain(
      '4',
    );
    expect(screen.getByText('Open Comment')).toBeTruthy();
    expect(screen.getByText('Waiting for Approval')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open the Comment' }));
    expect(onOpenComment).toHaveBeenCalledWith(thread);
    fireEvent.click(screen.getByRole('button', { name: 'Open the Approval' }));
    expect(onOpenApproval).toHaveBeenCalledWith('p2');
    cleanup();
    const onOpenPage = vi.fn();
    shown(
      { openComments: { total: 1, threads: [thread] }, approvals: { total: 1, pages: [approval] } },
      { filter: 'all', onOpenPage },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open the Comment' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open the Approval' }));
    expect(onOpenPage.mock.calls).toEqual([['p1'], ['p2']]);
  });

  it('marks a wait of a week or more, and an agent’s request with the AI sparkle', () => {
    shown(
      {
        approvals: {
          total: 1,
          pages: [{ ...approval, requestedAt: 0, agent: 'Claude', by: { name: 'Thomas' } }],
        },
      },
      { filter: 'approvals', now: 8 * 86_400_000 },
    );
    expect(screen.getByText('Claude for Thomas')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Asked by AI' })).toBeTruthy();
    expect(screen.getByText('Waiting 8 days').className).toContain('amber');
  });
});
