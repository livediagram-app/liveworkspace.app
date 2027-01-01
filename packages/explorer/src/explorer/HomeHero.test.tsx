import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IndexError, LIST_LIMIT_MAX } from '@liveworkspace/index-client';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { heroGreeting, kindWords } from '../words';
import { Explorer, type ExplorerProps } from './Explorer';
import { heroPills, spacesView } from './HomeHero';
import { HERO_LAST_KEY } from './explorer-prefs';

// Home's hero (ported from liveplanner's HomeHero tests): the greeting is the page's heading, the pills count
// what the Explorer reads and open their views, New sits inside the large field, the host's art and words
// show, and the close hides the banner (the host's setting, or this browser's).

function renderHome(
  index: ReturnType<typeof createFakeIndex>,
  over: Partial<ExplorerProps> = {},
  view: ExplorerView = { kind: 'home' },
) {
  const onNavigate = vi.fn();
  const onCreate = vi.fn();
  const utils = render(
    <Explorer
      app="liveplanner"
      client={index.client}
      view={view}
      onNavigate={onNavigate}
      itemHref={(item) => `/open/${item.id}`}
      onCreate={onCreate}
      viewerId="user_me"
      {...over}
    />,
  );
  return { ...utils, onNavigate, onCreate };
}

// My Work's count is asked as `mine` beside Most Used and Recent's read (data/homeReads.ts), or alone as a page of My Work.
const countCalls = (index: ReturnType<typeof createFakeIndex>) =>
  index.calls.filter((c) => {
    const q = c.args[0] as { view?: string; mine?: number };
    return c.method === 'listItems' && (q.mine !== undefined || q.view === 'all');
  });

describe('heroGreeting', () => {
  it('says good morning from 5 to 11, good afternoon from 12 to 17, good evening otherwise', () => {
    expect(heroGreeting(4)).toBe('Good evening,');
    expect(heroGreeting(5)).toBe('Good morning,');
    expect(heroGreeting(11)).toBe('Good morning,');
    expect(heroGreeting(12)).toBe('Good afternoon,');
    expect(heroGreeting(17)).toBe('Good afternoon,');
    expect(heroGreeting(18)).toBe('Good evening,');
    expect(heroGreeting(0)).toBe('Good evening,');
  });
});

describe('heroPills', () => {
  const plan = kindWords('liveplanner');
  it('counts every space in the app’s words and says how the Inbox stands', () => {
    expect(heroPills({ items: { count: 1, more: false }, inbox: 0 }, plan)).toMatchObject([
      { id: 'items', label: '1 plan', tone: 'emerald', view: { kind: 'all' } },
      { id: 'inbox', label: 'Inbox is clear', tone: 'sky', view: { kind: 'inbox' } },
    ]);
    expect(
      heroPills({ items: { count: 9, more: false }, inbox: 3 }, plan).map((p) => p.label),
    ).toEqual(['9 plans', '3 open in your Inbox']);
    expect(heroPills({ items: { count: 0, more: false }, inbox: 1 }, plan)[0]!.label).toBe(
      '0 plans',
    );
  });

  it('opens My Work for someone in no team, and Search narrowed to every space for someone in teams', () => {
    expect(spacesView([])).toEqual({ kind: 'all' });
    expect(spacesView([{ id: 'a' }, { id: 'b' }])).toEqual({
      kind: 'search',
      q: 'space:mine,team:a,team:b',
    });
    expect(
      heroPills({ items: { count: 4, more: false }, inbox: undefined }, plan, [{ id: 'a' }])[0]!
        .view,
    ).toEqual({ kind: 'search', q: 'space:mine,team:a' });
  });

  it('says a full page is more, rather than paging on to count', () => {
    expect(heroPills({ items: { count: 200, more: true }, inbox: undefined }, plan)[0]!.label).toBe(
      '200+ plans',
    );
  });

  it('draws a pill only once its count is known', () => {
    expect(heroPills({ items: undefined, inbox: undefined }, plan)).toEqual([]);
    expect(heroPills({ items: undefined, inbox: 0 }, plan).map((p) => p.id)).toEqual(['inbox']);
  });
});

// One app chosen in the header's Which apps (its `?apps=`): the hero is that app's; several or All, liveworkspace's
// (one-explorer.md "One Explorer, on liveworkspace.app", owner 2026-12-12).
const chooseApp = (app: string) => window.history.replaceState(null, '', `/?apps=${app}`);

describe('Home’s hero', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('greets the reader in a level-one heading that names the band', async () => {
    chooseApp('liveplanner');
    renderHome(createFakeIndex());
    const heading = await screen.findByRole('heading', {
      level: 1,
      name: /^Good (morning|afternoon|evening), what are you planning today\?$/,
    });
    expect(screen.getByRole('region', { name: heading.textContent })).toBeTruthy();
    expect(
      screen.getByText('Jump back into what you use most, or start something new.'),
    ).toBeTruthy();
  });

  it('takes the host’s own words', async () => {
    renderHome(createFakeIndex(), {
      heroWords: { question: 'what shall we map?', lead: 'Your maps, close at hand.' },
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: /what shall we map\?$/ }),
    ).toBeTruthy();
    expect(screen.getByText('Your maps, close at hand.')).toBeTruthy();
  });

  it('counts My Work and the Inbox in pills that open their views', async () => {
    const index = createFakeIndex({
      items: [makeItem(1), makeItem(2), makeItem(3, { teamId: 'team-1' })],
    });
    index.inbox.threads.push({
      app: 'liveplanner',
      itemId: 'item-1',
      itemTitle: 'Item 1',
      tabId: 't',
      threadId: 'th1',
      elementId: null,
      elementLabel: null,
      excerpt: 'Hi',
      resolved: false,
      teamId: null,
      updatedAt: 1,
      lastAuthorId: 'user_you',
    } as never);
    const { onNavigate } = renderHome(index, { teams: [{ id: 'team-1', name: 'Design' }] });
    // Every space: My Work's and the team's, each once; it opens Search narrowed to those spaces.
    const mine = await screen.findByRole('link', { name: '3 files' });
    const spaces = { kind: 'search', q: 'space:mine,team:team-1' };
    fireEvent.click(mine);
    expect(onNavigate).toHaveBeenLastCalledWith(spaces, mine.getAttribute('href'));
    fireEvent.click(screen.getByRole('link', { name: '1 open in your Inbox' }));
    expect(onNavigate).toHaveBeenLastCalledWith({ kind: 'inbox' }, '/explorer/inbox');
    // No request of its own: the count, up to a page, rides on Most Used and Recent's read, across every app.
    expect(countCalls(index)).toHaveLength(1);
    expect(countCalls(index)[0]!.args[0]).toMatchObject({
      view: 'recent',
      used: 12,
      dash: true,
      mine: LIST_LIMIT_MAX,
    });
    expect(index.count('listItems')).toBe(1);
  });

  it('in no app counts files, asks no one app’s question, and New asks which app', async () => {
    const index = createFakeIndex({
      items: [makeItem(1), makeItem(2, { app: 'livediagram', kind: 'canvas' })],
    });
    const { onCreate } = renderHome(index, {
      inApp: false,
      newApps: ['livediagram', 'liveplanner'],
    });
    expect(await screen.findByRole('link', { name: '2 files' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'what are you working on today?',
    );
    const newButton = screen.getByRole('button', { name: 'New' });
    expect(newButton.getAttribute('aria-haspopup')).toBe('menu');
    fireEvent.click(newButton);
    fireEvent.click(screen.getByRole('menuitem', { name: /New Canvas/ }));
    expect(onCreate).toHaveBeenCalledWith({ folderId: null, teamId: null }, 'livediagram');
  });

  it('hands on livehuddle’s Start a Meeting, not a plain New, in the app and in no app', async () => {
    const at = { folderId: null, teamId: null };
    const start = async (over: Partial<ExplorerProps>) => {
      const { onCreate, unmount } = renderHome(createFakeIndex({ items: [makeItem(1)] }), over);
      const hero = await waitFor(() => {
        const el = document.querySelector<HTMLElement>('[data-home-hero]');
        expect(el).toBeTruthy();
        return el!;
      });
      fireEvent.click(within(hero).getByRole('button', { name: 'New' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Start a Meeting' }));
      const asked = onCreate.mock.calls;
      unmount();
      return asked;
    };
    expect(await start({ app: 'livehuddle' })).toEqual([[at, undefined, 'meeting']]);
    expect(
      await start({ app: 'livehuddle', inApp: false, newApps: ['livediagram', 'livehuddle'] }),
    ).toEqual([[at, 'livehuddle', 'meeting']]);
  });

  it('counts what this browser keeps beside My Work, its trashed ones not', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    const kept = (n: number, trashedAt: number | null = null) => ({
      id: `local-${n}`,
      title: `Local ${n}`,
      createdAt: n,
      updatedAt: n,
      lastOpenedAt: n,
      trashedAt,
    });
    renderHome(index, {
      thisBrowser: {
        items: [kept(1), kept(2), kept(3, 9)],
        itemHref: (item) => `/project/${item.id}`,
        helpHref: '/help/offline/',
      },
    });
    expect(await screen.findByRole('link', { name: '3 files' })).toBeTruthy();
  });

  it('draws no pill while its count is unknown, and none for a count that failed', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    index.hold.add('listItems');
    index.hold.add('inbox');
    renderHome(index);
    await screen.findByRole('heading', { level: 1 });
    expect(document.querySelectorAll('[data-hero-pill]')).toHaveLength(0);
    index.fail.set('listItems', new IndexError(500, 'unknown'));
    act(() => index.release());
    await waitFor(() => expect(document.querySelector('[data-hero-pill="inbox"]')).toBeTruthy());
    expect(document.querySelector('[data-hero-pill="items"]')).toBeNull();
  });

  it('puts New inside the large search box', async () => {
    const { onCreate } = renderHome(createFakeIndex(), { onOpenSearch: vi.fn() });
    const field = await screen.findByRole('textbox', { name: 'Search your work' });
    expect(field.dataset.searchField).toBe('hero');
    const box = field.parentElement!;
    fireEvent.click(within(box).getByRole('button', { name: 'New Plan' }));
    expect(onCreate).toHaveBeenCalledWith({ folderId: null, teamId: null });
  });

  // Work Tracker 1617: the Board tile opens Start Planning on Boards, making nothing until a pick.
  it('shows what the app makes, each kind opening its start on its category through the host', async () => {
    chooseApp('liveplanner');
    renderHome(createFakeIndex(), {
      startHref: (app, query) => `https://${app}.test/new?${query}`,
    });
    const set = await screen.findByRole('region', { name: 'What you can make' });
    expect(within(set).getByRole('link', { name: 'New Board' }).getAttribute('href')).toBe(
      'https://liveplanner.test/new?category=boards',
    );
    expect(set.closest('[data-home-hero]')).toBeTruthy();
  });

  it('shows the same set on a first run', async () => {
    chooseApp('liveplanner');
    renderHome(createFakeIndex(), {
      welcome: {
        manifest: {
          name: 'liveplanner',
          pillFree: 'Free',
          blanks: [],
          popular: [],
          fan: [],
          startBlankHref: '/new?start=blank',
          allTemplatesHref: '/new',
          searchHref: (q) => `/new?q=${q}`,
        },
        signedIn: false,
      },
    });
    await screen.findByRole('heading', { name: 'Start Blank' });
    const set = screen.getByRole('region', { name: 'What you can make' });
    expect(
      [...set.querySelectorAll('[data-work-kind]')].map((t) => t.getAttribute('data-work-kind')),
    ).toEqual(['board', 'sheet', 'form', 'dashboard']);
  });

  // Work Tracker 1831: the tiles follow the apps ticked in Which apps, the moment the list is ticked.
  it('shows only the ticked apps’ best blank options, changing as the picker does', async () => {
    renderHome(createFakeIndex(), {
      startHref: (app, query) => `https://${app}.test/new?${query}`,
    });
    const set = await screen.findByRole('region', { name: 'What you can make' });
    const kinds = () =>
      [...set.querySelectorAll('[data-work-kind]')].map((t) => t.getAttribute('data-work-kind'));
    // All Apps: one per app, as before.
    expect(kinds()).toHaveLength(8);
    fireEvent.click(screen.getByRole('button', { name: /^Which apps:/ }));
    fireEvent.click(await screen.findByRole('checkbox', { name: 'livediagram' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'livedocuments' }));
    await waitFor(() =>
      expect(kinds()).toEqual(['flowchart', 'whiteboard', 'article', 'slide-deck']),
    );
    expect(within(set).getByRole('link', { name: 'New Whiteboard in livediagram' })).toBeTruthy();
    // Down to liveknowledge alone: its one, and three from other apps, said on the heading's row.
    fireEvent.click(screen.getByRole('checkbox', { name: 'livediagram' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'livedocuments' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'liveknowledge' }));
    await waitFor(() => expect(kinds()[0]).toBe('company-knowledgebase'));
    expect(kinds()).toHaveLength(4);
    expect(within(set).getByText('+3 from other apps')).toBeTruthy();
  });

  it.each([
    ['liveplanner', 'lanes'],
    ['livediagram', 'blueprint'],
    ['livedocuments', 'typesetter'],
    ['livedesign', 'shapes'],
    ['livehuddle', 'huddle'],
    ['liveknowledge', 'tree'],
    ['livesites', 'columns'],
    ['livepeople', 'timeline'],
  ] as const)(
    'draws %s’s own backdrop behind the band, with that app chosen',
    async (app, backdrop) => {
      chooseApp(app);
      renderHome(createFakeIndex(), { app });
      const heading = await screen.findByRole('heading', { level: 1 });
      const layer = await waitFor(() => {
        const found = document.querySelector(`[data-home-hero] [data-hero-backdrop="${backdrop}"]`);
        expect(found).toBeTruthy();
        return found;
      });
      expect(layer?.getAttribute('aria-hidden')).toBe('true');
      // Only the Typesetter sets the heading in serif.
      expect(heading.className.includes('font-serif')).toBe(backdrop === 'typesetter');
    },
  );

  it('shows liveworkspace’s hero on All Apps and with several apps chosen, whichever app it came from', async () => {
    renderHome(createFakeIndex(), { app: 'livedocuments' });
    await screen.findByRole('heading', { level: 1 });
    expect(document.querySelector('[data-hero-backdrop]')?.getAttribute('data-hero-backdrop')).toBe(
      'dots',
    );
    cleanup();
    window.history.replaceState(null, '', '/?apps=livedocuments,liveplanner');
    renderHome(createFakeIndex(), { app: 'livedocuments' });
    await screen.findByRole('heading', { level: 1 });
    expect(document.querySelector('[data-hero-backdrop]')?.getAttribute('data-hero-backdrop')).toBe(
      'dots',
    );
  });

  it('keeps the dots in no app, whichever app is its fallback', async () => {
    renderHome(createFakeIndex(), { app: 'livedocuments', inApp: false });
    const heading = await screen.findByRole('heading', { level: 1 });
    expect(document.querySelector('[data-hero-backdrop]')?.getAttribute('data-hero-backdrop')).toBe(
      'dots',
    );
    expect(heading.className).not.toContain('font-serif');
  });

  it('pairs Help with a close wherever it draws them, and the close hides the banner', async () => {
    const onHideHero = vi.fn();
    const index = createFakeIndex();
    renderHome(index, {
      helpHref: (v) => `/help/${v.kind}`,
      onHideHero,
      onOpenSearch: vi.fn(),
    });
    const closes = await screen.findAllByRole('button', { name: 'Hide Home Banner' });
    const helps = screen.getAllByRole('link', { name: 'Help' });
    expect(closes).toHaveLength(helps.length);
    expect(helps[0]!.getAttribute('href')).toBe('/help/home');
    fireEvent.click(closes[0]!);
    expect(onHideHero).toHaveBeenCalledTimes(1);
    // Uncontrolled, this browser remembers it, and Home takes its ordinary header and the bar's field.
    await waitFor(() => expect(document.querySelector('[data-home-hero]')).toBeNull());
    expect(localStorage.getItem('liveworkspace:explorer-hero-hidden:liveplanner')).toBe('1');
    expect(screen.getByRole('heading', { level: 1, name: 'Home' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Search your work' }).dataset.searchField).toBe(
      'bar',
    );
  });

  it('stays away, and asks for no count, when the host says it is hidden', async () => {
    const index = createFakeIndex({ items: [makeItem(1)] });
    renderHome(index, { heroHidden: true });
    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeTruthy();
    expect(document.querySelector('[data-home-hero]')).toBeNull();
    expect(countCalls(index)).toHaveLength(0);
  });

  it('is only on Home, and other views ask for no count', async () => {
    const index = createFakeIndex();
    renderHome(index, {}, { kind: 'recent' });
    await screen.findByRole('heading', { level: 1, name: 'Recent' });
    expect(document.querySelector('[data-home-hero]')).toBeNull();
    expect(countCalls(index)).toHaveLength(0);
  });
});

// Work Tracker 1833: a hidden hero showed for a frame on load, then folded away, while the host read its setting.
describe('Home’s hero, hidden, on the first paint', () => {
  afterEach(() => {
    localStorage.clear();
    cleanup();
  });

  // Every hero the page ever drew, from before the first render: a frame of it counts.
  function watchHero() {
    const seen: Element[] = [];
    const observer = new MutationObserver((records) => {
      for (const r of records)
        for (const node of r.addedNodes)
          if (node instanceof Element) {
            if (node.matches('[data-home-hero-fold]')) seen.push(node);
            seen.push(...node.querySelectorAll('[data-home-hero-fold]'));
          }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return {
      seen: () => {
        for (const r of observer.takeRecords())
          for (const node of r.addedNodes)
            if (node instanceof Element && node.querySelector('[data-home-hero-fold]'))
              seen.push(node);
        observer.disconnect();
        return seen;
      },
    };
  }

  it('never draws the hero while the host still reads a setting this browser last saw hidden', async () => {
    localStorage.setItem(HERO_LAST_KEY('liveplanner', 'user_me'), '1');
    const watch = watchHero();
    const { rerender } = renderHome(createFakeIndex());
    // The first render, before any effect or read: no hero, Home's own header.
    expect(document.querySelector('[data-home-hero-fold]')).toBeNull();
    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeTruthy();
    // The host's setting arrives, hidden: still nothing to fold.
    rerender(
      <Explorer
        app="liveplanner"
        client={createFakeIndex().client}
        view={{ kind: 'home' }}
        onNavigate={vi.fn()}
        itemHref={(item) => `/open/${item.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden
      />,
    );
    expect(watch.seen()).toEqual([]);
  });

  it('shows the hero at once when this browser last saw it shown, or has never seen the setting', async () => {
    localStorage.setItem(HERO_LAST_KEY('liveplanner', 'user_me'), '0');
    // Hidden by a guest in this browser before: the account's own last word wins.
    localStorage.setItem('liveworkspace:explorer-hero-hidden:liveplanner', '1');
    renderHome(createFakeIndex());
    expect(document.querySelector('[data-home-hero-fold="open"]')).toBeTruthy();
    cleanup();
    localStorage.clear();
    renderHome(createFakeIndex());
    expect(document.querySelector('[data-home-hero-fold="open"]')).toBeTruthy();
  });

  it('keeps the host’s word for the next load, per app and person', () => {
    const view = renderHome(createFakeIndex(), { heroHidden: true });
    expect(localStorage.getItem(HERO_LAST_KEY('liveplanner', 'user_me'))).toBe('1');
    view.rerender(
      <Explorer
        app="liveplanner"
        client={createFakeIndex().client}
        view={{ kind: 'home' }}
        onNavigate={vi.fn()}
        itemHref={(item) => `/open/${item.id}`}
        onCreate={vi.fn()}
        viewerId="user_me"
        heroHidden={false}
      />,
    );
    expect(localStorage.getItem(HERO_LAST_KEY('liveplanner', 'user_me'))).toBe('0');
    expect(localStorage.getItem(HERO_LAST_KEY('liveplanner', 'user_other'))).toBeNull();
  });

  it('hides at once on its close while the host still reads its setting', async () => {
    localStorage.setItem(HERO_LAST_KEY('liveplanner', 'user_me'), '0');
    const onHideHero = vi.fn();
    renderHome(createFakeIndex(), { onHideHero });
    const [close] = await screen.findAllByRole('button', { name: 'Hide Home Banner' });
    fireEvent.click(close!);
    expect(onHideHero).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(document.querySelector('[data-home-hero]')).toBeNull());
  });
});
