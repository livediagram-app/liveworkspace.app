import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OwnerView } from '@liveworkspace/subscription';
import { setProForTests } from '@liveworkspace/subscription-ui/testing';
import type { UploadQueue, UploadRow } from './queue';
import { UploadsPanel } from './UploadsPanel';

const upgrade = { openUpgrade: vi.fn(), openAskAdmin: vi.fn() };
let owner: Partial<OwnerView> | null = null;
vi.mock('@liveworkspace/subscription-ui', async (real) => ({
  ...(await real<object>()),
  useUpgrade: () => upgrade,
}));
vi.mock('@liveworkspace/subscription-ui/provider', () => ({ useOwnerView: () => owner }));

const MB = 1024 * 1024;
const row = (name: string, over: Partial<UploadRow> = {}): UploadRow => ({
  id: name,
  name,
  size: 4 * MB,
  group: 'other',
  place: { teamId: 't1', folderId: 'f1', name: 'Site Photos' },
  state: 'sending',
  sent: MB,
  renamed: false,
  why: null,
  retry: false,
  picture: null,
  owner: null,
  item: null,
  ...over,
});

function queueOf(first: UploadRow[]) {
  const listeners = new Set<() => void>();
  const of = (rows: UploadRow[]) => ({
    rows,
    active: rows.some((r) => r.state === 'sending' || r.state === 'waiting'),
  });
  let now = of(first);
  const queue = {
    add: vi.fn(),
    stop: vi.fn(),
    retry: vi.fn(),
    clear: vi.fn(() => show([])),
    snapshot: () => now,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
  };
  const show = (rows: UploadRow[]) => {
    now = of(rows);
    listeners.forEach((l) => l());
  };
  return { queue: queue as unknown as UploadQueue & typeof queue, show };
}
const open = (rows: UploadRow[], onManageFiles?: (t: string | null) => void) => {
  const made = queueOf(rows);
  render(<UploadsPanel queue={made.queue} onManageFiles={onManageFiles} />);
  return made;
};
const panel = () => document.querySelector('[data-uploads]')?.getAttribute('data-uploads') ?? null;
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const phone = (on: boolean) =>
  vi.stubGlobal('matchMedia', () => ({
    matches: on,
    addEventListener() {},
    removeEventListener() {},
  }));

beforeEach(() => {
  owner = null;
  vi.clearAllMocks();
  phone(false);
});
afterEach(() => {
  setProForTests(false);
  vi.unstubAllGlobals();
});

describe('the uploads panel', () => {
  it('is nothing with no file', () => {
    open([]);
    expect(panel()).toBeNull();
  });

  it('shows each file, how far all of them are, and stops one', () => {
    const { queue } = open([
      row('a.jpg', { picture: 'blob:1', group: 'image' }),
      row('b.pdf', { state: 'waiting', sent: 0 }),
      row('c.pdf', { state: 'done', sent: 4 * MB, renamed: true }),
    ]);
    expect(panel()).toBe('corner');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('41');
    expect(screen.getByText('1 of 4 MB')).toBeTruthy();
    expect(screen.getByText('Waiting')).toBeTruthy();
    expect(screen.getByText('Renamed, as that name was taken')).toBeTruthy();
    press('Stop b.pdf');
    expect(queue.stop).toHaveBeenCalledWith('b.pdf');
  });

  it('is made smaller, and comes back by hand or when something goes wrong', () => {
    const { show } = open([row('a.jpg')]);
    press('Make Smaller');
    expect(panel()).toBe('small');
    press('Show Uploads');
    expect(panel()).toBe('corner');
    press('Make Smaller');
    act(() =>
      show([row('a.jpg', { state: 'failed', why: 'The connection dropped', retry: true })]),
    );
    expect(panel()).toBe('corner');
  });

  it('tries a file again only where that could work', () => {
    const { queue } = open([
      row('a.jpg', { state: 'failed', why: 'The connection dropped', retry: true }),
      row('b.mov', { state: 'too_large', why: '212 MB. Files can be up to 50 MB.' }),
    ]);
    expect(screen.getAllByRole('button', { name: /^Try Again/ })).toHaveLength(1);
    press('Try Again: a.jpg');
    expect(queue.retry).toHaveBeenCalledWith('a.jpg');
  });

  it('asks before closing stops what is on its way, and closes at once after', () => {
    const { queue, show } = open([row('a.jpg')]);
    press('Close');
    expect(screen.getByRole('group', { name: 'Stop This Upload?' })).toBeTruthy();
    press('Keep Going');
    expect(screen.queryByRole('group')).toBeNull();
    expect(queue.clear).not.toHaveBeenCalled();
    press('Close');
    press('Stop Uploads');
    expect(queue.clear).toHaveBeenCalledTimes(1);
    act(() => show([row('a.jpg', { state: 'done' })]));
    press('Close');
    expect(queue.clear).toHaveBeenCalledTimes(2);
  });

  it('puts the question away when the last one lands first', () => {
    const { show } = open([row('a.jpg'), row('b.jpg')]);
    press('Close');
    expect(screen.getByRole('group', { name: 'Stop These Uploads?' })).toBeTruthy();
    act(() => show([row('a.jpg', { state: 'done' }), row('b.jpg', { state: 'done' })]));
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('warns before the page is left, only while files are on their way', () => {
    const leave = () => {
      const e = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    const { show } = open([row('a.jpg')]);
    expect(leave()).toBe(true);
    act(() => show([row('a.jpg', { state: 'done' })]));
    expect(leave()).toBe(false);
  });

  it('says politely that they started and how they ended, never each step', () => {
    const { show } = open([row('a.jpg')]);
    const said = () => screen.getByRole('status').textContent;
    const first = said();
    expect(first).toContain('Uploading 1 File');
    act(() => show([row('a.jpg', { sent: 2 * MB })]));
    expect(said()).toBe(first);
    act(() => show([row('a.jpg', { state: 'done' })]));
    expect(said()).toContain('1 File Added');
  });

  it('is a sheet on a phone, which a press on the page makes small', () => {
    phone(true);
    open([row('a.jpg')]);
    expect(panel()).toBe('sheet');
    fireEvent.click(document.querySelector('[data-uploads-scrim]')!);
    expect(panel()).toBe('small');
  });
});

describe('a full File Storage', () => {
  const full = [row('a.jpg', { state: 'full', why: '4 MB. No room left.', owner: 't:t1' })];
  const buttons = () =>
    within(screen.getByRole('group', { name: 'File Storage Is Full' }))
      .getAllByRole('button')
      .map((b) => b.textContent);

  it('offers the files alone while there is no Pro', () => {
    setProForTests(false);
    owner = { action: 'upgrade', limits: { imageStorageBytes: 1 } as never };
    const manage = vi.fn();
    open(full, manage);
    expect(buttons()).toEqual(['Manage Files']);
    press('Manage Files');
    expect(manage).toHaveBeenCalledWith('t1');
    expect(panel()).toBe('corner');
  });

  it('leaves a phone’s page clear for the files it leads to', () => {
    phone(true);
    open(full, vi.fn());
    press('Manage Files');
    expect(panel()).toBe('small');
  });

  it('offers Pro to somebody who can take it', () => {
    setProForTests(true);
    owner = { action: 'upgrade', limits: { imageStorageBytes: 1 } as never };
    open(full, vi.fn());
    expect(buttons()).toEqual(['Upgrade to Pro', 'Manage Files']);
    press('Upgrade to Pro');
    expect(upgrade.openUpgrade).toHaveBeenCalledWith({ owner: 't:t1', limit: 'imageStorageBytes' });
  });

  it('sends a member to an admin, and offers nothing it cannot do', () => {
    setProForTests(true);
    owner = { action: 'ask_admin' };
    open(full);
    expect(buttons()).toEqual(['Ask an Admin']);
    press('Ask an Admin');
    expect(upgrade.openAskAdmin).toHaveBeenCalled();
  });
});
