// @vitest-environment jsdom
// docs/specs/026-plan/catch-up.md: the tool in Tools (the Since picker, the summary line, the groups and rows, Mark All
// Seen, a first visit, nothing new, Offline, the AI summary hidden under No AI and when signed out), its badge, the last
// visit set on close and never on open, and the words.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createShape, type CardThread, type ShapeElement, type Tab } from '@liveplanner/project';
import { ITEM_TYPES, timeOfDayText, type CatchUpEntry, type Item } from '@liveplanner/items';
import { PlanProvider, type PlanContextValue } from '@/components/plan/PlanContext';
import { EditorContext } from '@/app/project/[id]/EditorContext';

const fetchCatchUp = vi.hoisted(() => vi.fn());
const postCatchUpSummary = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/catch-up', () => ({ fetchCatchUp, postCatchUpSummary }));
const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));
const aiOn = vi.hoisted(() => ({ value: true }));
vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ useAiEnabled: () => aiOn.value }));
vi.mock('@liveworkspace/workbench/components/ai/ai-source-scope', () => ({
  useEditorAiScope: () => ({ signedIn: true, teamId: 'team-1' }),
}));
const { CatchUpToolView } = await import('./CatchUpToolView');
const { CatchUpToolsPublisher, catchUpToolsItem } = await import('./catch-up-tools-item');
const { useToolsDoorItems } = await import('@liveworkspace/workbench/components/chrome/tools-door');
const visit = await import('./catch-up-visit');
const { forgetCatchUpReads } = await import('./catch-up-store');
const { catchUpComments } = await import('./useCatchUp');
const { summaryCards } = await import('./CatchUpAiSummary');
const words = await import('./catch-up-words');
const { DraftRefusal } = await import('@/components/describe/draft-client');

const HOUR = 3_600_000;
// Thursday 17 December 2026, 15:00 local.
const NOW = new Date(2026, 11, 17, 15).getTime();
const SAM = { id: 'p-sam', name: 'Sam', color: '#2563eb' };
let seq = 0;
const card = (status: string, fields: Record<string, unknown> = {}): Item => {
  seq += 1;
  return {
    id: `c${seq}`,
    type: 'task',
    key: seq,
    rank: `r${seq}`,
    fields: { title: `Card ${seq}`, status, ...fields },
    rev: 1,
    createdBy: SAM,
    updatedBy: SAM,
    createdAt: 0,
    updatedAt: 0,
  };
};
const COLUMNS = [
  { id: 'k1', name: 'To Do', status: 'todo' },
  { id: 'k2', name: 'Doing', status: 'doing' },
  { id: 'k3', name: 'Done', status: 'done', done: true },
];
const boardTab: Tab = {
  id: 't1',
  name: 'Sprint',
  kind: 'board',
  elements: [
    {
      ...createShape('plan-board', 0, 0),
      id: 'b1',
      planBoard: { title: 'Sprint', columns: COLUMNS },
    },
  ] as ShapeElement[],
};

const finished = card('done');
const made = card('todo');
const back = card('doing');
const edited = card('todo');
const talked = card('todo');
const ITEMS = [finished, made, back, edited, talked];
const entry = (
  it: Item,
  at: number,
  changes: CatchUpEntry['changes'],
  name = 'Ali',
): CatchUpEntry => ({
  itemId: it.id,
  at,
  by: { name, color: '#dc2626' },
  changes,
});
const ENTRIES: CatchUpEntry[] = [
  entry(finished, NOW - HOUR, [{ kind: 'moved', from: 'doing', to: 'done' }]),
  entry(made, NOW - 2 * HOUR, [{ kind: 'created', status: 'todo' }]),
  entry(back, NOW - 3 * HOUR, [{ kind: 'moved', from: 'done', to: 'doing' }], 'Kim'),
  entry(edited, NOW - 4 * HOUR, [{ kind: 'set', field: 'priority', value: 'high' }]),
];
const thread = (itemId: string, comments: { at: number; by: string; authorId?: string }[]) =>
  ({
    id: `th-${itemId}`,
    title: '',
    resolved: false,
    comments: comments.map((c, i) => ({
      id: `m${i}`,
      text: 'hi',
      createdAt: c.at,
      authorName: c.by,
      authorColor: '#000',
      ...(c.authorId ? { authorId: c.authorId } : {}),
    })),
    createdAt: 0,
    createdBy: { name: 'x', color: '#000' },
    updatedAt: 0,
    home: 'p',
    cards: [{ projectId: PLAN_ID, itemId, key: 1 }],
    rev: 1,
  }) as CardThread;
const PLAN_ID = 'plan-1';

let scopeN = 0;
function planWith(over: Partial<PlanContextValue> = {}): PlanContextValue {
  scopeN += 1;
  return {
    items: new Map(ITEMS.map((c) => [c.id, c])),
    types: ITEM_TYPES,
    status: 'ready',
    canEdit: false,
    self: { id: 'p-me', name: 'Me', color: '#16a34a' },
    ownerId: 'owner-me',
    openItem: vi.fn(),
    itemsScope: {
      ownerId: 'owner-me',
      projectId: `${PLAN_ID}-${scopeN}`,
      shareCode: null,
      tabId: null,
    },
    statusNames: new Map([
      ['todo', 'To Do'],
      ['doing', 'Doing'],
      ['done', 'Done'],
    ]),
    statusPhases: new Map([
      ['todo', 'todo'],
      ['doing', 'doing'],
      ['done', 'done'],
    ]),
    ...over,
  } as unknown as PlanContextValue;
}

function wrap(plan: PlanContextValue | undefined, children: ReactNode, signedIn = true) {
  const threads = new Map<string, CardThread>([
    [
      'th1',
      {
        ...thread(talked.id, [
          { at: NOW - HOUR, by: 'Lee' },
          { at: NOW - 2 * HOUR, by: 'Me', authorId: 'owner-me' },
        ]),
        cards: [{ projectId: plan?.itemsScope?.projectId ?? '', itemId: talked.id, key: 1 }],
      },
    ],
  ]);
  const value = {
    tabs: [boardTab],
    cardThreads: { threads },
    accountUserId: signedIn ? 'acct-me' : null,
  } as never;
  return (
    <EditorContext.Provider value={value}>
      <PlanProvider value={plan}>{children}</PlanProvider>
    </EditorContext.Provider>
  );
}

const lastVisitOf = (plan: PlanContextValue) =>
  visit.readLastVisit('p-me', plan.itemsScope!.projectId);
const setLastVisit = (plan: PlanContextValue, at: number) =>
  window.localStorage.setItem(
    `${visit.CATCH_UP_VISIT_KEY}:p-me:${plan.itemsScope!.projectId}`,
    String(at),
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  window.localStorage.clear();
  visit.forgetOpenedVisits();
  forgetCatchUpReads();
  fetchCatchUp.mockReset();
  fetchCatchUp.mockResolvedValue({ since: 0, entries: ENTRIES, truncated: false });
  postCatchUpSummary.mockReset();
  track.mockReset();
  aiOn.value = true;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('the tool', () => {
  it('sums the range up and lists each card once, under its group, in order', async () => {
    const plan = planWith();
    setLastVisit(plan, NOW - 26 * HOUR);
    render(wrap(plan, <CatchUpToolView />));
    await flush();
    expect(screen.getByRole('status', { name: '' }).textContent ?? '').toBeTruthy();
    expect(
      screen.getByText('Since yesterday: 1 card finished, 1 new, 1 moved back, 1 comment'),
    ).toBeTruthy();
    const groups = [...document.querySelectorAll('[data-catch-up-group]')].map((g) =>
      g.getAttribute('data-catch-up-group'),
    );
    expect(groups).toEqual(['finished', 'new', 'back', 'discussed', 'other']);
    expect(screen.getByRole('heading', { name: /Finished/ })).toBeTruthy();
    // The reader's own comment is left out: one comment, by Lee.
    const discussed = screen.getByRole('button', { name: /Card 5, 1 comment, by Lee/ });
    expect(discussed).toBeTruthy();
    expect(fetchCatchUp).toHaveBeenCalledWith(plan.itemsScope, NOW - 26 * HOUR);
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'CatchUp');
  });

  it('opens a card from its row, closing a phone’s drawer first', async () => {
    const plan = planWith();
    const close = vi.fn();
    render(
      wrap(plan, <CatchUpToolView tools={{ sheet: true, close, back: vi.fn(), nest: vi.fn() }} />),
    );
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /Card \d+, Moved to Done, by Ali/ }));
    expect(close).toHaveBeenCalled();
    expect(plan.openItem).toHaveBeenCalledWith(finished.id);
  });

  it('keeps Other Changes folded until its heading’s button opens it', async () => {
    render(wrap(planWith(), <CatchUpToolView />));
    await flush();
    const toggle = screen.getByRole('button', { name: /Other Changes/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: /Set Priority/ })).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      await screen.findByRole('button', { name: /Card \d+, Set Priority to High/ }),
    ).toBeTruthy();
  });

  it('reads a first visit as the last 7 days, and the picker’s other ranges', async () => {
    const plan = planWith();
    render(wrap(plan, <CatchUpToolView />));
    await flush();
    expect(screen.getByText(/^First visit on this device: the last 7 days: /)).toBeTruthy();
    expect(fetchCatchUp).toHaveBeenLastCalledWith(plan.itemsScope, NOW - 7 * 24 * HOUR);
    fireEvent.click(screen.getByRole('button', { name: /^Yesterday/ }));
    await flush();
    expect(fetchCatchUp).toHaveBeenLastCalledWith(
      plan.itemsScope,
      new Date(2026, 11, 16).getTime(),
    );
    expect(screen.getByText(/^Since yesterday: /)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Last 7 Days/ }));
    await flush();
    expect(screen.getByText(/^In the last 7 days: /)).toBeTruthy();
    // No Mark All Seen off Last Visit.
    expect(screen.queryByRole('button', { name: 'Mark All Seen' })).toBeNull();
  });

  it('marks all seen: the last visit moves to now and the range empties', async () => {
    const plan = planWith();
    setLastVisit(plan, NOW - 3 * HOUR);
    render(wrap(plan, <CatchUpToolView />));
    await flush();
    fetchCatchUp.mockResolvedValue({ since: NOW, entries: [], truncated: false });
    vi.setSystemTime(NOW + 1000);
    fireEvent.click(screen.getByRole('button', { name: 'Mark All Seen' }));
    await flush();
    expect(lastVisitOf(plan)).toBe(NOW + 1000);
    expect(track).toHaveBeenCalledWith('Plan', 'Used', 'CatchUpSeen');
    expect(await screen.findByText('All Caught Up')).toBeTruthy();
    expect(
      screen.getByText((text) => text.startsWith(`Nothing new since ${timeOfDayText(NOW)}.`)),
    ).toBeTruthy();
    expect(screen.getByText('All caught up')).toBeTruthy();
  });

  it('says a plan kept Offline needs the cloud, a failed read offers Try Again, and the cap is said', async () => {
    fetchCatchUp.mockResolvedValueOnce('offline');
    render(wrap(planWith(), <CatchUpToolView />));
    await flush();
    expect(screen.getByText('Catch Up Needs a Cloud Plan')).toBeTruthy();
    cleanup();
    fetchCatchUp.mockRejectedValueOnce(new Error('down'));
    render(wrap(planWith(), <CatchUpToolView />));
    await flush();
    expect(screen.getByText("Couldn't load the changes.")).toBeTruthy();
    fetchCatchUp.mockResolvedValueOnce({ since: 0, entries: ENTRIES, truncated: true });
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await flush();
    expect(screen.getByText('Showing the newest changes.')).toBeTruthy();
  });

  it('shows skeletons while it reads', () => {
    fetchCatchUp.mockReturnValue(new Promise(() => {}));
    render(wrap(planWith(), <CatchUpToolView />));
    expect(document.querySelector('[aria-busy]')).toBeTruthy();
  });

  it('asks AI for a summary from the counts and card ids, and says a refusal in its words', async () => {
    const plan = planWith();
    postCatchUpSummary.mockResolvedValueOnce({ summary: 'One card finished. One moved back.' });
    render(wrap(plan, <CatchUpToolView />));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Summarise with AI' }));
    expect(await screen.findByText('One card finished. One moved back.')).toBeTruthy();
    expect(screen.getByText('Generated by AI')).toBeTruthy();
    const body = postCatchUpSummary.mock.calls[0]![1] as { cards: unknown[] };
    expect(body).toMatchObject({ teamId: 'team-1', counts: { finished: 1, comments: 1 } });
    expect(body.cards[0]).toEqual({ id: finished.id, group: 'finished' });
    expect(track).toHaveBeenCalledWith('Plan', 'Ran', 'CatchUpSummary');
    postCatchUpSummary.mockRejectedValueOnce(
      new DraftRefusal(429, 'catch_up_built_in_limit', 'Used today.'),
    );
    cleanup();
    render(wrap(planWith(), <CatchUpToolView />));
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Summarise with AI' }));
    expect(await screen.findByText('Used today.')).toBeTruthy();
    postCatchUpSummary.mockRejectedValueOnce(new Error('network'));
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText(/couldn't summarise this/)).toBeTruthy();
  });

  it('hides the AI summary under No AI and when signed out', async () => {
    aiOn.value = false;
    render(wrap(planWith(), <CatchUpToolView />));
    await flush();
    expect(screen.queryByRole('button', { name: 'Summarise with AI' })).toBeNull();
    cleanup();
    aiOn.value = true;
    render(wrap(planWith(), <CatchUpToolView />, false));
    await flush();
    expect(screen.queryByRole('button', { name: 'Summarise with AI' })).toBeNull();
  });
});

describe('the badge and the last visit', () => {
  function Door() {
    const items = useToolsDoorItems();
    const item = items.find((i) => i.id === 'catch-up');
    return <span data-testid="count">{item ? String(item.count?.value ?? 0) : 'none'}</span>;
  }

  it('counts the cards others changed since the last visit, none on a first visit', async () => {
    const plan = planWith();
    setLastVisit(plan, NOW - 26 * HOUR);
    render(
      wrap(
        plan,
        <>
          <CatchUpToolsPublisher />
          <Door />
        </>,
      ),
    );
    await flush();
    expect(screen.getByTestId('count').textContent).toBe('5');
    cleanup();
    render(
      wrap(
        planWith(),
        <>
          <CatchUpToolsPublisher />
          <Door />
        </>,
      ),
    );
    await flush();
    expect(screen.getByTestId('count').textContent).toBe('0');
  });

  it('is offered to a Viewer, and not without a plan', async () => {
    render(
      wrap(
        planWith({ canEdit: false, canEditCards: false }),
        <>
          <CatchUpToolsPublisher />
          <Door />
        </>,
      ),
    );
    await flush();
    expect(screen.getByTestId('count').textContent).not.toBe('none');
    cleanup();
    render(
      wrap(
        undefined,
        <>
          <CatchUpToolsPublisher />
          <Door />
        </>,
      ),
    );
    expect(screen.getByTestId('count').textContent).toBe('none');
  });

  it('sets the last visit when the plan closes, never when it opens, and holds the opened one', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(NOW);
    const plan = planWith();
    const id = plan.itemsScope!.projectId;
    const { unmount, rerender } = renderHook(
      ({ on }) => visit.useLastVisitOnClose('p-me', on ? id : null),
      { initialProps: { on: true } },
    );
    expect(visit.readLastVisit('p-me', id)).toBeNull();
    // A remount within the tick (React's own check) writes nothing.
    rerender({ on: false });
    rerender({ on: true });
    act(() => {
      vi.runAllTimers();
    });
    expect(visit.readLastVisit('p-me', id)).toBeNull();
    vi.setSystemTime(NOW + 5000);
    window.dispatchEvent(new Event('pagehide'));
    expect(visit.readLastVisit('p-me', id)).toBe(NOW + 5000);
    // What this page load opened on stays what the badge counts from.
    expect(visit.openedVisit('p-me', id)).toBeNull();
    vi.setSystemTime(NOW + 9000);
    unmount();
    act(() => {
      vi.runAllTimers();
    });
    expect(visit.readLastVisit('p-me', id)).toBe(NOW + 9000);
  });

  it('survives a reload, and reads a malformed visit as none', () => {
    window.localStorage.setItem(`${visit.CATCH_UP_VISIT_KEY}:p-me:x`, '1700000000000');
    expect(visit.openedVisit('p-me', 'x')).toBe(1_700_000_000_000);
    window.localStorage.setItem(`${visit.CATCH_UP_VISIT_KEY}:p-me:y`, 'later');
    expect(visit.readLastVisit('p-me', 'y')).toBeNull();
  });

  it('wears the shared count badge only above 0', () => {
    expect(catchUpToolsItem(0).count).toBeUndefined();
    expect(catchUpToolsItem(3).count).toEqual({
      value: 3,
      one: 'card changed',
      many: 'cards changed',
    });
    expect(catchUpToolsItem(3)).toMatchObject({ group: 'collaborate', label: 'Catch Up' });
  });
});

describe('the pieces', () => {
  it('counts each comment once, on the first of this plan’s cards, leaving the reader’s own out', () => {
    const t = {
      ...thread('a', [
        { at: NOW, by: 'Lee' },
        { at: NOW, by: 'Me', authorId: 'owner-me' },
        { at: NOW - 10 * HOUR, by: 'Old' },
      ]),
      cards: [
        { projectId: 'other', itemId: 'z', key: 1 },
        { projectId: PLAN_ID, itemId: 'a', key: 2 },
        { projectId: PLAN_ID, itemId: 'b', key: 3 },
      ],
    };
    const off = { ...thread('q', [{ at: NOW, by: 'Lee' }]), cards: [] };
    expect(
      catchUpComments(
        new Map([
          ['t', t],
          ['o', off],
        ]),
        PLAN_ID,
        'owner-me',
        NOW - HOUR,
      ),
    ).toEqual([{ itemId: 'a', at: NOW, by: 'Lee' }]);
    expect(catchUpComments(undefined, PLAN_ID, '', 0)).toEqual([]);
  });

  it('tells the summary each group’s first cards round by round, at most 12', () => {
    const rows = (n: number, p: string) =>
      Array.from({ length: n }, (_, i) => ({
        itemId: `${p}${i}`,
        at: 0,
        who: [],
        note: { kind: 'flagged' as const },
      }));
    const picked = summaryCards({
      groups: [
        { id: 'finished', rows: rows(10, 'f') },
        { id: 'new', rows: rows(1, 'n') },
        { id: 'other', rows: rows(10, 'o') },
      ],
      counts: { finished: 10, new: 1, back: 0, overdue: 0, comments: 0 },
      cards: 21,
    });
    expect(picked.slice(0, 4).map((c) => c.id)).toEqual(['f0', 'n0', 'o0', 'f1']);
    expect(picked).toHaveLength(12);
  });

  it('words who and when', () => {
    expect(words.whoWords([])).toBe('');
    expect(words.whoWords(['A', 'B'])).toBe('A and B');
    expect(words.whoWords(['A', 'B', 'C'])).toBe('3 people');
    expect(words.whenWords(NOW - 2 * HOUR, NOW)).toBe('2h ago');
    expect(words.whenWords(NOW - 24 * HOUR, NOW)).toBe('Yesterday');
    expect(words.whenWords(new Date(2026, 11, 3).getTime(), NOW)).toMatch(/3/);
  });

  it('words a row’s note', () => {
    const ctx = {
      statusNames: new Map([
        ['todo', 'To Do'],
        ['doing', 'Doing'],
        ['done', 'Done'],
      ]),
      statusPhases: new Map([
        ['todo', 'todo' as const],
        ['doing', 'doing' as const],
        ['done', 'done' as const],
      ]),
      types: ITEM_TYPES,
      type: undefined,
      items: new Map(),
    };
    expect(words.noteWords({ kind: 'moved', from: 'doing', to: 'done' }, ctx)).toBe(
      'Moved to Done',
    );
    expect(words.noteWords({ kind: 'moved', from: 'done', to: null }, ctx)).toBe(
      'Done → No Status',
    );
    expect(words.noteWords({ kind: 'created' }, ctx)).toBe('New card');
    expect(words.noteWords({ kind: 'created', status: 'todo' }, ctx)).toBe('New in To Do');
    expect(words.noteWords({ kind: 'flagged' }, ctx)).toBe('Flagged');
    expect(words.noteWords({ kind: 'comments', count: 1 }, ctx)).toBe('1 comment');
    expect(words.noteWords({ kind: 'due', day: 20_438 }, ctx)).toMatch(/^Due /);
  });

  it('words the summary line for a range with only other changes, and a clamped one', () => {
    const catchUp = {
      groups: [],
      counts: { finished: 0, new: 0, back: 0, overdue: 0, comments: 0 },
      cards: 2,
    };
    const base = { catchUp, since: NOW - HOUR, now: NOW, week: false, first: false };
    expect(words.catchUpLine({ ...base, clamped: false })).toBe(
      `Since ${timeOfDayText(NOW - HOUR)}: 2 cards changed`,
    );
    // Only the sentence's own first letter drops its capital, never the day's name.
    expect(
      words.catchUpLine({
        ...base,
        catchUp: { ...catchUp, cards: 0 },
        since: NOW - 48 * HOUR,
        clamped: false,
      }),
    ).toBe('Nothing new since Tuesday.');
    expect(words.catchUpLine({ ...base, clamped: true })).toBe(
      'Since 30 days ago: 2 cards changed',
    );
    expect(
      words.catchUpLine({ ...base, catchUp: { ...catchUp, cards: 0 }, clamped: false, week: true }),
    ).toBe('In the last 7 days: nothing new.');
  });
});
