// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livehuddle/document';
import type { Participant } from '@/lib/identity';
import { bindWorkbench } from '@/lib/workbench-bindings';
import { CollaboratorsDialog } from '@/components/dialogs/CollaboratorsDialog';
import { MiniViewRow } from '@/components/calls/mini-view/MiniViewRow';
import { MeetingInviteDialog, NOBODY_TO_INVITE } from './MeetingInviteDialog';
import { StartKindSwitch } from './StartKindSwitch';
import { MEETING_BADGE_MAX_SCREEN_SCALE, meetingBadgeScale } from './MeetingBadges';

// docs/specs/012-collaboration/meetings.md: "Starting a Meeting", "Staying in the Space" (the people list's chip and the
// mini view) and "Side meetings" (the picker and a row's invite).
afterEach(cleanup);

const config = { gender: 'f', hair: 'long', hairColour: 'black' } as never;
const person = (id: string, name: string): Participant => ({
  id,
  name,
  color: '#0ea5e9',
  status: 'online',
});

function people(over: Partial<Parameters<typeof CollaboratorsDialog>[0]> = {}) {
  bindWorkbench();
  return render(
    <CollaboratorsDialog
      participantsByTab={
        new Map([['t1', [person('me', 'Me'), person('sam', 'Sam'), person('al', 'Al')]]])
      }
      tabs={[{ id: 't1', name: 'Overview' }] as unknown as Tab[]}
      activeId="t1"
      selfId="me"
      selfRole="participate"
      focusId={null}
      followingId={null}
      onFollow={vi.fn()}
      onStopFollowing={vi.fn()}
      facilitatorId={null}
      isFacilitator={false}
      isOwner={false}
      onMakeFacilitator={vi.fn()}
      onTakeFacilitation={vi.fn()}
      onStepDown={vi.fn()}
      onGoToTab={vi.fn()}
      onClose={vi.fn()}
      {...over}
    />,
  );
}

describe('Start a Meeting beside Create a Space', () => {
  it('leads with Create a Space, pressed, and Start a Meeting beside it', () => {
    const onStartMeeting = vi.fn();
    render(<StartKindSwitch onStartMeeting={onStartMeeting} />);
    const group = screen.getByRole('group', { name: 'How to start' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Create a Space', 'Start a Meeting']);
    expect(buttons[0]!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(buttons[1]!);
    expect(onStartMeeting).toHaveBeenCalledTimes(1);
  });
});

describe('the people list in a Meeting', () => {
  it('chips everyone in a Meeting, you included, and invites the rest from their row', () => {
    const onInviteToMeeting = vi.fn();
    people({
      inMeeting: new Set(['me', 'sam']),
      invitable: new Set(['al']),
      onInviteToMeeting,
    });
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelectorAll('[data-in-meeting]')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Invite Sam to a Meeting' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Invite Al to a Meeting' }));
    expect(onInviteToMeeting).toHaveBeenCalledWith('al');
  });

  it('offers no invite where you cannot send one', () => {
    people({ inMeeting: new Set(), invitable: new Set(['al', 'sam']) });
    expect(screen.queryByRole('button', { name: /to a Meeting/ })).toBeNull();
  });

  it('says In a Meeting beside a name in the mini view', () => {
    render(
      <ul>
        <MiniViewRow
          person={{
            id: 'a',
            name: 'Sam',
            color: '#123',
            config,
            status: null,
            self: false,
            meeting: true,
          }}
          hand={null}
          level={0}
        />
      </ul>,
    );
    expect(screen.getByRole('listitem', { name: 'Sam, in a meeting' })).toBeTruthy();
    expect(screen.getByText('In a Meeting')).toBeTruthy();
  });
});

describe('Invite to a Meeting', () => {
  const invitee = (id: string, name: string) => ({
    id,
    name,
    color: '#335577',
    config,
    meeting: null,
    muted: false,
    self: false,
  });

  it('sends nothing until someone is ticked, then the ones ticked', () => {
    bindWorkbench();
    const onSend = vi.fn();
    render(
      <MeetingInviteDialog
        people={[invitee('a', 'Sam'), invitee('b', 'Alex')]}
        onSend={onSend}
        onClose={vi.fn()}
      />,
    );
    const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Send Invites' });
    expect(send.disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Alex' }));
    expect(send.disabled).toBe(false);
    fireEvent.click(send);
    expect(onSend).toHaveBeenCalledWith(['b']);
  });

  it('says so when nobody can be invited', () => {
    bindWorkbench();
    render(<MeetingInviteDialog people={[]} onSend={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText(NOBODY_TO_INVITE)).toBeTruthy();
  });
});

describe('the In a Meeting badge', () => {
  it('scales with the character, capped on screen at a close zoom', () => {
    expect(meetingBadgeScale(1, 1)).toBe(1);
    expect(meetingBadgeScale(0.8, 0.5)).toBe(0.8);
    // 180% walking zoom: never more than the cap on screen.
    expect(meetingBadgeScale(1, 1.8) * 1.8).toBeCloseTo(MEETING_BADGE_MAX_SCREEN_SCALE);
    expect(meetingBadgeScale(1.5, 3) * 3).toBeCloseTo(MEETING_BADGE_MAX_SCREEN_SCALE);
  });
});
