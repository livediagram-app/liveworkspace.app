// @vitest-environment jsdom
// The X on a Free space's Upgrade to Pro (liveworkspace/docs/specs/004-index/one-explorer.md "Upgrade to Pro", Work
// Tracker 2187): one press takes the card off the reader's own Dashboard of that space and saves it once, it stays gone
// when the page opens again, every other widget keeps its place, and focus and words say where things went.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrganisationBilling } from '@liveworkspace/subscription';
import { readSpaceLayouts, type SpaceLayouts } from '@liveworkspace/settings/space-layouts';
import {
  GARDEN,
  meResponse,
  serviceFetch,
  team,
  type Service,
} from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import type { TeamsHost } from '../../data/teams';
import { createFakeIndex, makeItem } from '../../test/fakeClient';
import type { ExplorerView } from '../../views';
import { Explorer } from '../Explorer';
import type { ExplorerProps } from '../explorer-props';

proOnForTests();

const TEAM_ID = GARDEN.slice(2);
const ORG = 'org_north';
const MY_WORK: ExplorerView = { kind: 'dashboard' };
const GARDEN_DASH: ExplorerView = { kind: 'team', id: TEAM_ID };
const FREE: Service = { me: meResponse({ teams: [team(GARDEN, 'Garden', 'admin')] }) };
const PAYING = {
  owner: `o:${ORG}`,
  organisationId: ORG,
  name: 'Northwind',
  allTeams: false,
  tier: 'pro',
  state: 'active',
  currency: 'GBP',
  unitAmount: 6,
  seats: 3,
  amount: 18,
  periodEnd: null,
  teams: [],
} satisfies OrganisationBilling;

const teamsHost = (orgRole: 'admin' | 'member') =>
  ({
    myTeams: vi.fn(async () => ({
      teams: [{ id: TEAM_ID, name: 'Garden', memberCount: 1, organisationId: ORG, role: 'admin' }],
      invitations: [],
      organisations: [{ id: ORG, name: 'Northwind', role: orgRole }],
    })),
    team: vi.fn(async () => ({
      team: {
        id: TEAM_ID,
        name: 'Garden',
        organisation: 'Northwind',
        organisationId: ORG,
        myRole: 'admin',
        myMemberId: 'm1',
      },
      members: [
        {
          id: 'm1',
          userId: 'user_ada',
          email: 'ada@x.test',
          name: 'Ada',
          role: 'admin',
          status: 'joined',
        },
      ],
    })),
  }) as unknown as TeamsHost;

function open(
  view: ExplorerView,
  over: Partial<ExplorerProps> = {},
  service: Service = FREE,
  orgRole: 'admin' | 'member' = 'member',
) {
  return render(
    withPro(
      <Explorer
        app="liveplanner"
        client={
          createFakeIndex({
            items: [makeItem(1, { teamId: view.kind === 'team' ? TEAM_ID : null })],
          }).client
        }
        view={view}
        onNavigate={vi.fn()}
        itemHref={(item) => `/plan/${item.id}`}
        onCreate={() => {}}
        viewerId="user_ada"
        heroHidden
        {...(view.kind === 'team'
          ? { teamsHost: teamsHost(orgRole), teams: [{ id: TEAM_ID, name: 'Garden' }] }
          : {})}
        {...over}
      />,
      serviceFetch(service).fetcher,
    ),
  );
}

/** An account's layouts, as the site keeps them: what one page saves, the next one reads. */
function account() {
  const kept: { layouts: SpaceLayouts } = { layouts: {} };
  const save = vi.fn(async (space: string, columns: readonly (readonly string[])[] | null) => {
    const next: Record<string, unknown> = { ...kept.layouts };
    if (columns) next[space] = { columns, at: 1 };
    else delete next[space];
    kept.layouts = readSpaceLayouts(next);
    return true;
  });
  return { save, host: () => ({ layouts: kept.layouts, save }) };
}

const REMOVE = { name: 'Remove from Dashboard' };
const region = () => screen.findByRole('region', { name: 'Upgrade to Pro' });
const gone = () => screen.queryByRole('region', { name: 'Upgrade to Pro' });
const removeIt = async () => fireEvent.click(await screen.findByRole('button', REMOVE));
const widgets = () =>
  [...document.querySelectorAll<HTMLElement>('[data-space-widget]')].filter(
    (w) => w.dataset.spaceWidget !== 'pro',
  );
/** Each widget in the page's order, with the phone order its classes give it. */
const order = () =>
  widgets().map((w) => [w.dataset.spaceWidget, /(?:^|\s)(-?order-\d)/.exec(w.className)?.[1]]);
const dashDrawn = () =>
  waitFor(() => expect(document.querySelector('[data-space-widget="changed"]')).toBeTruthy());

// Every pane's width as a ResizeObserver would report it.
let observers: ((width: number) => void)[] = [];
const paneWidth = (width: number) => act(() => observers.forEach((tell) => tell(width)));

beforeEach(() => {
  localStorage.clear();
  observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: (entries: { contentRect: { width: number } }[]) => void) {
        observers.push((width) => cb([{ contentRect: { width } }]));
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('The X on the Dashboard’s Upgrade to Pro', () => {
  it('is a named, 44px button in the card’s first row, with its name as a tooltip on keyboard focus', async () => {
    open(MY_WORK);
    const x = within(await region()).getByRole('button', REMOVE);
    expect(x.tagName).toBe('BUTTON');
    expect(x.className).toMatch(/\bsize-11\b/);
    expect(x.className).toMatch(/focus-visible:outline-white/);
    expect(x.closest('[data-space-dash-pro-head]')?.textContent).toContain('Free Plan');
    fireEvent.keyDown(document.body, { key: 'Tab' });
    act(() => x.focus());
    expect((await screen.findByRole('tooltip')).textContent).toBe('Remove from Dashboard');
  });

  it('takes the card away at once with one save, asks nothing, and stays gone on the next visit', async () => {
    const { save, host } = account();
    const onWorkspace = vi.fn();
    const { unmount } = open(MY_WORK, { spaceLayouts: host(), onWorkspace });
    await removeIt();
    expect(gone()).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('personal', [
      ['changed', 'links'],
      ['images', 'storage'],
      ['trash', 'activity'],
    ]);
    expect(onWorkspace.mock.calls).toEqual([['Widget.Removed']]);
    unmount();
    // Another device, or a reload: the account's layouts read afresh.
    open(MY_WORK, { spaceLayouts: host() });
    await dashDrawn();
    await screen.findByText('Trash', { selector: 'h2' });
    expect(gone()).toBeNull();
  });

  it('keeps a guest’s removal in this browser', async () => {
    const { unmount } = open(MY_WORK);
    await removeIt();
    unmount();
    open(MY_WORK);
    await dashDrawn();
    expect(gone()).toBeNull();
  });

  it('removes it from that space alone', async () => {
    const { host } = account();
    const { unmount } = open(MY_WORK, { spaceLayouts: host() });
    await removeIt();
    unmount();
    open(GARDEN_DASH, { spaceLayouts: host() });
    expect(await region()).toBeTruthy();
  });

  it('is on a team admin’s card and on the one for an organisation that already pays', async () => {
    const { save, host } = account();
    const { unmount } = open(GARDEN_DASH, { spaceLayouts: host() });
    expect((await region()).getAttribute('data-space-dash-pro')).toBe('admin');
    await removeIt();
    expect(gone()).toBeNull();
    expect(save.mock.calls[0]![0]).toBe(TEAM_ID);
    unmount();
    open(
      GARDEN_DASH,
      { spaceLayouts: account().host() },
      { ...FREE, organisations: { [ORG]: PAYING } },
      'admin',
    );
    expect((await region()).getAttribute('data-space-dash-pro')).toBe('organisation');
    await removeIt();
    expect(gone()).toBeNull();
  });

  it('leaves every other widget in the phone order it had, on this visit and the next', async () => {
    const { host } = account();
    const { unmount } = open(MY_WORK, { spaceLayouts: host() });
    await region();
    const before = order();
    expect(before).toContainEqual(['trash', '-order-2']);
    await removeIt();
    expect(order()).toEqual(before);
    unmount();
    open(MY_WORK, { spaceLayouts: host() });
    await dashDrawn();
    expect(order()).toEqual(before);
  });

  it('moves focus to the next widget’s heading and says how to bring the card back', async () => {
    open(MY_WORK);
    await removeIt();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Trash' }));
    expect(
      screen.getByText(
        'Upgrade to Pro removed. To bring it back, choose Edit Layout, then Add Widget.',
      ),
    ).toBeTruthy();
  });

  it('moves focus to the top of a phone’s stack, and says Edit Layout needs a wider screen', async () => {
    open(MY_WORK);
    await region();
    paneWidth(360);
    await removeIt();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Recently Changed' }));
    expect(
      screen.getByText(
        'Upgrade to Pro removed. To bring it back, choose Edit Layout on a wider screen, then Add Widget.',
      ),
    ).toBeTruthy();
  });

  it('moves focus only once the card is gone, so the page never scrolls to where the heading was', async () => {
    open(MY_WORK);
    await region();
    const cardThere: boolean[] = [];
    const focus = HTMLElement.prototype.focus;
    vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement) {
      if (this.tagName === 'H2') cardThere.push(gone() !== null);
      focus.call(this);
    });
    await removeIt();
    expect(cardThere).toEqual([false]);
    vi.restoreAllMocks();
  });

  it('moves focus to the page’s heading when the card was the only widget', async () => {
    const layouts = readSpaceLayouts({ personal: { columns: [[], [], ['pro']], at: 1 } });
    open(MY_WORK, { spaceLayouts: { layouts, save: vi.fn(async () => true) } });
    await removeIt();
    expect(widgets()).toEqual([]);
    expect(document.activeElement).toBe(document.querySelector('h1'));
  });

  it('hides while Edit Layout is open, whose own Remove is the only one', async () => {
    open(MY_WORK);
    await region();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Layout' }));
    expect(await screen.findByRole('button', { name: 'Remove Upgrade to Pro' })).toBeTruthy();
    expect(screen.queryByRole('button', REMOVE)).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(await screen.findByRole('button', REMOVE)).toBeTruthy();
  });

  it('waits for the saved layout, so a removed card never shows first and no layout is written over', async () => {
    const save = vi.fn(async () => true);
    open(MY_WORK, { spaceLayouts: { layouts: null, save } });
    // The plan is read: its badge or the card would be here by now.
    await dashDrawn();
    await screen.findAllByText('Free Plan');
    expect(gone()).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it('says so when the account did not keep it, and leaves it off this page', async () => {
    open(MY_WORK, { spaceLayouts: { layouts: {}, save: vi.fn(async () => false) } });
    await removeIt();
    expect(await screen.findByText(/Couldn’t save this Dashboard’s layout/)).toBeTruthy();
    expect(gone()).toBeNull();
  });

  it('comes back from Reset, and the card’s own offer still works beside the X', async () => {
    open(MY_WORK);
    await removeIt();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Layout' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Reset/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Done' }));
    const back = await region();
    fireEvent.click(within(back).getByRole('button', { name: 'Upgrade to Pro' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });
});
