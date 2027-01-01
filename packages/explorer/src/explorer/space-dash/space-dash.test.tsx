// A space's Dashboard (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Dashboard", Work Tracker 1673): My
// Work and a team open on it; its stats and widgets come from one index read, the team page's members and the Gallery
// read the Assets tab shares; every part leads to the tab that holds it; skeletons while loading, the shared empty
// states when there is nothing, and a failed read says so with Try Again.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamDetails, TeamsHost } from '../../data/teams';
import { createFakeIndex, makeEvent, makeItem, type FakeIndex } from '../../test/fakeClient';
import type { ItemEvent } from '@liveworkspace/index-client';
import type { GalleryHost, GalleryImage, SpaceLibraryHosts } from '../../library/types';
import type { ExplorerView } from '../../views';
import type { HomeTelemetry } from '../../types';
import { Explorer } from '../Explorer';
import { teamChanges } from '../../data/teamChanges';
import { DAY_MONTH } from '@liveworkspace/ui/date-format';

// An event on item `item` (makeItem's `item-<n>`).
let eventN = 0;
const ev = (
  item: number,
  type: ItemEvent['type'],
  actorId: string,
  at: number,
  actorName: string | null = null,
) =>
  makeEvent(100 + eventN++, { type, actorId, actorName, occurredAt: at, itemId: `item-${item}` });

const NOW = Date.UTC(2026, 11, 10, 15, 0);
const MIN = 60_000;
const TEAM = { id: 't1', name: 'Design' };

const image = (i: number, over: Partial<GalleryImage> = {}): GalleryImage => ({
  id: `img-${i}`,
  name: `photo-${i}.png`,
  contentType: 'image/png',
  byteSize: 1_000_000,
  width: 640,
  height: 480,
  ...over,
});

function galleryHost(images: GalleryImage[], uses: Record<string, string[]>): GalleryHost {
  return {
    list: vi.fn(async () => images),
    usage: vi.fn(async () => ({
      uses: Object.fromEntries(
        Object.entries(uses).map(([id, items]) => [
          id,
          items.map((item) => ({ id: item, title: `Doc ${item}` })),
        ]),
      ),
      unchecked: new Set<string>(),
    })),
    imageBlob: vi.fn(async () => new Blob(['x'], { type: 'image/png' })),
    remove: vi.fn(async () => {}),
  };
}

function details(myRole: 'admin' | 'member' = 'admin'): TeamDetails {
  return {
    team: { id: 't1', name: 'Design', organisation: null, myRole, myMemberId: 'm1' },
    members: [
      {
        id: 'm1',
        userId: 'user_me',
        email: 'me@x.test',
        name: 'Mia Lane',
        role: 'admin',
        status: 'joined',
      },
      {
        id: 'm2',
        userId: 'user_ada',
        email: 'ada@x.test',
        name: 'Ada Kowal',
        role: 'member',
        status: 'joined',
      },
      {
        id: 'm3',
        userId: 'user_ben',
        email: 'ben@x.test',
        name: 'Ben Ortiz',
        role: 'member',
        status: 'joined',
      },
      {
        id: 'm4',
        userId: null,
        email: 'kai@x.test',
        name: null,
        role: 'member',
        status: 'invited',
      },
    ],
  };
}

function teamsHost(team: TeamDetails): TeamsHost {
  return {
    myTeams: vi.fn(async () => ({ teams: [TEAM], invitations: [] })),
    team: vi.fn(async () => team),
  } as unknown as TeamsHost;
}

function renderDash(
  view: ExplorerView,
  index: FakeIndex,
  extra: Partial<React.ComponentProps<typeof Explorer>> = {},
) {
  const onNavigate = vi.fn();
  const utils = render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[TEAM]}
      {...extra}
    />,
  );
  return { onNavigate, ...utils };
}

const region = (name: string) => screen.findByRole('region', { name });
// A space with one file.
const filled = () => createFakeIndex({ items: [makeItem(1, { title: 'Live', updatedAt: NOW })] });

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  cleanup();
  teamChanges.reset();
  vi.useRealTimers();
});

describe('My Work’s Dashboard', () => {
  it('is My Work’s second tab, after Files: counts, the last changed with who changed them, and Activity', async () => {
    const index = createFakeIndex({
      items: [
        makeItem(1, { title: 'Q3 Roadmap', updatedAt: NOW - 12 * MIN, createdAt: NOW - 2 * MIN }),
        makeItem(2, {
          title: 'Launch Deck',
          updatedAt: NOW - 3 * 60 * MIN,
          createdAt: NOW - 30 * 24 * 60 * MIN,
        }),
        makeItem(3, { title: 'In the team', teamId: 't1', updatedAt: NOW }),
      ],
      events: [
        ev(1, 'edited', 'user_ada', NOW - 12 * MIN, 'Ada'),
        ev(2, 'commented', 'user_me', NOW - 3 * 60 * MIN, 'Ann Wells'),
      ],
    });
    renderDash({ kind: 'dashboard' }, index);
    const tabs = await screen.findAllByRole('tab');
    // Its Trash holds nothing: no Trash tab (Work Tracker 1716).
    expect(tabs.map((t) => t.getAttribute('data-space-tab'))).toEqual(['files', 'dashboard']);
    expect(tabs[1]!.getAttribute('aria-selected')).toBe('true');

    const recent = await region('Recently Changed');
    expect(await within(recent).findByText('Q3 Roadmap')).toBeTruthy();
    expect(within(recent).getByText('Ada edited · 12 min ago')).toBeTruthy();
    expect(within(recent).getByText('Launch Deck')).toBeTruthy();
    // Only My Work's: never the team's.
    expect(within(recent).queryByText('In the team')).toBeNull();

    // The stats, each a link to the tab that holds it.
    const files = screen.getByRole('link', { name: /^Files: 2/ });
    expect(files.getAttribute('href')).toBe('/explorer/all');
    expect(files.textContent).toContain('+1 this week');
    const changed = screen.getByRole('link', { name: /^Changed This Week: 2/ });
    expect(changed.getAttribute('href')).toBe('/explorer/all?q=edited%3A7d');
    // No team: no People.
    expect(screen.queryByRole('region', { name: 'People' })).toBeNull();

    const activity = await region('Activity');
    expect(within(activity).getByText('Ada')).toBeTruthy();
    expect(within(activity).getByText('You')).toBeTruthy();
    // The viewer's own disc wears their initials, never "You"'s.
    expect(within(activity).getByText('AW')).toBeTruthy();
    expect(within(activity).queryByText('YO')).toBeNull();
    expect(within(activity).getByRole('link', { name: 'Launch Deck' }).getAttribute('href')).toBe(
      '/p/item-2',
    );
    // My Work has no Audit Log to lead to.
    expect(within(activity).queryByRole('link', { name: /Audit Log/ })).toBeNull();

    // One read of the index for all of it; the Files count's one read of the root comes after it, so the tab shows
    // a count rather than an empty room.
    expect(index.count('spaceDash')).toBe(1);
    await waitFor(() => expect(index.count('listItems')).toBe(1));
    expect(index.calls.findIndex((c) => c.method === 'spaceDash')).toBeLessThan(
      index.calls.findIndex((c) => c.method === 'listItems'),
    );
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /^Files/ })).toHaveProperty('textContent', 'Files2'),
    );
  });

  it('opens Files from its heading, and reports each pick as Home telemetry', async () => {
    const onHome = vi.fn<HomeTelemetry>();
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Plan', updatedAt: NOW })] });
    const { onNavigate } = renderDash({ kind: 'dashboard' }, index, { onHome });
    const recent = await region('Recently Changed');
    fireEvent.click(within(recent).getByRole('link', { name: /Files/ }));
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'all' }, '/explorer/all');
    expect(onHome).toHaveBeenLastCalledWith('Selected', 'Dashboard.Heading');
    fireEvent.click(await screen.findByRole('link', { name: /^Files: 1/ }));
    expect(onHome).toHaveBeenLastCalledWith('Selected', 'Dashboard.Stat');
    fireEvent.click(await within(recent).findByRole('link', { name: 'Plan' }));
    expect(onHome).toHaveBeenLastCalledWith('Selected', 'Dashboard.Recent');
  });

  it('draws skeletons while it reads, never a spinner, then a failed read says so with Try Again', async () => {
    const index = createFakeIndex({ items: [makeItem(1, { title: 'Plan', updatedAt: NOW })] });
    index.hold.add('spaceDash');
    renderDash({ kind: 'dashboard' }, index);
    const recent = await region('Recently Changed');
    expect(recent.getAttribute('aria-busy')).toBe('true');
    expect(document.querySelector('[role="progressbar"], .animate-spin')).toBeNull();
    index.fail.set('spaceDash', new Error('down') as never);
    act(() => index.release());
    expect(await screen.findByText('Couldn’t load this dashboard.')).toBeTruthy();
    // Its cards say the read failed, never that the space is empty, and its stats are left out, not left loading.
    expect(
      within(await region('Recently Changed')).getByText('Couldn’t load what changed.'),
    ).toBeTruthy();
    expect(screen.queryByText('Nothing here yet')).toBeNull();
    expect(within(await region('Activity')).getByText('Couldn’t load the activity.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Files: / })).toBeNull();
    index.fail.delete('spaceDash');
    index.hold.delete('spaceDash');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await within(await region('Recently Changed')).findByText('Plan')).toBeTruthy();
    expect(screen.queryByText('Couldn’t load this dashboard.')).toBeNull();
  });

  it('opens with no files on its Dashboard, every card in its zero state', async () => {
    const onCreate = vi.fn();
    const { onNavigate } = renderDash({ kind: 'dashboard' }, createFakeIndex({}), { onCreate });
    const recent = await region('Recently Changed');
    expect(await within(recent).findByText('Nothing here yet')).toBeTruthy();
    expect(recent.querySelector('[data-empty-state]')).toBeTruthy();
    // New is the Create menu's rows (Work Tracker 1784): the app's New, then New Project, never one press.
    const newButton = within(recent).getByRole('button', { name: 'New' });
    expect(newButton.getAttribute('aria-haspopup')).toBe('menu');
    fireEvent.click(newButton);
    const menu = await screen.findByRole('menu', { name: 'New' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((m) => m.getAttribute('data-create-row') ?? 'project'),
    ).toEqual(['liveplanner', 'project']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'New Plan' }));
    expect(onCreate).toHaveBeenCalledWith({ folderId: null, teamId: null });
    const activity = await region('Activity');
    expect(within(activity).getByText('No activity yet')).toBeTruthy();
    expect(screen.getByRole('link', { name: /^Files: 0, None new this week/ })).toBeTruthy();
    expect(within(await region('Trash')).getByText('Trash is empty')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Dashboard', selected: true })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/NaN|undefined|Infinity/);
    // It stays on its Dashboard: nothing sends an empty space to Files.
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: /^Files/ }).textContent).toBe('Files0'),
    );
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('offers every app’s New from an empty Recently Changed in no app, then New Project (Work Tracker 1784)', async () => {
    const onCreate = vi.fn();
    renderDash({ kind: 'team', id: TEAM.id }, createFakeIndex({}), {
      onCreate,
      inApp: false,
      newApps: ['livediagram', 'liveplanner', 'livedesign'],
    });
    const recent = await region('Recently Changed');
    expect(await within(recent).findByText('Nothing here yet')).toBeTruthy();
    const newButton = within(recent).getByRole('button', { name: 'New' });
    // "New" with a chevron, never the default app's "New Canvas".
    expect(newButton.textContent).toBe('New');
    fireEvent.click(newButton);
    const menu = await screen.findByRole('menu', { name: 'New' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((m) => m.textContent),
    ).toEqual([
      'New CanvasDiagrams, flows and whiteboards',
      'New PlanBoards, sheets and forms',
      'New DesignGraphics, photos and 3D',
      expect.stringMatching(/^New Project/),
    ]);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'New Design' }));
    expect(onCreate).toHaveBeenCalledWith({ folderId: null, teamId: TEAM.id }, 'livedesign');
  });

  it('uses the shared empty states where a card has nothing yet', async () => {
    const onCreate = vi.fn();
    // Its one file was trashed here a moment ago: the index still counts it, the card lays the Trash over it.
    const index = createFakeIndex({
      items: [makeItem(1, { title: 'Plan', updatedAt: NOW - DAY })],
    });
    renderDash({ kind: 'dashboard' }, index, { onCreate });
    const recent = await region('Recently Changed');
    expect(await within(recent).findByText('Plan')).toBeTruthy();
    const activity = await region('Activity');
    expect(within(activity).getByText('No activity yet')).toBeTruthy();
    expect(screen.getByRole('link', { name: /^Files: 1, None new this week/ })).toBeTruthy();
    index.hold.add('spaceDash');
    fireEvent.click(within(recent).getByRole('button', { name: 'Menu for Plan' }));
    const menu = await screen.findByRole('menu', { name: 'Actions for Plan' });
    fireEvent.click(within(menu).getByRole('menuitem', { name: /^Delete/ }));
    expect(await within(recent).findByText('Nothing here yet')).toBeTruthy();
    expect(recent.querySelector('[data-empty-state]')).toBeTruthy();
    // It stands in the six rows' unseen room, the skeleton's own box, so the cards under it never move as it lands
    // (Work Tracker 1719).
    const room = recent.querySelector('[data-space-dash-room] > ul[aria-hidden]');
    expect(room?.className).toContain('invisible');
    expect(room?.children).toHaveLength(6);
    fireEvent.click(within(recent).getByRole('button', { name: 'New' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'New Plan' }));
    expect(onCreate).toHaveBeenCalledWith({ folderId: null, teamId: null });
  });
});

describe('Most Used Images and Image Storage', () => {
  it('ranks the pictures by how many items place them, each opening Assets › Images at itself', async () => {
    const host = galleryHost(
      [
        image(1, { byteSize: 3_000_000 }),
        image(2, { contentType: 'image/jpeg', name: 'b.jpg' }),
        image(3, { contentType: 'image/svg+xml', name: 'c.svg' }),
      ],
      { 'img-1': ['a'], 'img-2': ['a', 'b', 'c'] },
    );
    const spaces = (team: string | null): SpaceLibraryHosts => (team ? {} : { gallery: host });
    const { onNavigate } = renderDash({ kind: 'dashboard' }, filled(), { spaces });
    const images = await region('Most Used Images');
    const tiles = await within(images).findAllByRole('link', { name: /used in/ });
    // Placed by the most first; a picture nothing places is left out.
    expect(tiles.map((t) => t.getAttribute('aria-label'))).toEqual([
      'b.jpg, used in 3 files',
      'photo-1.png, used in 1 file',
    ]);
    expect(within(images).getByText('in 3 files')).toBeTruthy();
    expect(tiles[0]!.textContent).toContain('3×');
    fireEvent.click(tiles[0]!);
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'gallery', at: 'img-2' },
      '/explorer/images?at=img-2',
    );
    // The bytes all told, split by format, in a legend that names each.
    const storage = await region('Image Storage');
    expect(within(storage).getByText('5 MB')).toBeTruthy();
    expect(within(storage).getByRole('img', { name: '5 MB in 3 pictures' })).toBeTruthy();
    expect(within(storage).getByText('PNG')).toBeTruthy();
    expect(within(storage).getByText('JPEG')).toBeTruthy();
    expect(within(storage).getByText('SVG')).toBeTruthy();
    // The Image Storage card says it; no stat repeats it (Work Tracker 1687).
    expect(screen.queryByRole('link', { name: /^Image Storage/ })).toBeNull();
    // One list and one usage read, however many cards draw them.
    expect(host.list).toHaveBeenCalledTimes(1);
    expect(host.usage).toHaveBeenCalledTimes(1);
  });

  it('says so when no picture is in use, and leaves both out where the host keeps no gallery', async () => {
    const host = galleryHost([image(1)], {});
    renderDash({ kind: 'dashboard' }, filled(), { spaces: () => ({ gallery: host }) });
    const images = await region('Most Used Images');
    expect(await within(images).findByText('No pictures in use yet')).toBeTruthy();
    // It stands in the tiles' unseen room, the skeleton's own box, so the cards under it never move as it lands.
    const room = images.querySelector('[aria-hidden].invisible');
    expect(room?.className).toContain('grid-cols-3');
    expect(room?.children).toHaveLength(6);
    cleanup();
    renderDash({ kind: 'dashboard' }, filled(), { spaces: () => ({}) });
    await region('Recently Changed');
    expect(screen.queryByRole('region', { name: 'Most Used Images' })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Image Storage/ })).toBeNull();
  });

  it('gives Assets the list the Dashboard read a moment ago, and the picture it was opened at', async () => {
    const host = galleryHost([image(1), image(2)], { 'img-2': ['a'] });
    const spaces = () => ({ gallery: host });
    const index = filled();
    const { rerender } = renderDash({ kind: 'dashboard' }, index, { spaces });
    await within(await region('Most Used Images')).findAllByRole('link', { name: /used in/ });
    rerender(
      <Explorer
        app="liveplanner"
        client={index.client}
        view={{ kind: 'gallery', at: 'img-2' }}
        onNavigate={vi.fn()}
        itemHref={(i) => `/p/${i.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
        teams={[TEAM]}
        spaces={spaces}
      />,
    );
    await waitFor(() =>
      expect(
        document.querySelector('[data-gallery-image="img-2"]')?.hasAttribute('data-arrived'),
      ).toBe(true),
    );
    expect(host.list).toHaveBeenCalledTimes(1);
  });
});

describe('a team’s Dashboard', () => {
  it('lists its people from the page’s own read, those editing now first, each opening People at them', async () => {
    const index = createFakeIndex({
      items: [
        makeItem(1, { title: 'Q3 Roadmap', teamId: 't1', updatedAt: NOW - 2 * MIN }),
        makeItem(2, { title: 'Spec', teamId: 't1', updatedAt: NOW - 90 * MIN }),
      ],
      events: [
        ev(1, 'edited', 'user_ada', NOW - 2 * MIN),
        ev(2, 'shared', 'user_ben', NOW - 90 * MIN),
      ],
    });
    const host = teamsHost(details());
    const { onNavigate } = renderDash({ kind: 'team', id: 't1' }, index, { teamsHost: host });
    const people = await region('People');
    const listed = () => within(people).getAllByRole('link', { name: /,/ });
    // Who is in it is there first; what each is doing comes with the Dashboard's own read.
    await waitFor(() =>
      expect(listed().map((r) => r.getAttribute('aria-label'))).toEqual([
        'Ada Kowal, Editing Q3 Roadmap',
        'Ben Ortiz, Active 1 hr ago',
        'Mia Lane (you), Admin',
      ]),
    );
    const rows = listed();
    expect(rows[0]!.querySelector('[data-presence="editing"]')).toBeTruthy();
    fireEvent.click(rows[0]!);
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'people', at: 'm2' },
      '/explorer/team?id=t1&tab=people&at=m2',
    );
    // Named by the team's members, with no request of the people store's.
    const recent = await region('Recently Changed');
    expect(within(recent).getByText('Ada Kowal edited · 2 min ago')).toBeTruthy();
    // A team's Dashboard has no stats row (owner, 2026-12-12): its People card says it better.
    expect(document.querySelector('[data-space-dash-stats]')).toBeNull();
    // The members were read once, by the team's page.
    expect(host.team).toHaveBeenCalledTimes(1);
    // An admin's Activity leads to the Audit Log.
    const activity = await region('Activity');
    fireEvent.click(within(activity).getByRole('link', { name: /Audit Log/ }));
    expect(onNavigate).toHaveBeenLastCalledWith(
      { kind: 'team', id: 't1', tab: 'audit' },
      '/explorer/team?id=t1&tab=audit',
    );
    expect(index.calls.filter((c) => c.method === 'spaceDash').map((c) => c.args)).toEqual([
      [{ team: 't1' }],
    ]);
  });

  it('opens People at the member it names, their row ringed', async () => {
    renderDash({ kind: 'team', id: 't1', tab: 'people', at: 'm3' }, createFakeIndex({}), {
      teamsHost: teamsHost(details()),
    });
    await waitFor(() =>
      expect(document.querySelector('[data-team-member="m3"]')?.hasAttribute('data-arrived')).toBe(
        true,
      ),
    );
  });
});

const DAY = 24 * 60 * MIN;

describe('the Trash on a space’s Dashboard (Work Tracker 1687)', () => {
  it('takes the duplicate storage stat’s place: how many, and when the next go by the real dates', async () => {
    const index = createFakeIndex({
      items: [
        // Pro's 30 days: one due tomorrow, one in 19 days.
        makeItem(1, { title: 'Pricing v1', trashedAt: NOW - 29 * DAY, purgeAt: NOW + DAY }),
        makeItem(2, { title: 'Draft FAQ', trashedAt: NOW - 11 * DAY, purgeAt: NOW + 19 * DAY }),
        // Free's 7 days: due in 2, the last 2 of its stay.
        makeItem(3, { title: 'Sprint 41', trashedAt: NOW - 5 * DAY, purgeAt: NOW + 2 * DAY }),
        makeItem(4, { title: 'Live', updatedAt: NOW }),
      ],
    });
    const { onNavigate } = renderDash({ kind: 'dashboard' }, index);
    const stat = await screen.findByRole('link', { name: /^Trash: 3/ });
    expect(stat.getAttribute('aria-label')).toBe(
      `Trash: 3, 2 leaving by ${DAY_MONTH.format(NOW + 2 * DAY)}`,
    );
    expect(stat.getAttribute('href')).toBe('/explorer/trash');
    // Amber: some are leaving soon.
    expect(stat.querySelector('.text-amber-700')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Image Storage/ })).toBeNull();

    const card = await region('Trash');
    const rows = within(card).getAllByRole('link', { name: /left|clean-up/ });
    // The soonest first, each with its own days left, amber near the end.
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual([
      'Pricing v1, 1 day left',
      'Sprint 41, 2 days left',
      'Draft FAQ, 19 days left',
    ]);
    expect(card.querySelectorAll('[data-days-soon]')).toHaveLength(2);
    expect(within(card).getByText('3')).toBeTruthy();
    expect(
      within(card).getByText(
        `Kept for 30 days. The next ones go on ${DAY_MONTH.format(NOW + DAY)}, at the daily clean-up.`,
      ),
    ).toBeTruthy();
    fireEvent.click(rows[0]!);
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'trash' }, '/explorer/trash');
  });

  it('restores in place, as the Trash does: the row goes and the count drops at once', async () => {
    const onHome = vi.fn<HomeTelemetry>();
    const index = createFakeIndex({
      items: [
        makeItem(1, { title: 'Old Brief', trashedAt: NOW - DAY, purgeAt: NOW + 29 * DAY }),
        makeItem(2, { title: 'Old Map', trashedAt: NOW - 2 * DAY, purgeAt: NOW + 28 * DAY }),
        makeItem(3, { title: 'Live', updatedAt: NOW }),
      ],
    });
    renderDash({ kind: 'dashboard' }, index, { onHome });
    const card = await region('Trash');
    const restore = await within(card).findByRole('button', { name: 'Restore Old Brief' });
    restore.focus();
    fireEvent.click(restore);
    await waitFor(() => expect(index.count('restoreItem')).toBe(1));
    expect(index.calls.find((c) => c.method === 'restoreItem')?.args).toEqual(['item-1']);
    expect(await screen.findByText('“⁨Old Brief⁩” restored.')).toBeTruthy();
    await waitFor(() => expect(within(card).queryByText('Old Brief')).toBeNull());
    // The keyboard goes to the next row's Restore, not the page's body.
    expect(document.activeElement).toBe(
      within(card).getByRole('button', { name: 'Restore Old Map' }),
    );
    expect(await screen.findByRole('link', { name: /^Trash: 1,/ })).toBeTruthy();
    fireEvent.click(within(card).getByRole('link', { name: /^Old Map/ }));
    expect(onHome).toHaveBeenLastCalledWith('Selected', 'Dashboard.Trash');
  });

  it('says how long an empty Trash keeps things, and a failed read says so', async () => {
    renderDash({ kind: 'dashboard' }, filled());
    const card = await region('Trash');
    expect(await within(card).findByText('Trash is empty')).toBeTruthy();
    expect(
      within(card).getByText(
        'Deleted files wait here for 30 days, then they are removed for good.',
      ),
    ).toBeTruthy();
    // Nothing leads to the Trash while it holds nothing (its tab is hidden): the stat is plain and the card has no link.
    expect(screen.getByRole('group', { name: 'Trash: 0, Kept for 30 days' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Trash: / })).toBeNull();
    expect(within(card).queryByRole('link', { name: /Trash/ })).toBeNull();
    cleanup();
    const index = filled();
    index.fail.set('spaceDash', new Error('down') as never);
    renderDash({ kind: 'dashboard' }, index);
    expect(await screen.findByText('Couldn’t load this dashboard.')).toBeTruthy();
    expect(within(await region('Trash')).getByText('Couldn’t load the Trash.')).toBeTruthy();
    expect(
      within(await region('Shared by Link')).getByText('Couldn’t load share links.'),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Trash: / })).toBeNull();
  });
});

describe('Shared by Link on a space’s Dashboard (Work Tracker 1687)', () => {
  it('counts what is open by link, by each item’s most open link, the ones to look at first', async () => {
    const onHome = vi.fn<HomeTelemetry>();
    const items = Array.from({ length: 7 }, (_, i) =>
      makeItem(i + 1, { title: `Doc ${i + 1}`, teamId: 't1', updatedAt: NOW - i * MIN }),
    );
    const index = createFakeIndex({
      items,
      links: [
        { itemId: 'item-1', level: 'view' },
        { itemId: 'item-2', level: 'edit' },
        { itemId: 'item-3', level: 'view', public: true },
        { itemId: 'item-4', level: 'view', expiresAt: NOW + 3 * DAY },
        { itemId: 'item-5', level: 'participate' },
        { itemId: 'item-5', level: 'view' },
        { itemId: 'item-6', level: 'view' },
        { itemId: 'item-7', level: 'edit', expiresAt: NOW - DAY },
      ],
    });
    renderDash({ kind: 'team', id: 't1' }, index, {
      teamsHost: teamsHost(details('member')),
      onHome,
    });
    const card = await region('Shared by Link');
    expect(await within(card).findByText('6 files')).toBeTruthy();
    expect(
      within(card).getByRole('img', { name: 'Editor 1, Participant 1, Viewer 3, Public 1' }),
    ).toBeTruthy();
    const rows = within(card).getAllByRole('link');
    expect(rows.map((r) => r.getAttribute('aria-label'))).toEqual([
      'Doc 2, Editor link',
      'Doc 3, Public link',
      'Doc 4, Viewer link, expires in 3 days',
      'Doc 1, Viewer link',
      'Doc 5, Participant link',
    ]);
    expect(within(card).getByText('Expires in 3 days')).toBeTruthy();
    expect(rows[1]!.querySelector('[data-link-level]')?.getAttribute('data-link-level')).toBe(
      'public',
    );
    expect(rows[0]!.getAttribute('href')).toBe('/p/item-2');
    // The rest the read holds unfold in place.
    const more = within(card).getByRole('button', { name: '+1 more' });
    more.focus();
    fireEvent.click(more);
    const sixth = await within(card).findByRole('link', { name: 'Doc 6, Viewer link' });
    // The keyboard goes on to the first row it unfolded.
    expect(document.activeElement).toBe(sixth);
    expect(within(card).queryByRole('button', { name: /more/ })).toBeNull();
    fireEvent.click(rows[0]!);
    expect(onHome).toHaveBeenLastCalledWith('Selected', 'Dashboard.Links');
    // A team's Dashboard keeps its Trash beside its People.
    expect(await region('Trash')).toBeTruthy();
  });

  it('says when nothing is open by link, in My Work’s words', async () => {
    renderDash(
      { kind: 'dashboard' },
      createFakeIndex({ items: [makeItem(1, { updatedAt: NOW })] }),
    );
    const card = await region('Shared by Link');
    expect(await within(card).findByText('No share links')).toBeTruthy();
    expect(
      within(card).getByText('Only you can open your files, unless you share them.'),
    ).toBeTruthy();
  });
});
