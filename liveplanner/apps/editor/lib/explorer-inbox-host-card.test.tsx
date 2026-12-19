// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InboxFocus, InboxItemViewEvents } from '@liveworkspace/explorer';
import type { InboxCardEvents } from '@/components/inbox-card/InboxCardPanel';

// liveworkspace/docs/specs/004-index/inbox-reading.md "In liveplanner, the open plan in place": a row on the plan the
// editor has open draws the editor's own card, no frame; a row on any other plan, or with no editor, is the frame. The
// card's events reach the Inbox for the card on show alone, in the Inbox's words; a card opened from it swaps in.

type Panel = {
  cardId: string;
  focus: InboxFocus;
  events: InboxCardEvents;
  onOpenCard: (id: string) => void;
};
const panels: Panel[] = [];
let editor: { projectId: string } | null = null;

vi.mock('@/components/inbox-card/InboxCardPanel', () => ({
  InboxCardPanel: (props: Panel) => {
    panels.push(props);
    return <div data-testid="in-place" data-card={props.cardId} />;
  },
}));
vi.mock('@/components/plan/threads/useCardThreadsValue', () => ({
  useCardThreadsValue: () => null,
}));
vi.mock('@/app/project/[id]/EditorContext', () => ({
  useOptionalEditorContext: () =>
    editor && {
      ...editor,
      plan: { context: { self: null, openItem: () => {}, announce: () => {} } },
      cardThreads: { store: null },
      cardThreadsAccess: { canComment: true, isEditor: true },
      selfParticipant: { id: 'user_1' },
      projectName: 'Plan',
      voteSelfId: 'user_1',
    },
}));

const { default: PlannerInboxCard } = await import('./explorer-inbox-host-card');

const target = {
  kind: 'Card' as const,
  app: 'liveplanner' as const,
  itemId: 'p1',
  tabId: 't1',
  elementId: 'c1',
  actionId: null,
  local: false,
  cardId: 'c1',
};
const THREAD: InboxFocus = { kind: 'thread', threadId: 't9' };
const on = (): InboxItemViewEvents => ({
  onReady: vi.fn(),
  onGone: vi.fn(),
  onActed: vi.fn(),
  onKey: vi.fn(),
});
const show = (events: InboxItemViewEvents) =>
  render(
    <PlannerInboxCard
      target={target}
      focus={THREAD}
      on={events}
      framed={<div data-testid="framed" />}
    />,
  );

beforeEach(() => {
  panels.length = 0;
  editor = null;
});
afterEach(cleanup);

describe('liveplanner’s own Inbox card', () => {
  it('is the frame with no editor, or on another plan', () => {
    show(on());
    expect(screen.getByTestId('framed')).toBeTruthy();
    cleanup();
    editor = { projectId: 'p2' };
    show(on());
    expect(screen.getByTestId('framed')).toBeTruthy();
    expect(panels).toHaveLength(0);
  });

  it('draws the open plan’s card in place, telling the Inbox of the card on show alone', () => {
    editor = { projectId: 'p1' };
    const events = on();
    show(events);
    expect(screen.queryByTestId('framed')).toBeNull();
    const panel = panels[panels.length - 1]!;
    expect(panel.cardId).toBe('c1');
    expect(panel.focus).toEqual(THREAD);
    panel.events.onReady?.('c1', true, true);
    panel.events.onReady?.('c1', false, true);
    panel.events.onReady?.('c1', false, false);
    panel.events.onReady?.('other', true, true);
    expect(vi.mocked(events.onReady).mock.calls).toEqual([['edit'], ['participate'], ['view']]);
    panel.events.onGone?.('c1', 'deleted');
    panel.events.onGone?.('other', 'deleted');
    expect(events.onGone).toHaveBeenCalledTimes(1);
    panel.events.onActed?.('c1', 'resolve');
    panel.events.onActed?.('other', 'reply');
    expect(vi.mocked(events.onActed).mock.calls).toEqual([['resolve']]);
  });

  it('swaps in a card opened from it, on no focus', () => {
    editor = { projectId: 'p1' };
    show(on());
    act(() => panels[panels.length - 1]!.onOpenCard('c7'));
    const panel = panels[panels.length - 1]!;
    expect(panel.cardId).toBe('c7');
    expect(panel.focus).toEqual({ kind: 'card' });
  });
});
