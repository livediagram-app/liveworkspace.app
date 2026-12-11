// @vitest-environment jsdom
// The Walkthroughs list in Tools as Featured Latest (each canvas app's 012-collaboration/walkthroughs.md "In Tools";
// Work Tracker 1683): the newest drawn large with its marks, the rest as compact rows under Earlier, each led by its
// poster frame read only as it comes into view, else the cover, and the row menu as before.
import type { WalkthroughSummary } from '@liveworkspace/media/walkthrough';
import { configureWorkbench, resetWorkbenchForTests } from '@liveworkspace/workbench/bindings';
import { testBindings } from '@liveworkspace/workbench/lib/testing/bindings';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WalkthroughsPanel } from './ui/WalkthroughsTools';
import type { WalkthroughsMenu } from './useWalkthroughs';

const DAY = 86_400_000;
const at = Date.now();
const base: WalkthroughSummary = {
  id: 'w1',
  title: 'Checkout flow',
  author: 'Thomas McClean',
  durationMs: 134_000,
  mediaType: 'video/webm',
  mediaBytes: 10,
  camera: true,
  screen: true,
  shareCode: 'c'.repeat(22),
  poster: true,
  createdAt: at - 12 * 60_000,
  mine: true,
  canDelete: true,
};
const LIST: WalkthroughSummary[] = [
  base,
  {
    ...base,
    id: 'w2',
    title: 'Payments architecture',
    author: 'Ada Kowal',
    camera: false,
    shareCode: null,
    mine: false,
    createdAt: at - DAY,
    durationMs: 408_000,
  },
  {
    ...base,
    id: 'w3',
    title: 'Data model, first pass',
    author: 'Sam Okafor',
    camera: false,
    screen: false,
    shareCode: null,
    poster: false,
    mine: false,
    canDelete: false,
    createdAt: at - 5 * DAY,
  },
];

// The list's IntersectionObserver: nothing is in view until the test says.
class FakeObserver {
  static all: FakeObserver[] = [];
  targets: Element[] = [];
  callback: IntersectionObserverCallback;
  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    FakeObserver.all.push(this);
  }
  observe(el: Element) {
    this.targets.push(el);
  }
  disconnect() {
    this.targets = [];
  }
  static show() {
    for (const o of FakeObserver.all) {
      const entries = o.targets.map((target) => ({ target, isIntersecting: true }));
      if (entries.length) o.callback(entries as never, o as never);
    }
  }
}

const menu = (over: Partial<WalkthroughsMenu> = {}): WalkthroughsMenu => ({
  available: true,
  reading: false,
  list: LIST,
  canRecord: true,
  loading: null,
  record: vi.fn(),
  play: vi.fn(),
  remove: vi.fn(async () => true),
  rename: vi.fn(async () => true),
  share: vi.fn(async () => null),
  limits: null,
  limitStop: null,
  poster: vi.fn(async (id: string) => `blob:${id}`),
  ...over,
});

const posterOf = (row: Element) =>
  row.querySelector<HTMLElement>('[data-walkthrough-poster]')!.dataset.walkthroughPoster;

beforeEach(() => {
  FakeObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  configureWorkbench(testBindings({ track: vi.fn() }));
});
afterEach(() => {
  resetWorkbenchForTests();
  vi.unstubAllGlobals();
});

describe('the newest, drawn large', () => {
  it('leads with its poster, Newest, who is talking, its length, and its kind and link in words', () => {
    render(<WalkthroughsPanel walkthroughs={menu()} bare onClose={() => {}} />);
    const newest = document.querySelector<HTMLElement>('[data-walkthrough-row="featured"]')!;
    expect(newest.textContent).toContain('Newest');
    expect(newest.textContent).toContain('You');
    expect(newest.textContent).toContain('2:14');
    expect(newest.textContent).toContain('Checkout flow');
    expect(newest.textContent).toContain('12 mins ago');
    expect(newest.textContent).toContain('Camera');
    expect(newest.textContent).toContain('Public Link');
    // The initials of the name they recorded under, though the label says You.
    expect(newest.textContent).toContain('TM');
    expect(screen.getByRole('button', { name: 'Play Checkout flow' })).toBeTruthy();
  });

  it('says Screen for a screen recording without the camera, and plays from its title too', () => {
    const m = menu({ list: [{ ...base, camera: false, shareCode: null }] });
    const onClose = vi.fn();
    render(<WalkthroughsPanel walkthroughs={m} bare onClose={onClose} />);
    const newest = document.querySelector<HTMLElement>('[data-walkthrough-row="featured"]')!;
    expect(newest.textContent).toContain('Screen');
    expect(newest.textContent).not.toContain('Public Link');
    fireEvent.click(screen.getByText('Checkout flow'));
    expect(m.play).toHaveBeenCalledWith('w1');
    expect(onClose).toHaveBeenCalled();
    // Alone, it has no Earlier under it.
    expect(screen.queryByText('Earlier')).toBeNull();
  });

  it('shows Opening… and a spinner while it is fetched to play', () => {
    render(<WalkthroughsPanel walkthroughs={menu({ loading: 'w1' })} bare onClose={() => {}} />);
    const newest = document.querySelector<HTMLElement>('[data-walkthrough-row="featured"]')!;
    expect(newest.textContent).toContain('Opening…');
    expect(newest.querySelector('.animate-spin')).toBeTruthy();
  });
});

describe('the older ones, under Earlier', () => {
  it('counts them, with icon marks named for screen readers, who and when', () => {
    render(<WalkthroughsPanel walkthroughs={menu()} bare onClose={() => {}} />);
    const earlier = screen.getByRole('list', { name: /^Earlier/ });
    expect(screen.getByRole('heading', { name: /^Earlier\s*2$/ })).toBeTruthy();
    const rows = earlier.querySelectorAll('[data-walkthrough-row="row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.textContent).toContain('Ada Kowal · yesterday');
    expect(rows[1]!.textContent).toContain('Sam Okafor · 5 days ago');
    expect(screen.getByRole('img', { name: 'Replay' })).toBeTruthy();
    // The newest's camera and link are chips; the rows' marks are icons.
    expect(screen.queryByRole('img', { name: 'Camera on' })).toBeNull();
    expect(screen.queryByRole('img', { name: 'Public link on' })).toBeNull();
    // Only a row its viewer may change carries a ⋯.
    expect(screen.getByRole('button', { name: 'Menu for Payments architecture' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Menu for Data model, first pass' })).toBeNull();
  });

  it('marks a row with the camera on and its link on', () => {
    const list = [base, { ...LIST[1]!, camera: true, shareCode: 'd'.repeat(22) }];
    render(<WalkthroughsPanel walkthroughs={menu({ list })} bare onClose={() => {}} />);
    expect(screen.getByRole('img', { name: 'Camera on' }).getAttribute('title')).toBe('Camera on');
    expect(screen.getByRole('img', { name: 'Public link on' })).toBeTruthy();
  });

  it('plays a row, and dims one being deleted after asking', async () => {
    const m = menu();
    render(<WalkthroughsPanel walkthroughs={m} bare onClose={() => {}} />);
    fireEvent.click(screen.getByText('Payments architecture'));
    expect(m.play).toHaveBeenCalledWith('w2');
    let finish: (done: boolean) => void = () => undefined;
    m.remove = vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve)));
    fireEvent.click(screen.getByRole('button', { name: 'Menu for Payments architecture' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const row = screen.getByText('Payments architecture').closest('li')!;
    await waitFor(() => expect(row.className).toContain('opacity-50'));
    await act(async () => finish(true));
    await waitFor(() => expect(row.className).not.toContain('opacity-50'));
  });

  it('renames the newest and a row in place', async () => {
    const m = menu();
    render(<WalkthroughsPanel walkthroughs={m} bare onClose={() => {}} />);
    for (const [title, id] of [
      ['Checkout flow', 'w1'],
      ['Payments architecture', 'w2'],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: `Menu for ${title}` }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Rename' }));
      const field = await screen.findByRole('textbox', { name: 'Walkthrough name' });
      fireEvent.change(field, { target: { value: `${title} 2` } });
      fireEvent.keyDown(field, { key: 'Enter' });
      await waitFor(() => expect(m.rename).toHaveBeenCalledWith(id, `${title} 2`));
      await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    }
  });

  it('offers Share for a screen recording only', async () => {
    render(<WalkthroughsPanel walkthroughs={menu()} bare onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Menu for Checkout flow' }));
    expect(await screen.findByRole('menuitem', { name: 'Share' })).toBeTruthy();
  });
});

describe('as the design draws it', () => {
  it('marks a screen recording without the camera with a screen, and boxes the newest’s ⋯', () => {
    render(<WalkthroughsPanel walkthroughs={menu()} bare onClose={() => {}} />);
    // Payments architecture: a screen recording, no camera.
    const row = screen.getByText('Payments architecture').closest('li')!;
    expect(
      row.querySelector('[role="img"][aria-label="Screen recording"]')?.getAttribute('title'),
    ).toBe('Screen recording');
    // The replay has no screen mark.
    const replay = screen.getByText('Data model, first pass').closest('li')!;
    expect(replay.querySelector('[aria-label="Screen recording"]')).toBeNull();
    const boxed = screen.getByRole('button', { name: 'Menu for Checkout flow' });
    expect(boxed.className).toContain('ring-1');
    expect(boxed.className).toContain('!bg-slate-100');
    expect(
      screen.getByRole('button', { name: 'Menu for Payments architecture' }).className,
    ).not.toContain('ring-1');
  });

  it('draws the list’s skeleton, at its own sizes, while the list is first read', () => {
    render(
      <WalkthroughsPanel
        walkthroughs={menu({ reading: true, list: [] })}
        bare
        onClose={() => {}}
      />,
    );
    const skeleton = screen.getByRole('status', { name: 'Loading walkthroughs' });
    expect(skeleton.getAttribute('aria-busy')).toBe('true');
    expect(skeleton.textContent).toContain('Earlier');
    expect(screen.queryByText('No walkthroughs yet')).toBeNull();
  });
});

describe('poster frames', () => {
  it('reads each poster only once it comes into view, skeleton until it paints, then shows it', async () => {
    const m = menu();
    render(<WalkthroughsPanel walkthroughs={m} bare onClose={() => {}} />);
    const newest = document.querySelector('[data-walkthrough-row="featured"]')!;
    expect(m.poster).not.toHaveBeenCalled();
    expect(posterOf(newest)).toBe('loading');
    act(() => FakeObserver.show());
    await waitFor(() => expect(newest.querySelector('img')?.getAttribute('src')).toBe('blob:w1'));
    expect(m.poster).toHaveBeenCalledWith('w1');
    expect(m.poster).toHaveBeenCalledWith('w2');
    // The replay has no poster to read: its cover, with its recorder's initials.
    expect(m.poster).not.toHaveBeenCalledWith('w3');
    const replay = screen.getByText('Data model, first pass').closest('li')!;
    expect(posterOf(replay)).toBe('cover');
    expect(replay.textContent).toContain('SO');
    fireEvent.load(newest.querySelector('img')!);
    expect(posterOf(newest)).toBe('shown');
  });

  it('falls back to the cover when the poster is not there or will not load', async () => {
    const m = menu({ poster: vi.fn(async (id: string) => (id === 'w1' ? null : `blob:${id}`)) });
    render(<WalkthroughsPanel walkthroughs={m} bare onClose={() => {}} />);
    act(() => FakeObserver.show());
    const newest = document.querySelector('[data-walkthrough-row="featured"]')!;
    await waitFor(() => expect(posterOf(newest)).toBe('cover'));
    const row = screen.getByText('Payments architecture').closest('li')!;
    const img = await waitFor(() => {
      const found = row.querySelector('img');
      if (!found) throw new Error('no poster yet');
      return found;
    });
    fireEvent.error(img);
    expect(posterOf(row)).toBe('cover');
  });

  it('reads at once where the browser has no IntersectionObserver, and not after it is gone', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    let answer: (url: string | null) => void = () => undefined;
    const m = menu({
      list: [base],
      poster: vi.fn(() => new Promise<string | null>((resolve) => (answer = resolve))),
    });
    const { unmount } = render(<WalkthroughsPanel walkthroughs={m} bare onClose={() => {}} />);
    expect(m.poster).toHaveBeenCalledWith('w1');
    unmount();
    await act(async () => answer('blob:late'));
    expect(document.querySelector('img')).toBeNull();
  });

  it('ignores an observer call with nothing in view', () => {
    const m = menu({ list: [base] });
    render(<WalkthroughsPanel walkthroughs={m} bare onClose={() => {}} />);
    const o = FakeObserver.all[0]!;
    act(() => o.callback([{ isIntersecting: false } as never], o as never));
    expect(m.poster).not.toHaveBeenCalled();
  });
});
