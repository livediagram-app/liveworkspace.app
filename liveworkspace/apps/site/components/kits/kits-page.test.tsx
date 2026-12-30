// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IndexError, KITS, type KitRun, type KitStartInput } from '@liveworkspace/index-client';
import { KitsPage } from './KitsPage';
import { lastOfOdd } from './KitRunCard';

// Start a Project in every state (liveworkspace/docs/specs/010-site/site.md "Start a Project"): the kits as a radio
// group, the setup and its role, signed out, a run ready, partly made with Retry and Remove Files, nothing made,
// and a refused run.
let session: { state: 'checking' | 'out' | 'in' } = { state: 'in' };
vi.mock('@/lib/session', () => ({ useSession: () => session }));
vi.mock('@/components/Header', () => ({ Header: () => <header /> }));
vi.mock('@/components/Footer', () => ({ Footer: () => <footer /> }));
// Who the page reads the telemetry choice for.
const consent = vi.hoisted(() => vi.fn());
vi.mock('@/lib/explorer/settings', () => ({ useTelemetryConsent: consent }));
// The run's telemetry steps, in order.
const steps: [string, string][] = [];
const track = (action: string, kit: string) => void steps.push([action, kit]);

// Every test opens on Set It Up for the first kit, as a link to it would, unless it says otherwise.
const openAt = (search: string) => window.history.replaceState(null, '', `/kits${search}`);
beforeEach(() => openAt('?kit=software-project'));

afterEach(() => {
  cleanup();
  session = { state: 'in' };
  steps.length = 0;
  consent.mockReset();
});

const software = KITS[0]!;
const runOf = (made: (string | null)[], connections = { made: 12, failed: 0 }): KitRun => ({
  folderId: 'F1',
  parts: software.parts.map((p, i) => ({ slot: p.slot, app: p.app, itemId: made[i] ?? null })),
  connections,
  complete: made.every(Boolean) && connections.failed === 0,
});

function draw(answers: (KitRun | Error)[] = []) {
  const queue = [...answers];
  const next = async () => {
    const a = queue.shift();
    if (a instanceof Error) throw a;
    return a!;
  };
  const client = {
    startKit: vi.fn((_input: KitStartInput) => next()),
    removeKit: vi.fn(async () => {
      const a = queue.shift();
      if (a instanceof Error) throw a;
    }),
  };
  render(<KitsPage client={client} track={track} />);
  return client;
}

const create = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: /Create/ }));
  });
};

describe('the wizard', () => {
  it('opens on Choose a Kit, and a card opens its Set It Up, Back returning', async () => {
    openAt('');
    draw();
    expect(screen.getByRole('heading', { name: 'Start a Project' })).toBeTruthy();
    expect(
      screen.getByText(
        'Create a whole project in one go, choose a kit and liveworkspace will create a file in each relevant app, all connected together.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('form', { name: 'Set up your project' })).toBeNull();
    const cards = within(screen.getByRole('list', { name: 'Kits' })).getAllByRole('button');
    expect(cards).toHaveLength(KITS.length);
    expect(cards[0]!.textContent).toContain(
      'Plan in liveplanner, Architecture in livediagram, Design Doc in livedocuments, Team Space in livehuddle',
    );
    expect(cards[0]!.textContent).toContain('4 files');
    fireEvent.click(cards[3]!);
    expect(window.location.search).toBe('?kit=website-build');
    const heading = screen.getByRole('heading', { name: 'Set It Up' });
    expect(document.activeElement).toBe(heading);
    expect(screen.getByText('Website Build')).toBeTruthy();
    const current = document.querySelector('[aria-current="step"]')!;
    expect(current.textContent).toContain('Set It Up');
    // Back to Kits is the browser's Back, which the page follows.
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {
      openAt('');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Back to Kits' })));
    expect(back).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Start a Project' })).toBeTruthy();
    back.mockRestore();
  });

  it('opens a link to a kit straight on Set It Up, and an unknown kit on the gallery', () => {
    draw();
    const setup = screen.getByRole('form', { name: 'Set up your project' });
    expect(within(setup).getByText('4 files, 12 connections')).toBeTruthy();
    cleanup();
    openAt('?kit=nope');
    draw();
    expect(screen.getByRole('heading', { name: 'Start a Project' })).toBeTruthy();
  });
});

describe('the search', () => {
  const cards = () => screen.queryAllByRole('button').filter((b) => b.hasAttribute('data-kit'));
  const field = () => screen.getByRole('textbox', { name: 'Search Kits' });

  it('matches every word against a kit’s words and apps, marking them, with the query in the address', () => {
    openAt('');
    draw();
    fireEvent.change(field(), { target: { value: 'livesites' } });
    const sites = KITS.filter((k) => k.parts.some((p) => p.app === 'livesites'));
    expect(cards().map((c) => c.dataset.kit)).toEqual(sites.map((k) => k.id));
    expect(window.location.search).toBe('?q=livesites');
    fireEvent.change(field(), { target: { value: 'launch keynote' } });
    expect(cards().map((c) => c.dataset.kit)).toEqual(['product-launch']);
    expect(cards()[0]!.querySelector('mark')?.textContent?.toLowerCase()).toBe('launch');
  });

  it('narrows by category, counting what the search leaves', () => {
    openAt('');
    draw();
    const chip = screen.getByRole('radio', { name: /Learning & Careers/ });
    fireEvent.click(chip);
    expect(cards().map((c) => c.dataset.kit)).toEqual(['job-search', 'course', 'study-project']);
    fireEvent.change(field(), { target: { value: 'slides' } });
    expect(cards().map((c) => c.dataset.kit)).toEqual(['course']);
    expect(chip.textContent).toContain('1');
  });

  it('says so when nothing matches, offering Clear Search and Start Blank', () => {
    openAt('?q=zebra');
    draw();
    expect(screen.getByText('No kits match “zebra”.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Start Blank' })).toBeTruthy();
    const empty = document.querySelector<HTMLElement>('[data-kit-empty]')!;
    fireEvent.click(within(empty).getByRole('button', { name: 'Clear Search' }));
    expect(cards()).toHaveLength(KITS.length);
  });

  it('takes / and Cmd+K to the field, Down to the first card, and Enter opens it', () => {
    openAt('');
    draw();
    fireEvent.keyDown(window, { key: '/' });
    expect(document.activeElement).toBe(field());
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(document.activeElement).toBe(field());
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(cards()[0]);
    fireEvent.change(field(), { target: { value: 'hiring' } });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(window.location.search).toBe('?kit=hiring');
  });
});

describe('the pieces', () => {
  it('lists every piece by app with a switch, all on, and makes only those left on', async () => {
    openAt('?kit=product-launch');
    const launch = KITS.find((k) => k.id === 'product-launch')!;
    const client = draw([
      {
        folderId: 'F1',
        parts: launch.parts
          .filter((p) => p.slot !== 'keynote')
          .map((p) => ({ slot: p.slot, app: p.app, itemId: p.slot })),
        connections: { made: 12, failed: 0 },
        complete: true,
      },
    ]);
    const pieces = within(screen.getByRole('group', { name: 'Pieces' })).getAllByRole('switch');
    expect(pieces).toHaveLength(launch.parts.length);
    for (const s of pieces) expect(s.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText('Shows Launch Keynote as a slideshow')).toBeTruthy();
    const keynote = pieces.find((s) => s.textContent?.includes('Launch Keynote'))!;
    fireEvent.click(keynote);
    expect(keynote.getAttribute('aria-checked')).toBe('false');
    // The Site no longer shows it, and the files line counts what is left.
    expect(screen.queryByText('Shows Launch Keynote as a slideshow')).toBeNull();
    expect(screen.getByText('4 files, 12 connections')).toBeTruthy();
    await create();
    expect(client.startKit).toHaveBeenCalledWith({
      kit: 'product-launch',
      level: 'edit',
      name: 'Product Launch',
      pieces: ['plan', 'roadmap', 'space', 'site'],
    });
  });

  it('waits with the reason when every piece is off', () => {
    const client = draw();
    for (const s of within(screen.getByRole('group', { name: 'Pieces' })).getAllByRole('switch'))
      fireEvent.click(s);
    const button = screen.getByRole<HTMLButtonElement>('button', { name: /Create/ });
    expect(button.disabled).toBe(true);
    expect(screen.getByText('Turn on at least one piece.')).toBeTruthy();
    fireEvent.submit(button.closest('form')!);
    expect(client.startKit).not.toHaveBeenCalled();
  });
});

describe('the setup', () => {
  it('starts on Editor, saying what the role shares and what livehuddle gives instead', () => {
    draw();
    const role = screen.getByRole('radiogroup', { name: 'Role the connections give' });
    expect(within(role).getByRole('radio', { name: 'Editor' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(
      screen.getByText('Anyone who can open one of these files can edit the others.'),
    ).toBeTruthy();
    fireEvent.click(within(role).getByRole('radio', { name: 'Viewer' }));
    expect(
      screen.getByText('livehuddle has no Viewer role, so Team Space opens to Participants.'),
    ).toBeTruthy();
  });

  it('asks a signed-out visitor to sign in, and waits while the session is checked', () => {
    session = { state: 'out' };
    const client = draw();
    const link = screen.getByRole('link', { name: 'Sign In to Create' });
    expect(link.getAttribute('href')).toContain(encodeURIComponent('/kits'));
    cleanup();
    session = { state: 'checking' };
    draw();
    const button = screen.getByRole<HTMLButtonElement>('button', { name: /Create/ });
    expect(button.disabled).toBe(true);
    fireEvent.submit(button.closest('form')!);
    expect(client.startKit).not.toHaveBeenCalled();
  });
});

describe('the run’s grid at every count', () => {
  it('spans only the last tile of an odd count, so two across leaves no lone half tile', () => {
    const spans = (n: number) => Array.from({ length: n }, (_, i) => lastOfOdd(i, n));
    expect(spans(1)).toEqual([true]);
    expect(spans(2)).toEqual([false, false]);
    expect(spans(3)).toEqual([false, false, true]);
    expect(spans(4)).toEqual([false, false, false, false]);
    expect(spans(5)).toEqual([false, false, false, false, true]);
  });
});

describe('a run', () => {
  it('makes the project with the name and role chosen, then opens its folder or starts another', async () => {
    const client = draw([runOf(['a', 'b', 'c', 'd'])]);
    fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: ' Apollo ' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Participant' }));
    await create();
    expect(client.startKit).toHaveBeenCalledWith({
      kit: 'software-project',
      level: 'participate',
      name: 'Apollo',
    });
    expect(screen.getByRole('heading', { name: 'Your project is ready.' })).toBeTruthy();
    expect(screen.getByText('12 connections, Participant')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open Apollo Plan' }).getAttribute('href')).toContain(
      '/a',
    );
    expect(screen.getByRole('link', { name: 'Open Folder' }).getAttribute('href')).toBe(
      '/explorer/folder?id=F1',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start Another' }));
    expect(screen.getByRole('heading', { name: 'Start a Project' })).toBeTruthy();
    fireEvent.click(
      screen.getAllByRole('button').find((b) => b.dataset.kit === 'software-project')!,
    );
    expect(screen.getByLabelText<HTMLInputElement>('Project Name').value).toBe('');
  });

  it('names the project after the kit when left empty, and spins while it works', async () => {
    let finish: (run: KitRun) => void = () => {};
    const client = {
      startKit: vi.fn((_input: KitStartInput) => new Promise<KitRun>((r) => (finish = r))),
      removeKit: vi.fn(),
    };
    render(<KitsPage client={client} />);
    await create();
    expect(client.startKit.mock.calls[0]![0].name).toBe(software.title);
    expect(screen.getByRole('heading', { name: `Creating ${software.title}…` })).toBeTruthy();
    expect(screen.getByText('Connecting 4 files…')).toBeTruthy();
    // Every tile keeps Open's place while it spins, so nothing moves as the parts arrive.
    const tiles = () => Array.from(document.querySelectorAll<HTMLElement>('[data-kit-tile]'));
    expect(tiles()).toHaveLength(4);
    for (const tile of tiles()) {
      expect(tile.className).toContain('min-h-16');
      expect(tile.querySelector('[aria-hidden].invisible')?.textContent).toBe('Open');
    }
    expect(screen.queryByRole('link', { name: /^Open / })).toBeNull();
    await act(async () => finish(runOf(['a', 'b', 'c', 'd'])));
    expect(screen.getByRole('heading', { name: 'Your project is ready.' })).toBeTruthy();
    for (const tile of tiles()) {
      expect(tile.className).toContain('min-h-16');
      expect(tile.querySelector('.invisible')).toBeNull();
    }
    expect(await screen.findByRole('link', { name: `Open ${software.title} Plan` })).toBeTruthy();
  });

  it('lays the tiles two across, never four, and names each kind and app', async () => {
    const website = KITS.find((k) => k.id === 'website-build')!;
    const client = {
      startKit: vi.fn(async () => ({
        folderId: 'F2',
        parts: website.parts.map((p) => ({ slot: p.slot, app: p.app, itemId: p.slot })),
        connections: { made: 12, failed: 0 },
        complete: true,
      })),
      removeKit: vi.fn(),
    };
    openAt('?kit=website-build');
    render(<KitsPage client={client} />);
    fireEvent.change(screen.getByLabelText('Project Name'), {
      target: { value: 'Northwind Customer Portal Redesign' },
    });
    await create();
    await screen.findByRole('heading', { name: 'Your project is ready.' });
    const tiles = Array.from(document.querySelectorAll<HTMLElement>('[data-kit-tile]'));
    expect(tiles).toHaveLength(4);
    const grid = tiles[0]!.parentElement!;
    // One shrinkable column on a phone: an implicit track grows to the tiles' content and runs past the card.
    expect(grid.className).toContain('grid-cols-1');
    expect(grid.className).toContain('sm:grid-cols-2');
    expect(grid.className).not.toMatch(/lg:grid-cols/);
    // An even kit fills its rows: no tile spans one.
    expect(tiles.map((t) => t.className.includes('sm:col-span-full'))).toEqual([
      false,
      false,
      false,
      false,
    ]);
    expect(within(tiles[0]!).getByText('Plan in liveplanner')).toBeTruthy();
    expect(within(tiles[1]!).getByText('Design in livedesign')).toBeTruthy();
    expect(within(tiles[2]!).getByText('Site in livesites')).toBeTruthy();
    // The part's own name leads the tile, whole, wrapping to two lines before any ellipsis; the project's name is in
    // each Open's label rather than crowding the part's.
    const name = within(tiles[0]!).getByText('Build Board');
    expect(name.className).toContain('line-clamp-2');
    expect(tiles[0]!.textContent).not.toContain('Northwind');
    expect(
      within(tiles[0]!).getByRole('link', {
        name: 'Open Northwind Customer Portal Redesign Build Board',
      }),
    ).toBeTruthy();
    // The kind line wraps rather than cut off on a tablet; Open is narrower there.
    const kind = within(tiles[3]!).getByText('Document in livedocuments');
    expect(kind.className).not.toContain('truncate');
    expect(within(tiles[0]!).getByRole('link', { name: /^Open / }).className).toContain(
      'max-lg:px-3',
    );
  });

  it('offers Retry when partly made, which sends the folder and what was made', async () => {
    const client = draw([
      runOf(['a', 'b', 'c', null], { made: 6, failed: 0 }),
      runOf(['a', 'b', 'c', 'd'], { made: 6, failed: 0 }),
    ]);
    await create();
    expect(
      screen.getByRole('heading', { name: 'Some of your project couldn’t be made.' }),
    ).toBeTruthy();
    expect(screen.getByText('Couldn’t be made in livehuddle')).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });
    expect(client.startKit.mock.calls[1]![0]).toMatchObject({
      folderId: 'F1',
      made: { plan: 'a', architecture: 'b', 'design-doc': 'c' },
    });
    expect(screen.getByRole('heading', { name: 'Your project is ready.' })).toBeTruthy();
  });

  it('says how much a failed run made beside a status disc', async () => {
    draw([runOf(['a', 'b', 'c', null], { made: 6, failed: 0 })]);
    await create();
    expect(
      screen.getByText('3 of 4 files made in “Software Project”. Retry makes only what’s missing.'),
    ).toBeTruthy();
    expect(document.querySelector('[data-kit-status]')).not.toBeNull();
  });

  it('asks once in a quiet panel, naming the files, with Cancel beside a primary Delete', async () => {
    draw([runOf(['a', 'b', 'c', null], { made: 6, failed: 0 })]);
    await create();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Files' }));
    const panel = await screen.findByRole('group', { name: 'Delete the 3 files this made?' });
    // Focus lands on the question, never on Delete, so Enter presses nothing.
    expect(document.activeElement).toBe(
      within(panel).getByRole('heading', { name: 'Delete the 3 files this made?' }),
    );
    expect(panel.getAttribute('aria-describedby')).toBeTruthy();
    expect(panel.textContent).toContain(
      'Plan, Architecture and Design Doc go for good, with their 6 connections. This can’t be undone.',
    );
    const files = within(panel).getByRole('list', { name: 'Files to delete' });
    expect(
      within(files)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Plan', 'Architecture', 'Design Doc']);
    const buttons = within(panel).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Cancel', 'Delete 3 Files']);
    // Delete is the site's filled primary, not red.
    expect(buttons[1]!.className).toContain('bg-slate-900');
    expect(buttons[1]!.className).not.toMatch(/rose|red/);
    expect(panel.className).not.toMatch(/\b(bg|border)-(red|rose)-/);
  });

  it('cancels with Cancel or Escape, putting focus back on Remove Files', async () => {
    const client = draw([runOf(['a', null, null, null], { made: 0, failed: 0 })]);
    await create();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Files' }));
    const heading = await screen.findByRole('heading', { name: 'Delete the file this made?' });
    fireEvent.keyDown(heading, { key: 'Enter' });
    fireEvent.keyDown(heading, { key: 'Escape' });
    const remove = await screen.findByRole('button', { name: 'Remove Files' });
    expect(document.activeElement).toBe(remove);
    fireEvent.click(remove);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(document.activeElement).toBe(
      await screen.findByRole('button', { name: 'Remove Files' }),
    );
    expect(client.removeKit).not.toHaveBeenCalled();
  });

  it('shows the deletion working, then brings the setup back and says what went', async () => {
    const client = draw([runOf(['a', 'b', 'c', null], { made: 6, failed: 0 })]);
    let finish = () => {};
    client.removeKit.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    await create();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Files' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete 3 Files' }));
    const busy = await screen.findByRole('button', { name: 'Deleting…' });
    expect(busy.getAttribute('aria-busy')).toBe('true');
    expect(busy.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled).toBe(true);
    expect(screen.getByRole('heading', { name: 'Deleting the 3 files…' })).toBeTruthy();
    expect(screen.getAllByText('Deleting…', { selector: 'span' })).toHaveLength(4);
    expect(document.querySelector('[data-kit-busy-bar]')).not.toBeNull();
    // A second press and Escape do nothing while it works.
    fireEvent.click(busy);
    fireEvent.keyDown(busy, { key: 'Escape' });
    expect(client.removeKit).toHaveBeenCalledTimes(1);
    expect(client.removeKit).toHaveBeenCalledWith({
      folderId: 'F1',
      made: { plan: 'a', architecture: 'b', 'design-doc': 'c' },
    });
    await act(async () => finish());
    expect(await screen.findByRole('button', { name: /Create/ })).toBeTruthy();
    expect(await screen.findByText('Deleted the 3 files from “Software Project”.')).toBeTruthy();
  });

  it('says why a removal was refused in the panel, with both buttons back', async () => {
    draw([runOf(['a', null, null, null], { made: 0, failed: 0 }), new IndexError(500, 'x')]);
    await create();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Files' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete File' }));
    });
    const panel = await screen.findByRole('group', { name: 'Delete the file this made?' });
    expect(within(panel).getByRole('alert').textContent).toBe(
      'Couldn’t delete those files. Try again in a moment.',
    );
    expect(within(panel).getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled).toBe(
      false,
    );
    expect(
      within(panel).getByRole('button', { name: 'Delete File' }).getAttribute('aria-disabled'),
    ).toBeNull();
    // Cancel clears the reason with the panel.
    fireEvent.click(within(panel).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('offers Try Again alone when nothing was made', async () => {
    draw([runOf([null, null, null, null], { made: 0, failed: 0 })]);
    await create();
    expect(screen.getByRole('heading', { name: 'Couldn’t start your project.' })).toBeTruthy();
    expect(
      screen.getByText('None of the 4 files could be made. Try Again starts afresh.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove Files' })).toBeNull();
  });

  it('takes back the empty folder of a run that made nothing, and Try Again starts afresh', async () => {
    const client = draw([
      runOf([null, null, null, null], { made: 0, failed: 0 }),
      undefined as unknown as KitRun,
      runOf(['a', 'b', 'c', 'd']),
    ]);
    await create();
    expect(client.removeKit).toHaveBeenCalledWith({ folderId: 'F1', made: {} });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    });
    expect(client.startKit.mock.calls[1]![0]).not.toHaveProperty('folderId');
  });

  it('keeps the setup with the reason when the run is refused, and a refused Retry keeps the run', async () => {
    draw([new TypeError('offline')]);
    await create();
    expect(screen.getByRole('alert').textContent).toBe(
      'Couldn’t reach liveworkspace. Check your connection and try again.',
    );
    cleanup();
    draw([runOf(['a', null, null, null], { made: 0, failed: 0 }), new IndexError(503, 'x')]);
    await create();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });
    expect(screen.getByRole('alert').textContent).toBe(
      'Couldn’t create your project. Try again in a moment.',
    );
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});

describe('the run’s telemetry and limit', () => {
  it('reads the telemetry choice for whoever the page is for', () => {
    draw();
    expect(consent).toHaveBeenLastCalledWith('livediagram.app', 'account');
    cleanup();
    session = { state: 'out' };
    draw();
    expect(consent).toHaveBeenLastCalledWith('livediagram.app', 'guest');
    cleanup();
    session = { state: 'checking' };
    draw();
    expect(consent).toHaveBeenLastCalledWith('livediagram.app', null);
  });

  it('counts a start, a retry, a completion and a removal, by kit', async () => {
    draw([runOf(['a', 'b', 'c', null], { made: 6, failed: 0 }), runOf(['a', 'b', 'c', 'd'])]);
    await create();
    expect(steps).toEqual([['Started', 'software-project']]);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });
    expect(steps).toEqual([
      ['Started', 'software-project'],
      ['Retried', 'software-project'],
      ['Completed', 'software-project'],
    ]);
    cleanup();
    steps.length = 0;
    draw([runOf(['a', null, null, null], { made: 0, failed: 0 }), runOf([])]);
    await create();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Files' }));
    const del = await screen.findByRole('button', { name: 'Delete File' });
    await act(async () => {
      fireEvent.click(del);
    });
    expect(steps).toEqual([
      ['Started', 'software-project'],
      ['Removed', 'software-project'],
    ]);
  });

  it('counts nothing more for a refused run, and says when too many were started', async () => {
    draw([new IndexError(429, 'rate_limited')]);
    await create();
    expect(steps).toEqual([['Started', 'software-project']]);
    expect(screen.getByRole('alert').textContent).toBe(
      'You’ve started a lot of projects in the last minute. Wait a minute, then try again.',
    );
  });
});
