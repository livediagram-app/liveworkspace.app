// @vitest-environment jsdom
// docs/specs/020-import-export/README.md "Photo and model files": the files land before the tab changes.
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tabToJsonText, type Tab } from '@livedesign/design';
import { useTabImport } from './useTabImport';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const files = vi.hoisted(() => ({ store: vi.fn() }));
vi.mock('@/lib/tab-files', async (orig) => ({
  ...(await orig<typeof import('@/lib/tab-files')>()),
  storeTabFiles: files.store,
}));
const pick = vi.hoisted(() => vi.fn());
vi.mock('@/lib/import-tab', async (orig) => ({
  ...(await orig<typeof import('@/lib/import-tab')>()),
  pickTabFile: pick,
}));

const tab: Tab = { id: 'dest', name: 'Tab 1', elements: [] };
const text = tabToJsonText({ id: 'src', name: 'Shoot', elements: [] });
const scope = { ownerId: 'p', designId: 'd', shareCode: null };

const commitTabs = vi.fn();
const mount = () =>
  renderHook(() =>
    useTabImport({
      tabs: [tab],
      activeId: tab.id,
      commitTabs,
      setSelectedId: vi.fn(),
      setEditingId: vi.fn(),
      setFormatSourceId: vi.fn(),
      setImportError: vi.fn(),
      requestFit: vi.fn(),
      blobScope: scope,
    }),
  ).result.current;

beforeEach(() => {
  commitTabs.mockReset();
  files.store.mockReset();
});

describe('importing a tab with files', () => {
  it('changes nothing when they cannot be stored', async () => {
    files.store.mockResolvedValue({ ok: false, error: 'full' });
    expect(await mount().importTextIntoActiveTab('json', text)).toEqual({
      status: 'error',
      error: 'full',
    });
    expect(commitTabs).not.toHaveBeenCalled();
  });

  it('stores them for the tab it lands on, and reports any found nowhere', async () => {
    files.store.mockResolvedValue({ ok: true, missing: 2 });
    const out = await mount().importTextIntoActiveTab('json', text);
    expect(files.store.mock.calls[0]!.slice(2)).toEqual(['dest', scope]);
    expect(commitTabs).toHaveBeenCalledOnce();
    expect(out).toMatchObject({
      status: 'done',
      failures: [{ message: expect.stringContaining('2 files') }],
    });
  });

  it('refuses a file too big to read', async () => {
    pick.mockResolvedValue({ name: 'a.json', text: '', tooBig: true });
    expect(await mount().importIntoActiveTab('json')).toMatchObject({
      status: 'error',
      error: expect.stringContaining('300 MB'),
    });
  });
});
