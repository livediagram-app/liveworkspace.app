// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, STATUS_SINCE_FIELD, type Item, type ItemTypeDef } from '@liveplanner/items';
import { InboxFocusProvider } from '../inbox-focus';
import { StatusTrack, movedMark } from './StatusTrack';

// docs/specs/026-plan/plan-board.md "The card layouts" and card-conditions.md "The status track": a move on the
// status track has an Undo, which puts the card back in its old status with when it entered it. Its boxes are all one
// width with no day count in them, a tick marks only a state the card's history shows it in, and a state whose Entry
// Rules the card misses is unavailable, saying why, and refused.

type Action = { actions: { label: string; onSelect: () => void }[] };
const toasts = vi.hoisted(() => ({ list: [] as Action[], errors: [] as string[] }));
vi.mock('@/hooks/ui/useToast', () => ({
  useToast: () => ({
    action: (a: Action) => toasts.list.push(a),
    dismissAction: () => {},
    error: (m: string) => toasts.errors.push(m),
  }),
}));
vi.mock('@liveworkspace/workbench/lib/haptics', () => ({ haptic: () => {} }));
const history = vi.hoisted(() => ({ visited: [] as string[] }));
vi.mock('@/hooks/plan/useCardHistory', () => ({
  useCardHistory: () => ({
    status: 'ready',
    entries: [],
    visited: history.visited,
    retry: () => {},
  }),
}));
vi.mock('../threads/CardThreadsContext', () => ({
  useCardThreadsContext: () => ({ threads: { scope: { projectId: 'p' } } }),
}));

afterEach(() => {
  cleanup();
  toasts.list = [];
  toasts.errors = [];
  history.visited = [];
});

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 15, 12);
const BY = { id: 'p', name: 'Maya', color: '#2563eb' };
const card = (fields: Item['fields']): Item => ({
  id: 'c',
  type: 'task',
  key: 1,
  rank: 'r',
  fields: { title: 'Card', ...fields },
  rev: 1,
  createdAt: 0,
  updatedAt: NOW,
  createdBy: BY,
  updatedBy: BY,
});
const STATUSES = [
  { status: 'todo', name: 'To Do' },
  { status: 'doing', name: 'In Progress' },
  { status: 'done', name: 'Done' },
];

function track(item: Item, onPatch?: (p: unknown) => void, type: ItemTypeDef = ITEM_TYPES[1]) {
  const onSave = vi.fn();
  render(
    <StatusTrack
      item={item}
      type={type}
      statuses={STATUSES}
      canEdit
      onSave={onSave}
      {...(onPatch ? { onPatch } : {})}
      now={NOW}
      compact={false}
    />,
  );
  return onSave;
}

describe('the status track’s Undo', () => {
  it('puts the old status back with its stamp, in one write', () => {
    const since = NOW - 5 * DAY;
    const onPatch = vi.fn();
    const onSave = track(card({ status: 'doing', [STATUS_SINCE_FIELD]: since }), onPatch);
    const list = screen.getByRole('list', { name: 'Status' });
    expect(within(list).getByText('In Progress, current status, for 5 days')).toBeTruthy();
    fireEvent.click(within(list).getByRole('button', { name: 'Done, not visited, move here' }));
    expect(onSave).toHaveBeenCalledWith('status', 'done');
    toasts.list[0]!.actions[0]!.onSelect();
    expect(onPatch).toHaveBeenCalledWith({ set: { status: 'doing', [STATUS_SINCE_FIELD]: since } });
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('clears the status for a card that had none, keeping its stamp', () => {
    const onPatch = vi.fn();
    track(card({ [STATUS_SINCE_FIELD]: NOW - DAY }), onPatch);
    fireEvent.click(screen.getByRole('button', { name: 'To Do, not visited, move here' }));
    toasts.list[0]!.actions[0]!.onSelect();
    expect(onPatch).toHaveBeenCalledWith({
      set: { [STATUS_SINCE_FIELD]: NOW - DAY },
      clear: ['status'],
    });
  });

  it('falls back to the status alone where no patch is offered', () => {
    const onSave = track(card({ status: 'doing' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done, not visited, move here' }));
    toasts.list[0]!.actions[0]!.onSelect();
    expect(onSave).toHaveBeenLastCalledWith('status', 'doing');
  });
});

const STATES = [
  { status: 'idea', name: 'Idea' },
  { status: 'hold', name: 'On Hold' },
  { status: 'doing', name: 'A Very Long State Name That Truncates' },
  { status: 'done', name: 'Done' },
];
const WIDE = { ...ITEM_TYPES[1], statuses: STATES.map((s) => s.status) };
function trackOf(item: Item, type: ItemTypeDef = WIDE) {
  render(
    <StatusTrack
      item={item}
      type={type}
      statuses={STATES}
      canEdit
      onSave={vi.fn()}
      now={NOW}
      compact={false}
    />,
  );
  return screen.getByRole('list', { name: 'Status' });
}

describe('the status track’s boxes (Work Tracker 1848)', () => {
  it('gives every box one width and the current one no day count, named in full', () => {
    const list = trackOf(card({ status: 'idea', [STATUS_SINCE_FIELD]: NOW }));
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    for (const li of items) expect(li.className).toContain('flex-1 basis-0');
    // What the box shows: its name alone, the time on hover and to a screen reader.
    const shown = list.querySelector('[aria-current="step"] > [aria-hidden]');
    expect(shown?.textContent).toBe('Idea');
    expect(within(list).getByText('Idea, current status, since today')).toBeTruthy();
    const long = within(list).getByRole('button', { name: /^A Very Long State Name/ });
    expect(long.querySelector('.truncate')?.textContent).toBe(
      'A Very Long State Name That Truncates',
    );
  });
});

describe('the status track’s ticks (Work Tracker 1850)', () => {
  const ticked = (list: HTMLElement) =>
    within(list)
      .getAllByRole('button')
      .filter((b) => b.querySelector('svg'))
      .map((b) => b.getAttribute('aria-label'));

  it('ticks no state for a card with no history, whatever its place', () => {
    expect(ticked(trackOf(card({ status: 'done' })))).toEqual([]);
  });

  it('leaves a skipped state unticked and ticks a state after the current one it was moved back from', () => {
    // Idea to Doing to Done and back to Doing, as the history answers it (read before grouping).
    history.visited = ['idea', 'doing', 'done'];
    const list = trackOf(card({ status: 'doing' }));
    expect(ticked(list)).toEqual(['Idea, visited, move here', 'Done, visited, move here']);
    expect(
      within(list).getByRole('button', { name: 'On Hold, not visited, move here' }),
    ).toBeTruthy();
  });

  it('ticks the state the card leaves at once, before its history is read again', () => {
    const { rerender } = render(
      <StatusTrack
        item={card({ status: 'idea' })}
        type={WIDE}
        statuses={STATES}
        canEdit
        onSave={vi.fn()}
        now={NOW}
        compact={false}
      />,
    );
    rerender(
      <StatusTrack
        item={{ ...card({ status: 'done' }), rev: 2 }}
        type={WIDE}
        statuses={STATES}
        canEdit
        onSave={vi.fn()}
        now={NOW}
        compact={false}
      />,
    );
    expect(screen.getByRole('button', { name: 'Idea, visited, move here' })).toBeTruthy();
  });
});

describe('the status track’s unavailable states (Work Tracker 1851)', () => {
  const RULED: ItemTypeDef = {
    ...WIDE,
    fields: [...WIDE.fields, 'f-poc'],
    custom: [{ id: 'f-poc', label: 'POC Needed', kind: 'checkbox' }],
    entryConditions: { done: [{ field: 'f-poc', op: 'ticked' }] },
  };

  it('marks a state whose rules the card misses, says why, and refuses the move', () => {
    const onSave = vi.fn();
    render(
      <StatusTrack
        item={card({ status: 'idea' })}
        type={RULED}
        statuses={STATES}
        canEdit
        onSave={onSave}
        now={NOW}
        compact={false}
      />,
    );
    const done = screen.getByRole('button', {
      name: 'Done, unavailable: needs POC Needed is ticked',
    });
    expect(done.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(done);
    expect(onSave).not.toHaveBeenCalled();
    expect(toasts.errors).toEqual(["Can't move into Done until POC Needed is ticked"]);
  });

  it('opens the state once the rule is met, and folds the same on a phone', () => {
    const list = trackOf(card({ status: 'idea', 'f-poc': true }), RULED);
    expect(within(list).getByRole('button', { name: 'Done, not visited, move here' })).toBeTruthy();
    cleanup();
    render(
      <StatusTrack
        item={card({ status: 'doing' })}
        type={RULED}
        statuses={STATES}
        canEdit
        onSave={vi.fn()}
        now={NOW}
        compact
      />,
    );
    const next = screen.getByRole('button', {
      name: 'Move to Done, unavailable: needs POC Needed is ticked',
    });
    expect(next.getAttribute('aria-disabled')).toBe('true');
  });
});

// liveworkspace/docs/specs/004-index/inbox-reading.md "Status-move notices": opened from the Inbox, the box the card
// moved to is ringed, the one it left dashed, and who moved it and when is said under the track.
describe('the status track’s Inbox mark (Work Tracker 1862)', () => {
  const focus = (by: string | null, from: string | null, to: string) => ({
    kind: 'status' as const,
    from,
    to,
    by,
    at: NOW - 2 * 3_600_000,
  });
  const marked = (f: ReturnType<typeof focus> | null) =>
    render(
      <InboxFocusProvider focus={f}>
        <StatusTrack
          item={card({ status: 'doing', [STATUS_SINCE_FIELD]: NOW })}
          type={ITEM_TYPES[1]}
          statuses={STATUSES}
          canEdit
          onSave={vi.fn()}
          now={NOW}
          compact={false}
        />
      </InboxFocusProvider>,
    );

  it('rings where it went, dashes where it left, and says who moved it', () => {
    const { container } = marked(focus('Priya', 'todo', 'doing'));
    expect(container.querySelector('[data-inbox-focus="status"]')).toBeTruthy();
    const current = container.querySelector('[aria-current="step"]')!;
    expect(current.className).toContain('ring-amber-400');
    const left = screen.getByRole('button', { name: /^To Do/ });
    expect(left.className).toContain('outline-dashed');
    expect(screen.getByText(/^Priya moved it here from To Do · 2 hours ago$/)).toBeTruthy();
  });

  it('reads a move named by its statuses’ names, and a mover it wasn’t told', () => {
    marked(focus(null, 'To Do', 'In Progress'));
    expect(screen.getByText(/^Someone moved it here from To Do/)).toBeTruthy();
  });

  it('marks nothing outside the Inbox, or for a move to a state the track doesn’t hold', () => {
    const { container, unmount } = marked(null);
    expect(container.querySelector('[data-inbox-focus]')).toBeNull();
    unmount();
    const other = marked(focus('Priya', 'gone1', 'gone2'));
    expect(other.container.querySelector('[data-inbox-focus]')).toBeNull();
  });
});

describe('movedMark', () => {
  it('is null without a status focus', () => {
    expect(movedMark({ kind: 'card' }, [], NOW)).toBeNull();
    expect(movedMark(null, [], NOW)).toBeNull();
  });
});
