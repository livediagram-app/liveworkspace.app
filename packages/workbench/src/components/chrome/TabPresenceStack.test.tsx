// @vitest-environment jsdom

import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { participantBadges } from '../../lib/collaborator-roster';
import {
  PRESENCE_LEAVE_MS,
  PRESENCE_SETTLE_MS,
  createTabPresenceStack,
  type StackParticipant,
} from './TabPresenceStack';

// liveworkspace/docs/specs/011-workbench/peer-activity.md "Arriving and leaving", and the stack's own rules from each
// product's collaborator-enhancements.md, follow-me-viewport.md and touch-targets.md.

const person = (id: string, name: string): StackParticipant => ({
  id,
  name,
  color: '#0ea5e9',
  status: 'online',
});

const TabPresenceStack = createTabPresenceStack<StackParticipant>({
  Avatar: ({ participant, badges }) => (
    <span data-face={participant.id} data-badges={badges?.join(',')}>
      {participant.name}
    </span>
  ),
  badges: participantBadges,
});
const Toured = createTabPresenceStack<StackParticipant>({
  Avatar: ({ participant }) => <span>{participant.name}</span>,
  badges: participantBadges,
  tourId: 'presence',
});

const ada = person('a', 'Ada');
const bo = person('b', 'Bo');

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const slots = (c: HTMLElement, state: string) =>
  c.querySelectorAll(`[data-presence-slot="${state}"]`).length;

describe('TabPresenceStack', () => {
  it('lifts an agent over the person beside it, so the overlap never hides its mark', () => {
    const agentRow: StackParticipant = { ...person('x', "Ada's Agent"), agent: true };
    const view = render(
      <TabPresenceStack participants={[ada, agentRow]} selfId="me" selfRole="edit" />,
    );
    const [first, second] = [
      ...view.container.querySelectorAll<HTMLElement>('[data-presence-slot]'),
    ];
    expect(Number(second!.style.zIndex)).toBeGreaterThan(Number(first!.style.zIndex));
  });

  it('pulses nobody in the first roster, then pulses one who joins later, once, with no scale', () => {
    const view = render(<TabPresenceStack participants={[ada]} selfId="me" selfRole="edit" />);
    // The room's first roster lands moments after mount: those already here arrive plainly.
    view.rerender(<TabPresenceStack participants={[ada, bo]} selfId="me" selfRole="edit" />);
    expect(slots(view.container, 'joined')).toBe(0);
    act(() => {
      vi.advanceTimersByTime(PRESENCE_SETTLE_MS);
    });
    const cy = person('c', 'Cy');
    view.rerender(<TabPresenceStack participants={[ada, bo, cy]} selfId="me" selfRole="edit" />);
    const joined = view.container.querySelector<HTMLElement>('[data-presence-slot="joined"]')!;
    expect(joined.textContent).toBe('Cy');
    expect(joined.className).toContain('presence-join');
    expect(joined.style.getPropertyValue('--presence-colour')).toBe('#0ea5e9');
    expect(joined.className).not.toMatch(/scale|pop-in/);
  });

  it('pulses nobody in a first roster that lands after the settle window, ourselves included', () => {
    // A slow room: the stack mounts empty and the roster arrives well past PRESENCE_SETTLE_MS.
    const me = person('me', 'Me');
    const view = render(<TabPresenceStack participants={[]} selfId="me" selfRole="edit" />);
    act(() => {
      vi.advanceTimersByTime(PRESENCE_SETTLE_MS * 3);
    });
    view.rerender(<TabPresenceStack participants={[me, ada]} selfId="me" selfRole="edit" />);
    expect(slots(view.container, 'joined')).toBe(0);
    act(() => {
      vi.advanceTimersByTime(PRESENCE_SETTLE_MS);
    });
    view.rerender(<TabPresenceStack participants={[me, ada, bo]} selfId="me" selfRole="edit" />);
    expect(slots(view.container, 'joined')).toBe(1);
    expect(view.container.querySelector('[data-presence-slot="joined"]')!.textContent).toBe('Bo');
  });

  it('never pulses our own face, even when it lands after the others', () => {
    const me = person('me', 'Me');
    const view = render(<TabPresenceStack participants={[ada]} selfId="me" selfRole="edit" />);
    act(() => {
      vi.advanceTimersByTime(PRESENCE_SETTLE_MS);
    });
    view.rerender(<TabPresenceStack participants={[ada, me]} selfId="me" selfRole="edit" />);
    expect(slots(view.container, 'joined')).toBe(0);
  });

  it('holds a leaver for its fade and slide out, then drops it', () => {
    const view = render(<TabPresenceStack participants={[ada, bo]} selfId="me" selfRole="edit" />);
    view.rerender(<TabPresenceStack participants={[ada]} selfId="me" selfRole="edit" />);
    expect(view.container.querySelectorAll('.presence-leave')).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(PRESENCE_LEAVE_MS - 1);
    });
    expect(view.container.querySelectorAll('.presence-leave')).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(view.container.querySelectorAll('.presence-leave')).toHaveLength(0);
    expect(slots(view.container, 'here')).toBe(1);
  });

  it('keeps a leaver who comes back', () => {
    const view = render(<TabPresenceStack participants={[ada, bo]} selfId="me" selfRole="edit" />);
    view.rerender(<TabPresenceStack participants={[ada]} selfId="me" selfRole="edit" />);
    view.rerender(<TabPresenceStack participants={[ada, bo]} selfId="me" selfRole="edit" />);
    act(() => {
      vi.advanceTimersByTime(PRESENCE_LEAVE_MS);
    });
    expect(view.container.querySelectorAll('.presence-leave')).toHaveLength(0);
    expect(view.container.querySelectorAll('[data-presence-slot]')).toHaveLength(2);
  });

  // docs/specs/012-collaboration/follow-me-viewport.md "Who follows whom": a count on our own avatar only.
  it('shows how many follow us on our own avatar, and nowhere else', () => {
    const me = person('me', 'Me');
    const view = render(
      <TabPresenceStack participants={[me, ada]} selfId="me" selfRole="edit" followerCount={2} />,
    );
    expect(view.container.querySelectorAll('[aria-label="2 following you"]')).toHaveLength(1);
    expect(view.container.querySelector('[data-face="me"]')!.getAttribute('data-badges')).toBe(
      'You,Editor,2 Following You',
    );
    view.rerender(<TabPresenceStack participants={[me, ada]} selfId="me" selfRole="edit" />);
    expect(view.container.querySelector('[aria-label$="following you"]')).toBeNull();
  });

  // docs/specs/004-interface-design/touch-targets.md "A tab's presence avatars".
  it('gives each avatar and the +N badge a touch-sized tap area', () => {
    const open = vi.fn();
    const people = ['a', 'b', 'c', 'd', 'e'].map((id) => person(id, id.toUpperCase()));
    const view = render(
      <TabPresenceStack
        participants={people}
        selfId="me"
        selfRole="edit"
        onOpenCollaborators={open}
      />,
    );
    const buttons = [...view.container.querySelectorAll<HTMLButtonElement>('button')];
    expect(buttons).toHaveLength(4);
    for (const b of buttons) {
      expect(b.className).toMatch(/(^|\s)relative(\s|$)/);
      expect(b.className).toContain('touch-target-y');
      expect(b.className).toContain('pointer-coarse:px-1');
    }
    const overlapped = [...view.container.querySelectorAll<HTMLElement>('.-mr-0\\.5')];
    expect(overlapped.length).toBeGreaterThan(0);
    for (const s of overlapped) expect(s.className).toContain('pointer-coarse:mr-0');
    view.getByRole('button', { name: '2 more participants on this tab' }).click();
    expect(open).toHaveBeenCalledWith(null);
    view.getByRole('button', { name: 'Collaborators, showing A' }).click();
    expect(open).toHaveBeenCalledWith('a');
  });

  it('leaves the +N badge inert with no Collaborators modal to open', () => {
    const people = ['a', 'b', 'c', 'd'].map((id) => person(id, id.toUpperCase()));
    const view = render(<TabPresenceStack participants={people} selfId="me" selfRole="edit" />);
    expect(view.getByRole('button', { name: '1 more participant on this tab' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it("carries the editor's tour anchor where it has one", () => {
    const view = render(<Toured participants={[ada]} selfId="me" selfRole="edit" />);
    expect(view.container.querySelector('[data-tour-id="presence"]')).not.toBeNull();
    const plain = render(<TabPresenceStack participants={[ada]} selfId="me" selfRole="edit" />);
    expect(plain.container.querySelector('[data-tour-id]')).toBeNull();
  });
});
