import type { InboxAction } from '@liveworkspace/index-client';
import { describe, expect, it, vi } from 'vitest';
import type { Api } from './api';
import { createDue, dueToday, DUE_MAX } from './due';

const NOW = new Date(2026, 11, 6, 15, 0).getTime();

const action = (
  over: Partial<InboxAction> & { due?: string; done?: boolean } = {},
): InboxAction => {
  const { due = '2026-12-06', done = false, ...rest } = over;
  return {
    app: 'liveplanner',
    itemId: 'plan1',
    itemTitle: 'Q1 Launch Plan',
    itemTeamId: null,
    tabId: 'cards',
    tabName: 'Cards',
    elementId: 'c1',
    actionId: 'c1',
    elementLabel: '',
    name: '',
    description: '',
    status: 'open',
    assigneeId: 'me',
    assigneeName: null,
    assignerId: 'u2',
    assignerName: null,
    teamId: null,
    createdAt: 1,
    updatedAt: 2,
    card: {
      key: 1,
      ref: 'WI-1',
      type: 't',
      typeLabel: 'Task',
      title: 'Fix the email',
      board: { tabId: 'board', elementId: 'b', title: 'B', tabName: 'Board' },
      column: { name: 'Doing', color: '#7c3aed', done },
      due,
    },
    ...rest,
  };
};

describe('dueToday', () => {
  it('keeps the viewer’s open cards due today or before, overdue first', () => {
    const cards = dueToday(
      [
        action({ actionId: 'a', due: '2026-12-06' }),
        action({ actionId: 'b', due: '2026-12-01' }),
        action({ actionId: 'c', due: '2026-12-07' }),
        action({ actionId: 'd', done: true }),
        action({ actionId: 'e', assigneeId: 'someone' }),
        action({ actionId: 'f', status: 'done' }),
        action({ actionId: 'g', card: null }),
        action({ actionId: 'h', due: 'soon' }),
      ],
      'me',
      NOW,
    );
    expect(cards.map((c) => [c.key, c.overdue])).toEqual([
      ['plan1:b', true],
      ['plan1:a', false],
    ]);
    expect(cards[0]).toMatchObject({ ref: 'WI-1', column: { name: 'Doing', color: '#7c3aed' } });
    expect(cards[0]?.url).toMatch(/\/project\/plan1#t=board&item=c1$/);
  });

  it('opens a card no board shows on its own', () => {
    const a = action({ due: '2026-12-06' });
    const cards = dueToday([{ ...a, card: { ...a.card!, board: null } }], 'me', NOW);
    expect(cards[0]?.url).toMatch(/\/project\/plan1#item=c1$/);
  });

  it('shows at most DUE_MAX', () => {
    const many = Array.from({ length: 10 }, (_, i) => action({ actionId: `x${i}` }));
    expect(dueToday(many, 'me', NOW)).toHaveLength(DUE_MAX);
  });

  it('reads the Inbox once for them', async () => {
    const inbox = vi.fn(async () => ({ actions: [action()] }));
    const due = createDue({ index: { inbox } } as unknown as Api);
    await expect(due.dueCards({ viewer: 'nobody' })).resolves.toEqual([]);
    expect(inbox).toHaveBeenCalledWith({ limit: 100 });
  });
});
