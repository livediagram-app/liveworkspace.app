// @vitest-environment jsdom
// A call's item in its Meeting (docs/specs/012-collaboration/calls-from-items.md "The item in a Meeting", Work Tracker
// 1937): pinned as the large tile, its frame with the viewer's own access, Unpin and Pin each person's own, a shared
// screen first; only the tab's own Meeting of a Space that is a call shows it.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LiveEmbedFrame } from '@liveworkspace/workbench/components/live-embed/useLiveEmbedFrame';
import { enterMeeting, resetMeeting } from '@/lib/meeting/meeting-store';
import { publishMeetingRoster, resetMeetingRoster } from '@/lib/meeting/meeting-roster';
import { resetMeetingInvites } from '@/lib/meeting/meeting-invites';
import {
  meetingItem,
  meetingItemOf,
  setMeetingItem,
  useHandMeetingItem,
} from '@/lib/meeting/meeting-item';
import { resetCallSelf, setCallSelf } from '@/lib/calls/calls-store';
import { resetCallMedia, setCallMedia } from '@/lib/calls/calls-media-store';
import { MeetingView } from './MeetingView';

const { frame, openCallItem, asked } = vi.hoisted(() => {
  const frame: { current: LiveEmbedFrame } = { current: { state: 'loading' } };
  const asked: { item: unknown; active: boolean }[] = [];
  return { frame, openCallItem: vi.fn(), asked };
});
vi.mock('@liveworkspace/workbench/components/live-embed/useLiveEmbedFrame', () => ({
  useLiveEmbedFrame: (input: { item: unknown; active: boolean }) => {
    asked.push({ item: input.item, active: input.active });
    return { ...frame.current, retry: vi.fn() };
  },
}));
vi.mock('@liveworkspace/workbench/components/request-access/RequestAccessButton', () => ({
  RequestAccessButton: ({ itemId }: { itemId: string }) => (
    <button type="button">Request Access to {itemId}</button>
  ),
}));
vi.mock('@liveworkspace/workbench/components/providers/deferred-auth', () => ({
  useDeferredAuth: () => ({ isSignedIn: true }),
}));
vi.mock('@/components/item-call/CallItemCard', () => ({ openCallItem }));

const CALL = {
  item: {
    app: 'liveplanner' as const,
    id: 'P1',
    title: 'Launch Plan',
    link: 'https://liveplanner.app/board/P1',
  },
};

const config = { gender: 'f', hair: 'long', hairColour: 'black' } as never;
const row = (id: string, meeting: string | null) => ({
  id,
  name: `P${id}`,
  color: '#335577',
  avatar: { x: 0, y: 0, walking: false, config, ...(meeting ? { meeting } : {}) } as never,
});
const self = (meeting: string | null) => ({
  name: 'You',
  color: '#000000',
  config,
  meeting,
  muted: true,
});

function inMeeting(kind: 'space' | 'room' | 'side' = 'space') {
  const id = kind === 'space' ? 'space' : kind === 'room' ? 'room-r1' : 'side-x';
  publishMeetingRoster({ self: self(id), rows: [row('a', id), row('b', id)] });
  enterMeeting(id, kind, kind === 'room' ? 'Garden' : undefined);
}

beforeEach(() => {
  frame.current = { state: 'loading' };
  asked.length = 0;
  setMeetingItem(meetingItemOf(CALL));
});
afterEach(() => {
  cleanup();
  setMeetingItem(null);
  resetMeeting();
  resetMeetingRoster();
  resetMeetingInvites();
  resetCallSelf();
  resetCallMedia();
  openCallItem.mockReset();
});

const tiles = (view: HTMLElement) =>
  [...view.querySelectorAll('[data-meeting-tile]')].map((t) => t.getAttribute('data-meeting-tile'));

describe('the item in a Meeting', () => {
  it('pins the item as the large tile, the people in the strip beside it', async () => {
    inMeeting();
    render(<MeetingView onLeave={vi.fn()} />);
    const view = await screen.findByRole('region', { name: 'Meeting' });
    const stage = view.querySelector('[data-meeting-item-stage]')!;
    expect(stage).toBeTruthy();
    expect(
      within(stage as HTMLElement).getByRole('figure', { name: 'Launch Plan, pinned' }),
    ).toBeTruthy();
    expect(tiles(view)).toEqual(['self', 'a', 'b']);
    expect(view.querySelector('[data-meeting-grid]')).toBeNull();
    // Opened with the viewer's own access, the frame a live embed's.
    expect(asked.at(-1)).toEqual({ item: { app: 'liveplanner', itemId: 'P1' }, active: true });
    expect(within(view).getByRole('status').textContent).toBe('Opening Launch Plan');
    fireEvent.click(within(view).getByRole('button', { name: 'Open Item' }));
    expect(openCallItem).toHaveBeenCalledWith({ item: CALL.item });
  });

  it('Unpin gives the stage back, the item the first tile, and Pin puts it back', async () => {
    inMeeting();
    render(<MeetingView onLeave={vi.fn()} />);
    const view = await screen.findByRole('region', { name: 'Meeting' });
    fireEvent.click(within(view).getByRole('button', { name: 'Unpin' }));
    expect(view.querySelector('[data-meeting-item-stage]')).toBeNull();
    expect(view.querySelector('[data-meeting-grid]')).toBeTruthy();
    expect(tiles(view)).toEqual(['item', 'self', 'a', 'b']);
    expect(view.querySelector('[data-meeting-grid]')!.getAttribute('data-columns')).toBe('2');
    fireEvent.click(await within(view).findByRole('button', { name: 'Pin' }));
    expect(view.querySelector('[data-meeting-item-stage]')).toBeTruthy();
  });

  it('keeps the item tile on the page past nine, so a large call still pages', async () => {
    const rows = Array.from({ length: 12 }, (_, i) => row(String(i + 10), 'space'));
    publishMeetingRoster({ self: self('space'), rows });
    enterMeeting('space', 'space');
    render(<MeetingView onLeave={vi.fn()} />);
    const view = await screen.findByRole('region', { name: 'Meeting' });
    // Pinned: the strip holds a page of nine.
    expect(tiles(view)).toHaveLength(9);
    fireEvent.click(within(view).getByRole('button', { name: 'Unpin' }));
    // In the grid the item takes one of the nine.
    expect(tiles(view)).toHaveLength(9);
    expect(tiles(view)[0]).toBe('item');
  });

  it('gives a shared screen the stage, the item first in the strip with no Pin', async () => {
    inMeeting();
    setCallSelf({ screen: 'on' });
    setCallMedia('self', 'screen', {} as MediaStream);
    render(<MeetingView onLeave={vi.fn()} />);
    const view = await screen.findByRole('region', { name: 'Meeting' });
    expect(view.querySelector('[data-meeting-screen]')).toBeTruthy();
    expect(view.querySelector('[data-meeting-item-stage]')).toBeNull();
    expect(tiles(view)[0]).toBe('item');
    expect(within(view).queryByRole('button', { name: 'Pin' })).toBeNull();
    expect(within(view).getAllByRole('button', { name: 'Open Item' })).toHaveLength(1);
  });

  it("shows no item in a Room's or a side meeting, nor in a Space that is no call", async () => {
    inMeeting('room');
    const { unmount } = render(<MeetingView onLeave={vi.fn()} />);
    let view = await screen.findByRole('region', { name: 'Garden' });
    expect(tiles(view)).not.toContain('item');
    unmount();
    resetMeeting();
    setMeetingItem(null);
    inMeeting();
    render(<MeetingView onLeave={vi.fn()} />);
    view = await screen.findByRole('region', { name: 'Meeting' });
    expect(view.querySelector('[data-meeting-item-stage]')).toBeNull();
    expect(tiles(view)).toEqual(['self', 'a', 'b']);
  });

  it('says why there is no frame: no access, gone, failed; and frames it once live', async () => {
    inMeeting();
    const shown = async (state: LiveEmbedFrame) => {
      cleanup();
      frame.current = state;
      render(<MeetingView onLeave={vi.fn()} />);
      return screen.findByRole('region', { name: 'Meeting' });
    };
    let view = await shown({ state: 'no-access' });
    expect(within(view).getByText("You don't have access to Launch Plan.")).toBeTruthy();
    expect(within(view).getByRole('button', { name: 'Request Access to P1' })).toBeTruthy();
    view = await shown({ state: 'gone' });
    expect(within(view).getByText('This file is no longer there.')).toBeTruthy();
    view = await shown({ state: 'failed' });
    expect(within(view).getByRole('button', { name: 'Try Again' })).toBeTruthy();
    view = await shown({
      state: 'live',
      src: 'https://liveplanner.app/embed',
      ready: true,
      tab: null,
    });
    const iframe = view.querySelector('iframe')!;
    expect(iframe.getAttribute('title')).toBe('Launch Plan');
    expect(iframe.getAttribute('sandbox')).toContain('allow-scripts');
  });
});

describe('the call item store', () => {
  it('takes the call read, never a Space, and drops it with the Space', () => {
    expect(meetingItemOf(null)).toBeNull();
    expect(meetingItemOf({ item: { ...CALL.item, app: 'livehuddle' } })).toBeNull();
    expect(meetingItemOf({ item: { ...CALL.item, app: 'livesites' } })).toBeNull();
    expect(meetingItemOf({ item: { ...CALL.item, app: 'livepeople' } })).toBeNull();
    expect(meetingItemOf({ item: { ...CALL.item, title: '  ' } })?.title).toBe('Untitled');
    const same = meetingItemOf(CALL);
    const before = meetingItem();
    setMeetingItem(same);
    expect(meetingItem()).toBe(before);

    setMeetingItem(null);
    function Host({ call }: { call: typeof CALL | null }) {
      useHandMeetingItem(call);
      return null;
    }
    const { rerender, unmount } = render(<Host call={CALL} />);
    expect(meetingItem()?.live).toEqual({ app: 'liveplanner', itemId: 'P1' });
    act(() => rerender(<Host call={null} />));
    expect(meetingItem()).toBeNull();
    act(() => rerender(<Host call={CALL} />));
    unmount();
    expect(meetingItem()).toBeNull();
  });
});
