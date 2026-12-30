// @vitest-environment jsdom
// Delete Meeting (liveworkspace/docs/specs/004-index/item-calls.md "Deleting a meeting", Work Tracker 2060): an Editor
// deletes a meeting that is over from its details and lands back on the list; a failure keeps it; somebody else's
// delete takes a reader back to the list too.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { itemCalls, deleteCall, track, toast } = vi.hoisted(() => ({
  itemCalls: vi.fn(),
  deleteCall: vi.fn(),
  track: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock('../../lib/index-client', () => ({
  indexClient: {
    itemCalls,
    deleteMeeting: deleteCall,
    startItemCall: vi.fn(),
    listItems: async () => ({ items: [] }),
  },
}));
vi.mock('../../hooks/ui/useToast', () => ({ useToast: () => toast }));
vi.mock('../../bindings', () => ({
  workbench: {
    track,
    readPreferences: () => ({}),
    api: { currentBearer: async () => null },
  },
}));

import { IndexError, ITEM_CALLS_READ_MAX, type ItemMeeting } from '@liveworkspace/index-client';
import { emitSourceChanged } from '../sheet-links/sheet-link-signal';
import { deleteMeeting, setCallSource } from './item-call-store';
import { deleteMeetingQuestion } from './meeting-words';
import { Editor, flush, meeting, nested, reads } from './item-call-test-kit';

beforeAll(async () => {
  await import('./MeetingsScreen');
});

const NOW = new Date(2026, 11, 10, 15, 0).getTime();
const ended = (id: string, hoursAgo: number, over: Partial<ItemMeeting> = {}) =>
  meeting({
    id,
    live: false,
    people: 0,
    startedAt: NOW - hoursAgo * 3_600_000,
    endedAt: NOW - hoursAgo * 3_600_000 + 60_000,
    ...over,
  });

// What the index holds, as its read answers it; `canDelete` as it judges the reader.
let held: ItemMeeting[] = [];
let canDelete: boolean | undefined = true;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  nested.current = null;
  held = [ended('a', 1), ended('b', 2), ended('c', 3)];
  canDelete = true;
  itemCalls.mockImplementation(async () => ({
    ...reads(held.find((m) => m.live) ?? null, [...held]),
    ...(canDelete === undefined ? {} : { canDelete }),
  }));
  deleteCall.mockImplementation(async (_item: string, id: string) => {
    held = held.filter((m) => m.id !== id);
  });
});
afterEach(() => {
  cleanup();
  act(() => setCallSource(null));
  vi.useRealTimers();
  vi.clearAllMocks();
});

const row = (id: string) => document.querySelector<HTMLElement>(`[data-meeting-row="${id}"]`);
const detail = () => document.querySelector('[data-meeting-detail]');
const button = () => document.querySelector<HTMLButtonElement>('[data-meeting-delete]');
const told = () =>
  emitSourceChanged({ app: 'livediagram', itemId: 'D1', sheetIds: [], calls: true });

async function openMeeting(id: string, props: Parameters<typeof Editor>[0] = {}) {
  render(<Editor {...props} />);
  await flush();
  fireEvent.click(screen.getByText('Tool Meetings'));
  await flush();
  fireEvent.click(row(id)!);
  await waitFor(() => expect(detail()).not.toBeNull());
}
async function ask() {
  fireEvent.click(button()!);
  return screen.findByRole('alertdialog', { name: 'Delete this meeting?' });
}
async function confirm() {
  fireEvent.click(within(await ask()).getByRole('button', { name: 'Delete' }));
  await flush();
}

describe('Delete Meeting', () => {
  it('asks first, then deletes, returns to the list with the next meeting focused, and says so', async () => {
    await openMeeting('b');
    expect(screen.getByRole('link', { name: 'Open the Space' })).toBeTruthy();
    const question = await ask();
    expect(question.textContent).toContain('deleted for everyone who can open this canvas');
    expect(question.textContent).toContain('This can’t be undone.');
    expect(question.textContent).toContain('Any summary page or plan it saved stays.');
    expect(deleteCall).not.toHaveBeenCalled();
    fireEvent.click(within(question).getByRole('button', { name: 'Delete' }));
    await flush();
    expect(deleteCall).toHaveBeenCalledExactlyOnceWith('D1', 'b', { code: 'link1' });
    expect(detail()).toBeNull();
    expect(nested.current).toBeNull();
    expect(row('b')).toBeNull();
    expect(document.activeElement).toBe(row('c'));
    expect(toast.success).toHaveBeenCalledExactlyOnceWith('Meeting deleted');
    // Its own reader isn't told somebody deleted it.
    expect(toast.info).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('UI', 'Deleted', 'Meeting');
    // The read after it agrees, and it stays gone.
    await flush();
    expect(row('b')).toBeNull();
    expect(row('a')).not.toBeNull();
  });

  it('lands on the meeting before the last one, and on the list itself once none are left', async () => {
    held = [ended('a', 1), ended('b', 2)];
    await openMeeting('b');
    await confirm();
    expect(document.activeElement).toBe(row('a'));
    fireEvent.click(row('a')!);
    await waitFor(() => expect(detail()).not.toBeNull());
    await confirm();
    expect(await screen.findByText('No meetings yet')).toBeTruthy();
    expect(document.activeElement).toBe(document.querySelector('[data-meetings-list]'));
  });

  it('deletes nothing on Cancel or Escape', async () => {
    await openMeeting('a');
    fireEvent.click(within(await ask()).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.keyDown(await ask(), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(document.activeElement).toBe(button());
    expect(deleteCall).not.toHaveBeenCalled();
    expect(detail()).not.toBeNull();
  });

  it('works while the index answers: Deleting, no second press', async () => {
    let answer: () => void = () => undefined;
    deleteCall.mockReturnValue(new Promise<void>((done) => (answer = done)));
    await openMeeting('a');
    await confirm();
    expect(button()!.textContent).toBe('Deleting');
    expect(document.activeElement).toBe(button());
    fireEvent.click(button()!);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    held = held.filter((m) => m.id !== 'a');
    await act(async () => answer());
    expect(detail()).toBeNull();
  });

  it('keeps the meeting open and says so when the delete fails', async () => {
    deleteCall.mockRejectedValue(new Error('offline'));
    await openMeeting('a');
    await confirm();
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      'The meeting couldn’t be deleted. Try again in a moment.',
    );
    expect(track).toHaveBeenCalledWith('UI', 'Refused', 'MeetingDelete');
    expect(track).not.toHaveBeenCalledWith('UI', 'Deleted', 'Meeting');
    expect(detail()).not.toBeNull();
    expect(button()!.textContent).toBe('Delete Meeting');
    act(() => nested.current!.back());
    expect(row('a')).not.toBeNull();
  });

  it('offers Join, not Delete, for a call gone live again as it was deleted', async () => {
    await openMeeting('a');
    deleteCall.mockImplementation(async () => {
      held = held.map((m) => (m.id === 'a' ? { ...m, live: true, people: 1, endedAt: null } : m));
      throw new IndexError(409, 'meeting_live');
    });
    await confirm();
    expect(toast.error).toHaveBeenCalledWith('The meeting is live again, so it wasn’t deleted.');
    await waitFor(() => expect(document.querySelector('[data-meeting-join]')).not.toBeNull());
    expect(button()).toBeNull();
  });

  it('takes an open question away when the call goes live again', async () => {
    await openMeeting('a');
    await ask();
    held = held.map((m) => (m.id === 'a' ? { ...m, live: true, people: 1, endedAt: null } : m));
    await act(async () => told());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(button()).toBeNull();
  });

  it('counts one somebody else deleted first as deleted', async () => {
    deleteCall.mockImplementation(async () => {
      held = held.filter((m) => m.id !== 'a');
      throw new IndexError(404, 'meeting_gone');
    });
    await openMeeting('a');
    await confirm();
    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Meeting deleted');
    expect(row('a')).toBeNull();
    expect(row('b')).not.toBeNull();
  });

  it('is an Editor’s: not shown when the index says no, or says nothing', async () => {
    for (const answer of [false, undefined]) {
      canDelete = answer;
      await openMeeting('a');
      expect(button()).toBeNull();
      expect(screen.getByRole('link', { name: 'Open the Space' })).toBeTruthy();
      cleanup();
      act(() => setCallSource(null));
    }
    // With no Space to open either, there is no foot at all.
    held = [ended('z', 1, { link: '', spaceId: null })];
    await openMeeting('z');
    expect(document.querySelector('[data-tool-footer]')).toBeNull();
  });

  it('shows for a guest Editor, and alone where the meeting has no Space left', async () => {
    held = [ended('z', 1, { link: '', spaceId: null })];
    await openMeeting('z', { signedIn: false });
    expect(button()).not.toBeNull();
    expect(screen.queryByRole('link', { name: 'Open the Space' })).toBeNull();
  });

  it('says when its Space goes to the Trash with it', () => {
    expect(deleteMeetingQuestion({ spaceGoes: true }, 'plan')).toContain(
      'The Space made for it goes to the Trash.',
    );
    expect(deleteMeetingQuestion({}, 'plan')).not.toContain('Trash');
  });
});

describe('a meeting somebody else deletes', () => {
  it('takes whoever has it open back to the list, and says why', async () => {
    await openMeeting('b');
    held = held.filter((m) => m.id !== 'b');
    await act(async () => told());
    expect(detail()).toBeNull();
    expect(nested.current).toBeNull();
    expect(row('b')).toBeNull();
    expect(document.activeElement).toBe(row('c'));
    expect(toast.info).toHaveBeenCalledExactlyOnceWith('That meeting was deleted');
  });

  it('leaves the keyboard where it is when it is somewhere else', async () => {
    await openMeeting('b');
    const elsewhere = document.body.appendChild(document.createElement('input'));
    elsewhere.focus();
    held = held.filter((m) => m.id !== 'b');
    await act(async () => told());
    expect(detail()).toBeNull();
    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  });

  it('only leaves the list for someone looking at the list', async () => {
    render(<Editor />);
    await flush();
    fireEvent.click(screen.getByText('Tool Meetings'));
    await flush();
    held = held.filter((m) => m.id !== 'b');
    await act(async () => told());
    expect(row('b')).toBeNull();
    expect(toast.info).not.toHaveBeenCalled();
  });

  it('is not said of one newer meetings pushed past the read’s cap', async () => {
    held = Array.from({ length: ITEM_CALLS_READ_MAX }, (_, i) => ended(`m${i}`, i + 1));
    const oldest = `m${ITEM_CALLS_READ_MAX - 1}`;
    await openMeeting(oldest);
    held = [ended('new', 0.5), ...held.filter((m) => m.id !== oldest)];
    await act(async () => told());
    expect(detail()).toBeNull();
    expect(toast.info).not.toHaveBeenCalled();
  });
});

describe('deleteMeeting', () => {
  it('leaves another item’s calls alone when the editor moved on meanwhile, and does nothing with none open', async () => {
    await deleteMeeting('a');
    expect(deleteCall).not.toHaveBeenCalled();
    const at = (id: string) =>
      setCallSource({ app: 'livediagram', id, title: '', share: null, canStart: true });
    at('D1');
    await flush();
    const reading = itemCalls.mock.calls.length;
    const deleting = deleteMeeting('a');
    at('D2');
    await deleting;
    // D2's own first read, and none for D1's meeting.
    expect(itemCalls.mock.calls.slice(reading).map((c): unknown => c[0])).toEqual(['D2']);
  });
});
