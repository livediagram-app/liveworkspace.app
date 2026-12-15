// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enterMeeting, meetingPage, resetMeeting } from '@/lib/meeting/meeting-store';
import { publishMeetingRoster, resetMeetingRoster } from '@/lib/meeting/meeting-roster';
import { resetMeetingInvites, sendInvites } from '@/lib/meeting/meeting-invites';
import { MeetingView } from './MeetingView';

// docs/specs/012-collaboration/meetings.md "The Meeting view", "Side meetings" and "Large meetings".

afterEach(() => {
  cleanup();
  resetMeeting();
  resetMeetingRoster();
  resetMeetingInvites();
});

const config = { gender: 'f', hair: 'long', hairColour: 'black' } as never;
const row = (id: string, meeting: string | null, muted = false) => ({
  id,
  name: `P${id}`,
  color: '#335577',
  avatar: { x: 0, y: 0, walking: false, config, ...(meeting ? { meeting, muted } : {}) } as never,
});
const self = (meeting: string | null) => ({
  name: 'You',
  color: '#000000',
  config,
  meeting,
  muted: true,
});

describe('<MeetingView>', () => {
  it('shows nothing in the Space', () => {
    const { container } = render(<MeetingView onLeave={vi.fn()} />);
    expect(container.innerHTML).toBe('');
  });

  it('draws a tile for everyone in your Meeting and nobody outside it, and Go to Space leaves', async () => {
    publishMeetingRoster({
      self: self('space'),
      rows: [row('a', 'space', true), row('b', 'space'), row('c', null), row('d', 'side-x')],
    });
    enterMeeting('space', 'space');
    const onLeave = vi.fn();
    render(<MeetingView onLeave={onLeave} />);
    const view = await screen.findByRole('region', { name: 'Meeting' });
    expect(within(view).getByText('3 people')).toBeTruthy();
    const tiles = [...view.querySelectorAll('[data-meeting-tile]')].map((t) =>
      t.getAttribute('data-meeting-tile'),
    );
    expect(tiles).toEqual(['self', 'a', 'b']);
    // The shown page goes to the call (never your own tile).
    expect(meetingPage()).toEqual(['a', 'b']);
    // No call here: no call controls, and no stray divider before People.
    expect(view.querySelector('[data-meeting-controls] [data-strip-divider]')).toBeNull();
    const leave = within(view).getAllByRole('button', { name: 'Go to Space' })[0]!;
    expect(document.activeElement).toBe(leave);
    fireEvent.click(leave);
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('waits on the people a side meeting invited, and says Leave Meeting', async () => {
    publishMeetingRoster({ self: self(null), rows: [row('a', null), row('b', null)] });
    sendInvites(['a', 'b'], vi.fn());
    render(<MeetingView onLeave={vi.fn()} />);
    const view = await screen.findByRole('region', { name: 'Side Meeting' });
    expect(within(view).getByText('Waiting for Pa and Pb')).toBeTruthy();
    expect(within(view).getAllByRole('button', { name: 'Leave Meeting' })).toHaveLength(2);
  });

  it('pages past nine, the page shown going to the call', async () => {
    const rows = Array.from({ length: 12 }, (_, i) => row(String(i + 10), 'space'));
    publishMeetingRoster({ self: self('space'), rows });
    enterMeeting('space', 'space');
    render(<MeetingView onLeave={vi.fn()} />);
    const view = await screen.findByRole('region', { name: 'Meeting' });
    expect(view.querySelectorAll('[data-meeting-tile]')).toHaveLength(9);
    fireEvent.click(within(view).getByRole('button', { name: 'Next page' }));
    expect(view.querySelectorAll('[data-meeting-tile]')).toHaveLength(4);
    expect(meetingPage()).toEqual(['18', '19', '20', '21']);
  });
});
