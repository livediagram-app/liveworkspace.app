// @vitest-environment jsdom
// The corner card leads with the item's approval badge (liveworkspace/docs/specs/004-index/approvals.md "In the
// editor"): an app with an approvals door passes it in the `approval` slot, and it draws only with an approval to show.
// An app with no door (livehuddle) passes nothing, so the card draws none and the app never bundles the badge.
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Approval } from '@liveworkspace/index-client';
import {
  ApprovalBadge,
  ApprovalDoorProvider,
  type ApprovalDoor,
} from '@liveworkspace/explorer/approvals';
import { EditorCornerActions } from './EditorCornerActions';

vi.mock('./AuthControls', () => ({ AuthControls: () => <span>Account</span> }));
// The compact call, steered per test: by default it never asks for compact.
const compactCall = vi.hoisted(() => ({ next: (_wide: number): boolean | null => null }));
vi.mock('../canvas/menu-join', async (importOriginal) => {
  const real = await importOriginal<typeof import('../canvas/menu-join')>();
  return {
    ...real,
    cornerCardCompact: (wide: number) => compactCall.next(wide) ?? real.cornerCardCompact(wide),
  };
});

const awaiting: Approval = {
  id: 'ap_1',
  itemId: 'p1',
  state: 'open',
  status: 'awaiting',
  requestedBy: { id: 'user_owner', name: 'Owner' },
  note: null,
  due: null,
  snapshotId: null,
  createdAt: 1,
  closedAt: null,
  approved: 0,
  approvers: [{ id: 'user_me', name: 'Me', decision: 'pending', note: null, decidedAt: null }],
};

function door(approval: Approval | null): ApprovalDoor {
  return {
    client: {
      getApproval: vi.fn(async () => ({ approval })),
      requestApproval: vi.fn(),
      decideApproval: vi.fn(),
      cancelApproval: vi.fn(),
      approvalPeople: vi.fn(),
    },
    itemId: 'p1',
    share: null,
    viewerId: 'user_me',
    canRequest: true,
    noun: 'plan',
    openShare: vi.fn(),
  };
}

const card = (withBadge = true) => (
  <EditorCornerActions
    approval={withBadge ? <ApprovalBadge corner /> : undefined}
    showShare
    shareable={false}
    onOpenShare={() => {}}
    copyDescription="Copy it."
  />
);

describe('the corner card’s approval badge', () => {
  it('comes first, before Share and the account, in the card’s shape', async () => {
    render(<ApprovalDoorProvider door={door(awaiting)}>{card()}</ApprovalDoorProvider>);
    const badge = await screen.findByRole('button', { name: /Awaiting 0 of 1/ });
    const actions = document.querySelector<HTMLElement>('[data-corner-actions]')!;
    expect(actions.contains(badge)).toBe(true);
    expect(badge.className).toContain('h-9');
    const buttons = within(actions).getAllByRole('button');
    expect(buttons[0]).toBe(badge);
    expect(buttons[1]?.textContent).toContain('Share');
  });

  it('draws nothing when the app passes no badge, even inside a door', async () => {
    const d = door(awaiting);
    render(<ApprovalDoorProvider door={d}>{card(false)}</ApprovalDoorProvider>);
    await waitFor(() => expect(d.client.getApproval).toHaveBeenCalled());
    await act(async () => {});
    expect(document.querySelector('[data-approval-status]')).toBeNull();
  });

  it('draws nothing without a door, or with no approval', async () => {
    const { unmount } = render(card());
    expect(document.querySelector('[data-approval-status]')).toBeNull();
    unmount();
    const none = door(null);
    render(<ApprovalDoorProvider door={none}>{card()}</ApprovalDoorProvider>);
    await waitFor(() => expect(none.client.getApproval).toHaveBeenCalled());
    await act(async () => {});
    expect(document.querySelector('[data-approval-status]')).toBeNull();
  });
});

// Work Tracker 1937: over livehuddle's Meeting view the compact call flipped on every judgement, and the header fell
// over with "Maximum update depth exceeded". A call that keeps changing settles on compact.
describe('the corner card’s compact call', () => {
  it('settles on compact when its answer keeps flipping, never looping', () => {
    let flip = false;
    compactCall.next = () => (flip = !flip);
    try {
      const { container } = render(card(false));
      expect(container.querySelector('[data-compact]')).not.toBeNull();
    } finally {
      compactCall.next = () => null;
    }
  });

  it('follows a steady answer either way', () => {
    compactCall.next = () => true;
    try {
      const { container, unmount } = render(card(false));
      expect(container.querySelector('[data-compact]')).not.toBeNull();
      unmount();
      compactCall.next = () => false;
      const again = render(card(false));
      expect(again.container.querySelector('[data-compact]')).toBeNull();
    } finally {
      compactCall.next = () => null;
    }
  });
});

describe('the corner card joined to a right panel (livesites site-editor.md "Joined to the corners")', () => {
  it('stands alone with nothing beneath it, and heads the panel at its width once joined', () => {
    const { container, rerender } = render(card(false));
    const own = container.querySelector<HTMLElement>('[data-corner-actions]')!;
    expect(own.hasAttribute('data-corner-joined')).toBe(false);
    rerender(
      <EditorCornerActions
        showShare
        shareable={false}
        onOpenShare={() => {}}
        copyDescription="Copy it."
        joinedWidth={300}
        presence={<span data-testid="who">TM</span>}
      />,
    );
    const joined = container.querySelector<HTMLElement>('[data-corner-actions]')!;
    expect(joined.hasAttribute('data-corner-joined')).toBe(true);
    expect(joined.style.width).not.toBe('');
    expect(screen.getByTestId('who')).toBeTruthy();
  });
});
