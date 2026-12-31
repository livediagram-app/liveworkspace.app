// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRIVE_SLOW_STEP_MS } from '@/lib/drive/progress';
import { DriveOpenPage } from './DriveOpenPage';

// /drive/open's wait screens (liveworkspace/docs/specs/005-drive/drive.md "The wait screens"): Opening (read, then
// open in its app) and Importing (read, make the copy, open the copy), each slow after 8 s and failing in place.
const session = vi.hoisted(() => ({ state: 'in' as 'in' | 'out' | 'checking' }));
vi.mock('@/lib/session', async (actual) => ({
  ...(await actual<typeof import('@/lib/session')>()),
  useSession: () =>
    session.state === 'in'
      ? { state: 'in', name: 'Ada', fullName: 'Ada Lovelace', colour: null, picture: null }
      : { state: session.state },
}));
vi.mock('@/lib/explorer/page-app', async (actual) => ({
  ...(await actual<typeof import('@/lib/explorer/page-app')>()),
  workspaceOrigin: () => 'https://lw.test',
}));
const open = vi.hoisted(() => vi.fn());
const importFile = vi.hoisted(() => vi.fn());
vi.mock('@/lib/drive/client', async (actual) => ({
  ...(await actual<typeof import('@/lib/drive/client')>()),
  driveClient: { open, importFile },
}));

const EXPLORER = 'https://lw.test/explorer';
let root: Root;
let host: HTMLDivElement;
let assign: ReturnType<typeof vi.fn>;
let replace: ReturnType<typeof vi.fn>;

beforeEach(() => {
  session.state = 'in';
  open.mockReset();
  importFile.mockReset();
  assign = vi.fn();
  replace = vi.fn();
  const real = window.location;
  const live = Object.create(null) as Location;
  for (const key of ['href', 'origin', 'host', 'pathname', 'search', 'hash'] as const)
    Object.defineProperty(live, key, { get: () => real[key] });
  Object.defineProperty(live, 'assign', { get: () => assign });
  Object.defineProperty(live, 'replace', { get: () => replace });
  vi.spyOn(window, 'location', 'get').mockReturnValue(live);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  vi.useRealTimers();
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

async function openFile() {
  const driveState = JSON.stringify({ ids: ['f1'], action: 'open', userId: 'u1' });
  window.history.replaceState(null, '', `/drive/open?state=${encodeURIComponent(driveState)}`);
  await act(async () => root.render(<DriveOpenPage />));
  await act(async () => {});
}

const checklist = () =>
  [...document.querySelectorAll('li[data-step-state]')].map(
    (li) =>
      `${li.querySelector('[data-step-name]')?.getAttribute('data-step-name')}: ${li.getAttribute('data-step-state')}`,
  );
const screen = () => document.querySelector('[data-drive-page]');
const control = (name: string) =>
  [...document.querySelectorAll('a, button')].find((el) => el.textContent === name);
const offerImport = () =>
  open.mockResolvedValueOnce({
    ok: true,
    data: { action: 'import', app: 'liveplanner', name: 'Q3 Launch Plan', reason: 'shared' },
  });

describe('DriveOpenPage, Opening', () => {
  it('reads the file first, its app not yet named', async () => {
    open.mockReturnValueOnce(new Promise(() => {}));
    await openFile();
    expect(open).toHaveBeenCalledWith('f1');
    expect(screen()?.getAttribute('data-drive-page')).toBe('wait-open');
    expect(checklist()).toEqual([
      'Read the file from Google Drive: now',
      'Open it in its app: next',
    ]);
    expect(document.querySelector('h1')?.textContent).toBe('Opening from Google Drive');
  });

  it('ticks the read and names the app as it opens the item there', async () => {
    open.mockResolvedValueOnce({
      ok: true,
      data: { action: 'open', app: 'liveplanner', itemId: 'p1', url: 'https://planner.test/p1' },
    });
    await openFile();
    expect(replace).toHaveBeenCalledWith('https://planner.test/p1');
    expect(document.querySelector('h1')?.textContent).toBe('Opening in liveplanner');
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toBe(
      'Taking you to the plan in liveplanner.',
    );
    expect(checklist()).toEqual([
      'Read the file from Google Drive: done',
      'Opening it in liveplanner: leaving',
    ]);
    expect(screen()?.getAttribute('data-drive-status')).toBe('done');
  });

  it('says a slow read after 8 s, with Go to Explorer', async () => {
    vi.useFakeTimers();
    open.mockReturnValueOnce(new Promise(() => {}));
    await openFile();
    await act(async () => vi.advanceTimersByTime(DRIVE_SLOW_STEP_MS));
    expect(checklist()[0]).toBe('Read the file from Google Drive: slow');
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toContain(
      'taking longer than usual',
    );
    expect(control('Go to Explorer')?.getAttribute('href')).toBe(EXPLORER);
  });

  it('marks the read failed, with Try again and Go to Explorer', async () => {
    open.mockResolvedValueOnce({ ok: false, status: 502, error: 'failed' });
    await openFile();
    expect(checklist()[0]).toBe('Read the file from Google Drive: fail');
    expect(document.querySelector('h1')?.textContent).toBe('This file couldn’t be opened just now');
    expect(control('Try again')).toBeDefined();
    expect(control('Go to Explorer')).toBeDefined();
  });

  it('says when no sync of theirs reaches it, with the way to My Work’s card', async () => {
    open.mockResolvedValueOnce({ ok: false, status: 409, error: 'not_connected' });
    await openFile();
    expect(screen()?.getAttribute('data-drive-page')).toBe('no-sync');
    expect(control('Open Google Drive Sync')?.getAttribute('href')).toBe(
      'https://lw.test/explorer/people?at=drive',
    );
  });
});

describe('DriveOpenPage, Importing', () => {
  it('makes the copy with the read already done, naming the file and its app', async () => {
    offerImport();
    importFile.mockReturnValueOnce(new Promise(() => {}));
    await openFile();
    expect(screen()?.getAttribute('data-drive-page')).toBe('import');
    await act(async () => (control('Import as a copy') as HTMLButtonElement).click());
    expect(importFile).toHaveBeenCalledWith('f1');
    expect(screen()?.getAttribute('data-drive-page')).toBe('wait-import');
    expect(document.querySelector('h1')?.textContent).toBe('Importing Q3 Launch Plan');
    expect(checklist()).toEqual([
      'Read the file from Google Drive: done',
      'Make a copy in liveplanner: now',
      'Open the copy: next',
    ]);
  });

  it('says a slow copy after 8 s truthfully: it carries on if they leave', async () => {
    vi.useFakeTimers();
    offerImport();
    importFile.mockReturnValueOnce(new Promise(() => {}));
    await openFile();
    await act(async () => (control('Import as a copy') as HTMLButtonElement).click());
    await act(async () => vi.advanceTimersByTime(DRIVE_SLOW_STEP_MS));
    expect(checklist()[1]).toBe('Make a copy in liveplanner: slow');
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toContain(
      'It keeps copying if you leave',
    );
    expect(control('Go to Explorer')?.getAttribute('href')).toBe(EXPLORER);
  });

  it('opens the copy once it is made', async () => {
    offerImport();
    importFile.mockResolvedValueOnce({ ok: true, data: { url: 'https://planner.test/p2' } });
    await openFile();
    await act(async () => (control('Import as a copy') as HTMLButtonElement).click());
    expect(assign).toHaveBeenCalledWith('https://planner.test/p2');
    expect(document.querySelector('h1')?.textContent).toBe('Copy made');
    expect(checklist()).toEqual([
      'Read the file from Google Drive: done',
      'Make a copy in liveplanner: done',
      'Opening the copy: leaving',
    ]);
  });

  it('marks the copy failed and says why', async () => {
    offerImport();
    importFile.mockResolvedValueOnce({ ok: false, status: 413, error: 'file_too_large' });
    await openFile();
    await act(async () => (control('Import as a copy') as HTMLButtonElement).click());
    expect(checklist()[1]).toBe('Make a copy in liveplanner: fail');
    expect(document.querySelector('h1')?.textContent).toBe('The copy couldn’t be made');
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toContain(
      '32 MB',
    );
    expect(control('Go to Explorer')?.getAttribute('href')).toBe(EXPLORER);
  });
});

describe('DriveOpenPage, the message cards', () => {
  it('asks someone signed out to sign in first', async () => {
    session.state = 'out';
    await openFile();
    expect(screen()?.getAttribute('data-drive-page')).toBe('sign-in');
    expect(open).not.toHaveBeenCalled();
  });

  it('says a file that isn’t ours can’t be opened', async () => {
    open.mockResolvedValueOnce({ ok: true, data: { action: 'not_ours' } });
    await openFile();
    expect(screen()?.getAttribute('data-drive-page')).toBe('not-ours');
  });

  it('says an address with no Drive file can’t be opened, asking nothing', async () => {
    window.history.replaceState(null, '', '/drive/open');
    await act(async () => root.render(<DriveOpenPage />));
    expect(screen()?.getAttribute('data-drive-page')).toBe('not-ours');
    expect(open).not.toHaveBeenCalled();
  });
});
