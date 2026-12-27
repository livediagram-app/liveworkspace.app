// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardBrief, CardBriefsResponse } from '@liveplanner/api-schema';
import type { CustomFieldDef } from '@liveplanner/items';

// docs/specs/026-plan/item-types.md "Card fields across plans": another plan's cards read with the reader's own
// access, batched and kept live; a placeholder, never a title, for a plan the reader can't open; the picker searching
// that plan; back-links only for cards the reader can open.
const api = vi.hoisted(() => ({
  briefs: vi.fn(),
  search: vi.fn(),
  backLinks: vi.fn(),
  types: vi.fn(),
  plans: [] as {
    id: string;
    name: string;
    savedAt: number;
    ownerId: string;
    teamId: string | null;
    folderId: null;
    shareCode: null;
  }[],
  // The index's item read for this plan's space when the list doesn't hold it.
  getItem: vi.fn(),
}));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({
  indexClient: { getItem: api.getItem },
}));
vi.mock('../../../lib/api/card-briefs', () => ({
  fetchCardBriefs: api.briefs,
  searchCardBriefs: api.search,
  fetchBackLinks: api.backLinks,
  fetchPlanTypes: api.types,
}));
vi.mock('../../../hooks/persistence/usePlanList', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../hooks/persistence/usePlanList')>()),
  usePlanList: (enabled: boolean) => ({
    projectList: enabled ? api.plans : [],
    refreshProjectList: () => {},
  }),
}));

import {
  briefsOf,
  externalBlocker,
  refreshBriefs,
  resetBriefStore,
  wantBriefs,
  CROSS_PLAN_REFRESH_MS,
} from './brief-store';
import { CrossPlanCardField, SEARCH_PAUSE_MS } from './CrossPlanCardField';
import { CrossPlanBackLinks } from './CrossPlanBackLinks';
import { crossPlanFaceText } from './CrossPlanFacePill';
import { LinkPlanField, plansInSpace } from './LinkPlanPicker';
import { PlanProvider, type PlanContextValue } from '../PlanContext';
import { planBlocking } from '../blocking';
import { ITEM_TYPES, type Item } from '@liveplanner/items';

const brief = (
  id: string,
  key: number,
  title: string,
  column: string,
  more: Partial<CardBrief> = {},
): CardBrief => ({
  id,
  key,
  ref: `WI-${key}`,
  title,
  type: 'work-item',
  column,
  done: false,
  ...more,
});
const W1 = brief('w1', 1908, 'Fix login', 'Done', { done: true });
const W2 = brief('w2', 1909, 'Ship it', 'Doing');
const answer = (
  cards: CardBrief[],
  missing: string[] = [],
): { kind: 'ok'; briefs: CardBriefsResponse } => ({
  kind: 'ok',
  briefs: {
    plan: { id: 'wt', name: 'Work Tracker' },
    types: [{ id: 'work-item', label: 'Work Item', glyph: 'square', color: '#2563eb' }],
    cards,
    missing,
  },
});
const ALL = [W1, W2];
const byIds = (_o: string, _p: string, ids: readonly string[]) =>
  Promise.resolve(
    answer(
      ALL.filter((c) => ids.includes(c.id)),
      ids.filter((id) => !ALL.some((c) => c.id === id)),
    ),
  );

const FIELD: CustomFieldDef = {
  id: 'f-fixes',
  label: 'Work Items',
  kind: 'card',
  linkType: 'work-item',
  linkPlan: 'wt',
  multiple: true,
};

beforeEach(() => {
  vi.useFakeTimers();
  api.briefs.mockReset().mockImplementation(byIds);
  api.search.mockReset();
  api.backLinks.mockReset().mockResolvedValue([]);
  resetBriefStore(api.briefs);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const settle = () => act(() => vi.advanceTimersByTimeAsync(1));

describe('the brief store', () => {
  it('reads every wanted card of a plan in one request, at most 100 ids each', async () => {
    const ids = Array.from({ length: 150 }, (_, i) => `c${i}`);
    const release = [
      wantBriefs('me', 'wt', ids.slice(0, 80)),
      wantBriefs('me', 'wt', ids.slice(80)),
    ];
    await settle();
    expect(api.briefs).toHaveBeenCalledTimes(2);
    expect(api.briefs.mock.calls.map((c) => (c[2] as string[]).length)).toEqual([100, 50]);
    release.forEach((r) => r());
  });

  it('reads again every 30 seconds while shown, and stops when nothing is', async () => {
    const release = wantBriefs('me', 'wt', ['w1']);
    await settle();
    expect(api.briefs).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(CROSS_PLAN_REFRESH_MS));
    expect(api.briefs).toHaveBeenCalledTimes(2);
    release();
    await act(() => vi.advanceTimersByTimeAsync(CROSS_PLAN_REFRESH_MS * 2));
    expect(api.briefs).toHaveBeenCalledTimes(2);
  });

  it('counts a blocker open until its column is done; ignores missing, archived, trashed and unreadable', async () => {
    api.briefs.mockImplementation((_o: string, _p: string, ids: readonly string[]) =>
      Promise.resolve(
        answer(
          [
            W1,
            W2,
            brief('w3', 3, 'Old', 'To Do', { archived: true }),
            brief('w4', 4, 'Bin', 'Trash', { trashed: true }),
          ],
          ids.includes('gone') ? ['gone'] : [],
        ),
      ),
    );
    wantBriefs('me', 'wt', ['w1', 'w2', 'w3', 'w4', 'gone']);
    await settle();
    expect(externalBlocker('wt', 'w1')).toBe(false);
    expect(externalBlocker('wt', 'w2')).toBe(true);
    expect(externalBlocker('wt', 'w3')).toBeNull();
    expect(externalBlocker('wt', 'w4')).toBeNull();
    expect(externalBlocker('wt', 'gone')).toBeNull();
    expect(externalBlocker('other', 'w2')).toBeNull();
    // Access goes: nothing read before is kept.
    api.briefs.mockResolvedValue({ kind: 'unreadable' });
    await act(() => refreshBriefs());
    expect(briefsOf('wt')?.status).toBe('unreadable');
    expect(briefsOf('wt')?.cards.size).toBe(0);
    expect(externalBlocker('wt', 'w2')).toBeNull();
  });

  it('never shows one person what was read for another', async () => {
    wantBriefs('me', 'wt', ['w1']);
    await settle();
    expect(briefsOf('wt')?.cards.has('w1')).toBe(true);
    wantBriefs('them', 'wt', ['w1']);
    expect(briefsOf('wt')?.cards.size).toBe(0);
    await settle();
    expect(api.briefs).toHaveBeenLastCalledWith('them', 'wt', ['w1']);
  });
});

describe('Blocked By across plans', () => {
  it('blocks a card until the other plan’s card is in a done column, redrawn as briefs are read', async () => {
    const task = ITEM_TYPES.find((t) => t.id === 'task')!;
    const blocks = { ...FIELD, id: 'f-blocked', label: 'Blocked By', blocks: true };
    const types = [{ ...task, fields: [...task.fields, blocks.id], custom: [blocks] }];
    const card = {
      id: 'c1',
      key: 1,
      type: 'task',
      fields: { title: 'A', [blocks.id]: ['w1', 'w2'] },
    } as unknown as Item;
    const plan = { items: new Map([[card.id, card]]), types, statusPhases: new Map() };
    expect(planBlocking(plan).open.get('c1') ?? 0).toBe(0);
    wantBriefs('me', 'wt', ['w1', 'w2']);
    await settle();
    // w1 is done, w2 is not.
    expect(planBlocking(plan).open.get('c1')).toBe(1);
  });
});

describe('the card face', () => {
  it('reads refs, the first three then +N, or how many cards a plan it can’t open holds', () => {
    const ok = {
      status: 'ok' as const,
      name: 'W',
      types: new Map(),
      missing: new Set<string>(),
      cards: new Map(ALL.map((c) => [c.id, c])),
    };
    expect(crossPlanFaceText(ok, ['w1', 'w2'])).toBe('WI-1908 WI-1909');
    const many = {
      ...ok,
      cards: new Map(['a', 'b', 'c', 'd', 'e'].map((id, i) => [id, brief(id, i, id, 'x')])),
    };
    expect(crossPlanFaceText(many, ['a', 'b', 'c', 'd', 'e'])).toBe('WI-0 WI-1 WI-2 +2');
    expect(crossPlanFaceText({ ...ok, status: 'unreadable' }, ['w1'])).toBe(
      '1 card in another plan',
    );
    expect(crossPlanFaceText({ ...ok, status: 'unreadable' }, ['w1', 'w2'])).toBe(
      '2 cards in another plan',
    );
    expect(crossPlanFaceText(undefined, ['w1'])).toBeNull();
  });
});

function field(value: unknown, over: Partial<CustomFieldDef> = {}) {
  const onSave = vi.fn();
  render(
    <CrossPlanCardField
      id="f"
      label="Work Items"
      field={{ ...FIELD, ...over }}
      value={value}
      ownerId="me"
      disabled={false}
      onSave={onSave}
    />,
  );
  return onSave;
}

describe('CrossPlanCardField', () => {
  it('shows each linked card with its live column and plan, opening it in its plan in a new tab', async () => {
    field(['w1', 'w2']);
    await settle();
    const open = screen.getByRole('link', {
      name: 'Open WI-1908 Fix login in Work Tracker (opens in a new tab)',
    });
    expect(open.getAttribute('href')).toBe('/project/wt#item=w1');
    expect(open.getAttribute('target')).toBe('_blank');
    expect(open.textContent).toContain('Done');
    expect(screen.getByText('Doing')).toBeTruthy();
    expect(screen.getByText('In Work Tracker')).toBeTruthy();
  });

  it('shows a placeholder, never a title, status or link, when the reader can’t open the plan', async () => {
    api.briefs.mockResolvedValue({ kind: 'unreadable' });
    field('w1', { multiple: false });
    await settle();
    expect(
      screen.getByRole('button', { name: "Work Items: A card in a plan you can't open" }),
    ).toBeTruthy();
    expect(screen.queryByText(/Fix login/)).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText(/In Work Tracker/)).toBeNull();
  });

  it('reads a card deleted there as Missing card', async () => {
    field('gone', { multiple: false });
    await settle();
    expect(screen.getByRole('button', { name: 'Work Items: Missing card' })).toBeTruthy();
  });

  it('searches that plan as people type, and links a card picked', async () => {
    api.search.mockImplementation((_o: string, _p: string, q: string) =>
      Promise.resolve(q ? answer(q === 'zzz' ? [] : [W2]) : answer(ALL)),
    );
    const onSave = field(['w1']);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Add to Work Items' }));
    await settle();
    expect(api.search).toHaveBeenLastCalledWith('me', 'wt', '', ['work-item'], expect.anything());
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a card for Work Items' }), {
      target: { value: 'ship' },
    });
    expect(screen.getByRole('status').textContent).toBe('Searching…');
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS));
    expect(api.search).toHaveBeenLastCalledWith(
      'me',
      'wt',
      'ship',
      ['work-item'],
      expect.anything(),
    );
    fireEvent.click(screen.getByRole('option', { name: 'WI-1909 Ship it, Doing' }));
    expect(onSave).toHaveBeenCalledWith(['w1', 'w2']);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a card for Work Items' }), {
      target: { value: 'zzz' },
    });
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS));
    expect(screen.getByRole('status').textContent).toBe('No cards match.');
    api.search.mockResolvedValue({ kind: 'failed' });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find a card for Work Items' }), {
      target: { value: 'x' },
    });
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS));
    expect(screen.getByRole('status').textContent).toBe("Can't reach that plan right now.");
  });

  it('takes the card found on Enter after words are typed, never None', async () => {
    api.search.mockImplementation((_o: string, _p: string, q: string) =>
      Promise.resolve(answer(q ? [W2] : ALL)),
    );
    const onSave = field('w1', { multiple: false });
    await settle();
    fireEvent.click(screen.getByRole('button', { name: /^Work Items: / }));
    await settle();
    expect(screen.getAllByRole('option')[0]!.textContent).toBe('None');
    const find = screen.getByRole('searchbox', { name: 'Find a card for Work Items' });
    fireEvent.change(find, { target: { value: 'ship' } });
    // The search is still out: nothing to take yet.
    fireEvent.keyDown(find, { key: 'Enter' });
    expect(onSave).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_PAUSE_MS));
    fireEvent.keyDown(find, { key: 'Enter' });
    expect(onSave).toHaveBeenCalledExactlyOnceWith('w2');
  });
});

describe('Linked From Other Plans', () => {
  const scope = { ownerId: 'me', projectId: 'p1', shareCode: null, tabId: null };

  it('lists the cards of other plans linking here that the reader can open, never one in the Trash', async () => {
    api.backLinks.mockResolvedValue([
      { plan: 'wt', item: 'w2', field: 'f' },
      { plan: 'wt', item: 'w9', field: 'f' },
      { plan: 'secret', item: 's1', field: 'f' },
    ]);
    api.briefs.mockImplementation((_o: string, plan: string, ids: readonly string[]) =>
      Promise.resolve(
        plan === 'secret'
          ? { kind: 'unreadable' }
          : answer(
              [W2, brief('w9', 9, 'Binned', 'Trash', { trashed: true })].filter((c) =>
                ids.includes(c.id),
              ),
            ),
      ),
    );
    render(<CrossPlanBackLinks scope={scope} itemId="i1" />);
    await settle();
    await settle();
    expect(screen.getByRole('heading', { name: /Linked From Other Plans/ })).toBeTruthy();
    const rows = screen.getAllByRole('link');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.getAttribute('aria-label')).toBe(
      'Linked from WI-1909 Ship it in Work Tracker, Doing (opens in a new tab)',
    );
    expect(rows[0]!.getAttribute('href')).toBe('/project/wt#item=w2');
  });

  it('draws nothing with no row to show, and asks nothing on a tab link', async () => {
    render(<CrossPlanBackLinks scope={scope} itemId="i1" />);
    await settle();
    expect(screen.queryByRole('heading')).toBeNull();
    cleanup();
    api.backLinks.mockClear();
    render(<CrossPlanBackLinks scope={{ ...scope, tabId: 't1' }} itemId="i1" />);
    await settle();
    expect(api.backLinks).not.toHaveBeenCalled();
  });
});

describe('In Plan', () => {
  const planValue = (guest = false) =>
    ({
      types: ITEM_TYPES,
      guest,
      itemsScope: { ownerId: 'me', projectId: 'p1', shareCode: null, tabId: null },
    }) as unknown as PlanContextValue;
  const form = (field: Partial<CustomFieldDef>, guest = false) => {
    const onChange = vi.fn();
    render(
      <PlanProvider value={planValue(guest)}>
        <LinkPlanField
          field={{ kind: 'card', label: 'Fixes', linkType: 'task', ...field }}
          onChange={onChange}
        />
      </PlanProvider>,
    );
    return onChange;
  };
  const mine = (id: string, name: string, savedAt: number, teamId: string | null = null) => ({
    id,
    name,
    savedAt,
    ownerId: 'me',
    teamId,
    folderId: null,
    shareCode: null,
  });
  const optionsOf = () =>
    [...screen.getByRole('combobox', { name: 'In Plan' }).querySelectorAll('option')].map(
      (o) => o.textContent,
    );
  beforeEach(() => {
    api.plans = [
      mine('p1', 'Feedback', 3),
      mine('old', 'Old plan', 1),
      mine('wt', 'Work Tracker', 2),
      // In a team, so in another space than this personal plan.
      mine('team-plan', 'Team board', 5, 'T'),
      { ...mine('theirs', 'Their plan', 4), ownerId: 'someone' },
    ];
    api.getItem.mockReset();
    api.types
      .mockReset()
      .mockResolvedValue([{ ...ITEM_TYPES[0], id: 'work-item', label: 'Work Item' }]);
  });

  it('offers this plan, then the person’s other plans in its space, newest first; picking one ticks its first type', async () => {
    const onChange = form({});
    await settle();
    const menu = screen.getByRole('combobox', { name: 'In Plan' });
    expect(optionsOf()).toEqual(['This plan', 'Work Tracker', 'Old plan']);
    fireEvent.change(menu, { target: { value: 'wt' } });
    await settle();
    expect(onChange).toHaveBeenCalledWith({
      linkPlan: 'wt',
      linkType: 'task',
      linkTypes: undefined,
    });
    expect(onChange).toHaveBeenLastCalledWith({
      linkPlan: 'wt',
      linkType: 'work-item',
      linkTypes: undefined,
    });
    fireEvent.change(menu, { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith({
      linkPlan: undefined,
      linkType: ITEM_TYPES[0].id,
      linkTypes: undefined,
    });
  });

  it('lists that plan’s types under Links To, or says it can’t read them', async () => {
    form({ linkPlan: 'wt', linkType: 'work-item' });
    expect(screen.getByRole('status').textContent).toBe('Loading card types…');
    await settle();
    expect(screen.getByRole('button', { name: 'Links To' }).textContent).toContain(
      'Links To Work Item',
    );
    cleanup();
    api.types.mockResolvedValue(null);
    form({ linkPlan: 'gone', linkType: 'work-item' });
    await settle();
    expect(screen.getByRole('status').textContent).toBe("Can't read that plan's card types.");
    expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'In Plan' }).value).toBe('gone');
  });

  it('offers a team plan the team’s plans only', async () => {
    api.plans = [
      mine('p1', 'Feedback', 3, 'T'),
      mine('wt', 'Work Tracker', 2),
      { ...mine('team-two', 'Roadmap', 1, 'T'), ownerId: 'someone' },
      mine('other-team', 'Elsewhere', 4, 'U'),
    ];
    form({});
    await settle();
    expect(optionsOf()).toEqual(['This plan', 'Roadmap']);
  });

  it('names a field already linking to a plan in another space Another plan, kept as saved', async () => {
    const onChange = form({ linkPlan: 'team-plan', linkType: 'work-item' });
    await settle();
    const menu = screen.getByRole<HTMLSelectElement>('combobox', { name: 'In Plan' });
    expect(menu.value).toBe('team-plan');
    expect(optionsOf()).toEqual(['This plan', 'Another plan', 'Work Tracker', 'Old plan']);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reads this plan’s space from the index when the list doesn’t hold it, offering nothing until then', async () => {
    api.plans = api.plans.filter((p) => p.id !== 'p1');
    let answer: (v: unknown) => void = () => {};
    api.getItem.mockReturnValue(new Promise((r) => (answer = r)));
    form({});
    await settle();
    expect(optionsOf()).toEqual(['This plan']);
    expect(api.getItem).toHaveBeenCalledWith('p1');
    await act(async () => answer({ item: { id: 'p1', teamId: 'T', ownerId: 'me' } }));
    expect(optionsOf()).toEqual(['This plan', 'Team board']);
    cleanup();
    api.getItem.mockRejectedValue(new Error('not_found'));
    form({});
    await settle();
    expect(optionsOf()).toEqual(['This plan']);
  });

  it('keeps to one space, by the index’s team and owner', () => {
    const list = api.plans;
    expect(plansInSpace(list, 'p1', null)).toEqual([]);
    expect(plansInSpace(list, 'p1', { team: null, owner: 'me' }).map((p) => p.id)).toEqual([
      'wt',
      'old',
    ]);
    expect(plansInSpace(list, 'p1', { team: 'T', owner: 'me' }).map((p) => p.id)).toEqual([
      'team-plan',
    ]);
  });

  it('offers no other plan to a guest', async () => {
    form({}, true);
    await settle();
    expect(screen.queryByRole('combobox', { name: 'In Plan' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Links To' })).toBeTruthy();
  });
});

describe('CrossPlanCardField while reads and saves are out', () => {
  it('redraws a chip as soon as its card is read', async () => {
    let answer!: (a: unknown) => void;
    api.briefs.mockImplementation(() => new Promise((r) => (answer = r)));
    field(['w1']);
    await settle();
    expect(screen.getByText('Loading card…')).toBeTruthy();
    await act(async () => answer(await byIds('me', 'wt', ['w1'])));
    expect(screen.queryByText('Loading card…')).toBeNull();
    expect(screen.getByText('Fix login')).toBeTruthy();
  });

  it('never loses a chip still loading when another is picked before the save lands', async () => {
    // w1's brief never comes back, and no save lands (the value stays as it was).
    api.briefs.mockImplementation(() => new Promise(() => {}));
    api.search.mockResolvedValue(answer(ALL.concat(brief('w3', 3, 'Third', 'To Do'))));
    const saves: unknown[] = [];
    render(
      <CrossPlanCardField
        id="f"
        label="Work Items"
        field={FIELD}
        value={['w1']}
        ownerId="me"
        disabled={false}
        onSave={(v) => {
          saves.push(v);
          return new Promise<boolean>(() => {});
        }}
      />,
    );
    await settle();
    expect(screen.getByText('Loading card…')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add to Work Items' }));
    await settle();
    fireEvent.click(screen.getByRole('option', { name: 'WI-1909 Ship it, Doing' }));
    fireEvent.click(screen.getByRole('option', { name: 'WI-3 Third, To Do' }));
    expect(saves).toEqual([
      ['w1', 'w2'],
      ['w1', 'w2', 'w3'],
    ]);
    // The loading chip is still there beside the two picked.
    expect(screen.getByText('Loading card…')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(3);
  });

  it('shows what is saved again once the save settles without landing', async () => {
    let settleSave!: (ok: boolean) => void;
    const onSave = vi.fn(() => new Promise<boolean>((r) => (settleSave = r)));
    api.search.mockResolvedValue(answer(ALL));
    render(
      <CrossPlanCardField
        id="f"
        label="Work Items"
        field={FIELD}
        value={['w1']}
        ownerId="me"
        disabled={false}
        onSave={onSave}
      />,
    );
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Add to Work Items' }));
    await settle();
    fireEvent.click(screen.getByRole('option', { name: 'WI-1909 Ship it, Doing' }));
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(2);
    await act(async () => settleSave(false));
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(1);
  });
});
