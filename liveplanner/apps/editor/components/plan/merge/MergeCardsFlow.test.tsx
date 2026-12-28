// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, cardRefOrKey, type Item, type ItemTypeDef } from '@liveplanner/items';
import type { PlanSlice } from '@/hooks/plan/usePlanSlice';
import { CardThreadsProvider } from '../threads/CardThreadsContext';
import { MergeCardsFlow } from './MergeCardsFlow';

// docs/specs/026-plan/items.md "Merging cards": Merge Into…'s picker, then the merge view: a row per difference, each
// side a choice (Keep Both for a list), the matching fields folded, what moves over, and the one write.

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

afterEach(cleanup);

const by = { id: 'p', name: 'Sam Lee', color: '#2563eb' };
const ann = { id: 'ann', name: 'Ann', color: '#dc2626' };
let key = 0;
const card = (id: string, fields: Item['fields'], type = 'task'): Item => ({
  id,
  type,
  key: (key += 1),
  rank: id,
  fields,
  rev: 1,
  createdAt: 0,
  updatedAt: key,
  createdBy: by,
  updatedBy: by,
});
const bug: ItemTypeDef = {
  id: 'bug',
  label: 'Bug',
  newTitle: 'New bug',
  glyph: 'bug',
  color: '#dc2626',
  fields: ['title', 'status', 'f-sev', 'f-steps'],
  custom: [
    { id: 'f-sev', label: 'Severity', kind: 'choice', options: ['S1', 'S2'] },
    { id: 'f-steps', label: 'Steps to Reproduce', kind: 'longtext' },
  ],
};
const types = [...ITEM_TYPES, bug];

const keep = card('keep', {
  title: 'Login fails',
  status: 'todo',
  priority: 'high',
  labels: ['auth'],
  assignee: by,
  checklist: [{ id: 'c1', text: 'Repro', done: true }],
});
const from = card('from', {
  title: 'Login broken on iOS',
  status: 'todo',
  priority: 'urgent',
  labels: ['ios'],
  assignee: ann,
  description: 'Tap Sign In twice',
  checklist: [{ id: 'c2', text: 'Fix', done: false }],
  due: '2026-12-20',
});
const twin = card('twin', { title: 'Login fails', status: 'todo' });
const lone = card('lone', { title: 'Login fails', status: 'todo' });
const bugCard = card(
  'bug1',
  { title: 'Crash', status: 'todo', 'f-sev': 'S1', 'f-steps': 'Open' },
  'bug',
);
const linker = card('linker', { title: 'Sub', status: 'todo', parent: 'from' });
const locked = card('locked', { title: 'Being edited', status: 'todo' });
const trashed = card('gone', { title: 'Old', status: 'trash' });

function sliceOf(
  merging: { from: string; keep: string | null } | null,
  items = [keep, from, twin, lone, bugCard, linker, locked, trashed],
) {
  const context = {
    items: new Map(items.map((i) => [i.id, i])),
    types,
    statusNames: new Map([['todo', 'To Do']]),
    statusPhases: new Map([['todo', 'todo']]),
    cardLocks: new Map([['locked', [{ id: 'x', name: 'Ann', color: '#000' }]]]),
    startMerge: vi.fn(),
    mergeItems: vi.fn(async () => true),
    announce: vi.fn(),
  };
  return {
    context,
    merging,
    pickMergeKeep: vi.fn(),
    swapMerge: vi.fn(),
    closeMerge: vi.fn(),
  } as unknown as PlanSlice & {
    context: typeof context;
    pickMergeKeep: ReturnType<typeof vi.fn>;
    swapMerge: ReturnType<typeof vi.fn>;
    closeMerge: ReturnType<typeof vi.fn>;
  };
}

const ref = (item: Item) => cardRefOrKey(item, types);
const row = (field: string) => document.querySelector(`[data-merge-row="${field}"]`) as HTMLElement;
const picked = (field: string) =>
  within(row(field))
    .getAllByRole('radio')
    .filter((r) => r.getAttribute('aria-checked') === 'true')
    .map((r) => r.getAttribute('data-merge-option') ?? 'both');

// A sentence the view draws with its card numbers in no-break spans: matched on the element holding all of it.
const sentence =
  (text: string, within = false) =>
  (_: string, el: Element | null) =>
    !!el &&
    (within ? !!el.textContent?.endsWith(text) : el.textContent === text) &&
    [...el.children].every((c) => !c.textContent?.includes(text));

describe('Merge Into… picker', () => {
  it('lists the other live cards, a locked one turned off, and picks the card to keep', async () => {
    const plan = sliceOf({ from: 'from', keep: null });
    render(<MergeCardsFlow plan={plan} />);
    const list = await screen.findByRole('list', { name: 'Cards to keep' });
    const names = within(list)
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'));
    expect(names.some((n) => n?.startsWith('Login broken'))).toBe(false);
    expect(names.some((n) => n?.startsWith('Old'))).toBe(false);
    const busy = within(list).getByRole('button', { name: /Being edited.*Ann is editing it/ });
    expect((busy as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(list).getByRole('button', { name: /^Sub,/ }));
    expect(plan.pickMergeKeep).toHaveBeenCalledWith('linker');
  });

  it('ends when the card being merged is gone', () => {
    const plan = sliceOf({ from: 'nope', keep: null });
    render(<MergeCardsFlow plan={plan} />);
    expect(plan.closeMerge).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('draws nothing when no merge is being set up', () => {
    const { container } = render(<MergeCardsFlow plan={sliceOf(null)} />);
    expect(container.textContent).toBe('');
  });
});

describe('the merge view', () => {
  it('shows a row per difference with its starting pick, and folds the matching fields', async () => {
    render(<MergeCardsFlow plan={sliceOf({ from: 'from', keep: 'keep' })} />);
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(screen.getByText(`Merge ${ref(from)} into ${ref(keep)}`)).toBeTruthy();
    const rows = [...document.querySelectorAll('[data-merge-row]')].map((r) =>
      r.getAttribute('data-merge-row'),
    );
    expect(rows).toEqual([
      'title',
      'description',
      'assignee',
      'priority',
      'due',
      'checklist',
      'labels',
    ]);
    expect(picked('title')).toEqual(['keep']);
    expect(picked('description')).toEqual(['from']);
    expect(picked('labels').sort()).toEqual(['both', 'from', 'keep']);
    expect(screen.getByRole('radiogroup', { name: 'Title, differs' })).toBeTruthy();
    expect(screen.getByText('7 differences · Undo puts it all back')).toBeTruthy();
    // The matching field, folded and opened.
    const fold = screen.getByRole('button', { name: /1 field matches/ });
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(fold);
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('term').textContent).toBe('Status');
    // What moves over.
    expect(
      screen.getByText(
        sentence(`${ref(linker)}’s Parent links to Projects only, so it stays on ${ref(from)}.`),
      ),
    ).toBeTruthy();
    expect(screen.getByText('Neither card has comment threads yet.')).toBeTruthy();
  });

  it('takes a side by click and by the arrow keys, and Keep Both on a list', async () => {
    render(<MergeCardsFlow plan={sliceOf({ from: 'from', keep: 'keep' })} />);
    await screen.findByRole('dialog');
    fireEvent.click(within(row('title')).getAllByRole('radio')[0]!);
    expect(picked('title')).toEqual(['from']);
    fireEvent.keyDown(row('title'), { key: 'ArrowRight' });
    expect(picked('title')).toEqual(['keep']);
    fireEvent.keyDown(row('title'), { key: 'ArrowLeft' });
    expect(picked('title')).toEqual(['from']);
    fireEvent.keyDown(row('title'), { key: 'Enter' });
    expect(picked('title')).toEqual(['from']);
    fireEvent.click(
      within(row('labels'))
        .getByRole('radio', { name: /Keep Both/ })
        .closest('button')!,
    );
    fireEvent.click(
      within(row('labels'))
        .getAllByRole('radio')
        .find((r) => r.getAttribute('data-merge-option') === 'keep')!,
    );
    expect(picked('labels')).toEqual(['keep']);
    fireEvent.keyDown(row('labels'), { key: 'ArrowDown' });
    expect(picked('labels').sort()).toEqual(['both', 'from', 'keep']);
    fireEvent.keyDown(row('labels'), { key: 'ArrowUp' });
    expect(picked('labels')).toEqual(['keep']);
  });

  it('sends the merge as one write, announces it and closes', async () => {
    const plan = sliceOf({ from: 'from', keep: 'keep' });
    render(<MergeCardsFlow plan={plan} />);
    await screen.findByRole('dialog');
    fireEvent.click(within(row('title')).getAllByRole('radio')[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Merge Cards' }));
    await vi.waitFor(() => expect(plan.closeMerge).toHaveBeenCalled());
    const [merge, patches] = plan.context.mergeItems.mock.calls[0] as unknown as [
      unknown,
      { id: string; patch: { set?: Record<string, unknown> } }[],
    ];
    expect(merge).toEqual({ keep: 'keep', from: 'from' });
    // The Parent link takes Projects only, so it stays on the merged-away card.
    expect(patches.map((p) => p.id)).toEqual(['keep', 'from']);
    expect(patches[0]!.patch.set).toMatchObject({
      title: 'Login broken on iOS',
      description: 'Tap Sign In twice',
      labels: ['auth', 'ios'],
      due: '2026-12-20',
    });
    expect(plan.context.announce).toHaveBeenCalledWith(`Merged ${ref(from)} into ${ref(keep)}`);
  });

  it('carries over what a teammate adds to the merged-away card while the view is open', async () => {
    const before = card('lone2', { title: 'Login', status: 'todo', labels: ['web'] });
    const other = card('twin2', { title: 'Login', status: 'todo', labels: ['ios'] });
    const open = { from: 'lone2', keep: 'twin2' };
    const view = render(
      <MergeCardsFlow
        plan={sliceOf(open, [
          {
            ...before,
            fields: {
              title: 'Login',
              status: 'todo',
            },
          },
          other,
        ])}
      />,
    );
    await screen.findByRole('button', { name: 'Merge Cards' });
    const later = sliceOf(open, [before, other]);
    view.rerender(<MergeCardsFlow plan={later} />);
    fireEvent.click(screen.getByRole('button', { name: 'Merge Cards' }));
    await vi.waitFor(() => expect(later.context.mergeItems).toHaveBeenCalled());
    const [, patches] = later.context.mergeItems.mock.calls[0] as unknown as [
      unknown,
      { id: string; patch: { set?: Item['fields'] } }[],
    ];
    expect(patches.find((p) => p.id === 'twin2')?.patch.set?.['labels']).toEqual(['ios', 'web']);
  });

  it('stays open when the write is refused', async () => {
    const plan = sliceOf({ from: 'from', keep: 'keep' });
    plan.context.mergeItems.mockResolvedValueOnce(false);
    render(<MergeCardsFlow plan={plan} />);
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Merge Cards' }));
    await vi.waitFor(() => expect(plan.context.mergeItems).toHaveBeenCalled());
    expect(plan.closeMerge).not.toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Merge Cards' })).toBeTruthy();
  });

  it('swaps sides and cancels', async () => {
    const plan = sliceOf({ from: 'from', keep: 'keep' });
    render(<MergeCardsFlow plan={plan} />);
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: /Swap Sides/ }));
    expect(plan.swapMerge).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(plan.closeMerge).toHaveBeenCalled();
  });

  it('says when two cards match field for field', async () => {
    render(<MergeCardsFlow plan={sliceOf({ from: 'lone', keep: 'twin' })} />);
    expect(await screen.findByText('These cards match field for field')).toBeTruthy();
    expect(screen.getByText('Nothing to choose · Undo puts it all back')).toBeTruthy();
  });

  it('offers only the shared fields between two types, and names what the other type loses', async () => {
    render(<MergeCardsFlow plan={sliceOf({ from: 'bug1', keep: 'twin' })} />);
    await screen.findByRole('dialog');
    expect(
      [...document.querySelectorAll('[data-merge-row]')].map((r) =>
        r.getAttribute('data-merge-row'),
      ),
    ).toEqual(['title']);
    expect(
      screen.getByText(
        sentence(
          `Severity and Steps to Reproduce are Bug fields. Task cards don’t have them, so they stay on ${ref(bugCard)} in the Trash.`,
          true,
        ),
      ),
    ).toBeTruthy();
  });

  it('counts the comment threads that end up on the kept card', async () => {
    const thread = (id: string) => ({ id });
    const threads = {
      threadsOf: (itemId: string) =>
        itemId === 'from' ? [thread('a'), thread('b')] : itemId === 'keep' ? [thread('b')] : [],
    };
    render(
      <CardThreadsProvider value={{ threads } as never}>
        <MergeCardsFlow plan={sliceOf({ from: 'from', keep: 'keep' })} />
      </CardThreadsProvider>,
    );
    expect(
      await screen.findByText(
        sentence(`2 comment threads end up on ${ref(keep)}: 1 from ${ref(from)}, 1 already there.`),
      ),
    ).toBeTruthy();
    // Card numbers in a sentence never break at their hyphen.
    expect(
      screen.getAllByText(ref(from)).some((el) => el.className.includes('whitespace-nowrap')),
    ).toBe(true);
  });
});
