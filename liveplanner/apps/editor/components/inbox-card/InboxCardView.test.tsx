// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InboxCardFocus } from '@liveplanner/api-schema';
import type { InboxCardEvents } from './InboxCardPanel';

// docs/specs/013-workspace/workbench-embeds.md "The card page": the card the address names, then each card the Inbox
// names by `inbox-focus`; the card's ready, gone and acted told to the Inbox; the Inbox's keys handed up while no
// field has the keyboard, R the card's own reply box; and, for a plan it can't open, `card-gone` for the address's
// card alone.

type Shown = {
  cardId: string;
  focus: InboxCardFocus;
  events: InboxCardEvents;
  onOpenCard: (id: string) => void;
};
const shown: Shown[] = [];
const sent: unknown[] = [];
let listener: ((message: unknown) => void) | null = null;
let session: {
  port: { send: (m: unknown) => void; subscribe: (l: (m: unknown) => void) => () => void };
} | null;

vi.mock('./InboxCardPanel', () => ({
  InboxCardPanel: (props: Shown) => {
    shown.push(props);
    return (
      <div data-testid="card" data-card={props.cardId}>
        <div data-card-composer="">
          <textarea aria-label="Reply" />
        </div>
      </div>
    );
  },
}));
vi.mock('@/components/providers/workbench-session-context', () => ({
  useWorkbenchProjectSession: () => session,
}));
vi.mock('@/components/plan/threads/useCardThreadsValue', () => ({
  useCardThreadsValue: () => null,
}));
vi.mock('@/app/project/[id]/EditorContext', () => ({
  useEditorContext: () => ({
    plan: { context: { self: null, openItem: () => {}, announce: () => {} } },
    cardThreads: { store: null },
    cardThreadsAccess: { canComment: true, isEditor: true },
    selfParticipant: { id: 'user_1' },
    projectId: 'p1',
    projectName: 'Plan',
    voteSelfId: 'user_1',
  }),
}));

const { InboxCardView } = await import('./InboxCardView');
const { InboxCardGoneNotice } = await import('./InboxCardGoneNotice');
const { cardOfAddress } = await import('./card-address');

beforeEach(() => {
  shown.length = 0;
  sent.length = 0;
  listener = null;
  session = {
    port: {
      send: (m) => void sent.push(m),
      subscribe: (l) => {
        listener = l;
        return () => {
          listener = null;
        };
      },
    },
  };
  window.history.replaceState(null, '', '/embed/card?d=p1&card=c1');
});
afterEach(cleanup);

const last = () => shown[shown.length - 1]!;

describe('the card page', () => {
  it('shows the card the address names, then each card the Inbox names', () => {
    render(<InboxCardView />);
    expect(last().cardId).toBe('c1');
    expect(last().focus).toEqual({ kind: 'card' });
    act(() => listener?.({ type: 'liveplanner:theme', v: 1, colourScheme: 'dark' }));
    expect(last().cardId).toBe('c1');
    act(() =>
      listener?.({
        type: 'liveplanner:inbox-focus',
        v: 1,
        cardId: 'c2',
        focus: { kind: 'thread', threadId: 't1' },
      }),
    );
    expect(last().cardId).toBe('c2');
    expect(last().focus).toEqual({ kind: 'thread', threadId: 't1' });
    // A card opened from it (a link, a child) swaps in, on no focus.
    act(() => last().onOpenCard('c3'));
    expect(last().cardId).toBe('c3');
    expect(last().focus).toEqual({ kind: 'card' });
  });

  it('puts the caret in the reply box when the Inbox’s list asks (R from the list)', () => {
    render(<InboxCardView />);
    const box = screen.getByRole('textbox', { name: 'Reply' });
    expect(document.activeElement).not.toBe(box);
    act(() => listener?.({ type: 'liveplanner:inbox-reply', v: 1 }));
    expect(document.activeElement).toBe(box);
    // Still on the same card.
    expect(last().cardId).toBe('c1');
  });

  it('tells the Inbox the card is ready, gone or acted on, with the reader’s say', () => {
    render(<InboxCardView />);
    const { events } = last();
    events.onReady?.('c1', true, true);
    events.onReady?.('c1', false, true);
    events.onReady?.('c1', false, false);
    events.onGone?.('c1', 'deleted');
    events.onActed?.('c1', 'reply');
    expect(sent).toEqual([
      { type: 'liveplanner:card-ready', v: 1, cardId: 'c1', role: 'edit' },
      { type: 'liveplanner:card-ready', v: 1, cardId: 'c1', role: 'participate' },
      { type: 'liveplanner:card-ready', v: 1, cardId: 'c1', role: 'view' },
      { type: 'liveplanner:card-gone', v: 1, cardId: 'c1', reason: 'deleted' },
      { type: 'liveplanner:card-acted', v: 1, cardId: 'c1', verb: 'reply' },
    ]);
  });

  it('hands the Inbox its keys, puts R in the reply box, and lets a field go on Escape', () => {
    render(<InboxCardView />);
    fireEvent.keyDown(window, { key: 'j' });
    fireEvent.keyDown(window, { key: 'E' });
    expect(sent).toEqual([
      { type: 'liveplanner:card-keys', v: 1, key: 'j' },
      { type: 'liveplanner:card-keys', v: 1, key: 'e' },
    ]);
    fireEvent.keyDown(window, { key: 'r' });
    const box = screen.getByRole('textbox', { name: 'Reply' });
    expect(document.activeElement).toBe(box);
    // In the field every key is the field's; Escape lets it go.
    fireEvent.keyDown(box, { key: 'j' });
    expect(sent).toHaveLength(2);
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(document.activeElement).not.toBe(box);
    // An unbound key, and a modified one, are nobody's.
    fireEvent.keyDown(window, { key: 'x' });
    fireEvent.keyDown(window, { key: 'j', metaKey: true });
    expect(sent).toHaveLength(2);
  });

  it('draws nothing for an address with no card, and works with no Inbox bound', () => {
    session = null;
    window.history.replaceState(null, '', '/embed/card?d=p1');
    const { container } = render(<InboxCardView />);
    expect(container.querySelector('[data-testid="card"]')).toBeNull();
    fireEvent.keyDown(window, { key: 'j' });
    expect(sent).toEqual([]);
  });
});

describe('a plan the card page can’t open', () => {
  it('tells the Inbox the address’s card is gone, and why', () => {
    render(
      <InboxCardGoneNotice reason="no-access">
        <p>Gone</p>
      </InboxCardGoneNotice>,
    );
    expect(screen.getByText('Gone')).toBeTruthy();
    expect(sent).toEqual([
      { type: 'liveplanner:card-gone', v: 1, cardId: 'c1', reason: 'no-access' },
    ]);
  });

  it('tells nothing without a card in the address or an Inbox', () => {
    window.history.replaceState(null, '', '/embed/card?d=p1');
    render(<InboxCardGoneNotice reason="deleted">x</InboxCardGoneNotice>);
    cleanup();
    session = null;
    window.history.replaceState(null, '', '/embed/card?d=p1&card=c1');
    render(<InboxCardGoneNotice reason="deleted">x</InboxCardGoneNotice>);
    expect(sent).toEqual([]);
  });
});

describe('cardOfAddress', () => {
  it('reads the card, never an overlong one', () => {
    expect(cardOfAddress('?d=p&card=c1')).toBe('c1');
    expect(cardOfAddress('?d=p')).toBeNull();
    expect(cardOfAddress(`?card=${'x'.repeat(65)}`)).toBeNull();
  });
});
