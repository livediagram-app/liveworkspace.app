// @vitest-environment jsdom

// Connect File on a space's start screen (liveworkspace/docs/specs/004-index/connected-tabs.md "Connecting", Work
// Tracker 1842): it opens Connect File's wizard, livehuddle's one way in (no Connect a File on its tab bar yet), offered
// only where connecting can work; the empty start tab gives way to the connected tab, unless it is the only one.
import { act, cleanup, renderHook } from '@testing-library/react';
import { isValidElement, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectFileDialogProps } from '@liveworkspace/workbench/components/connect/ConnectFileDialog';

const { state } = vi.hoisted(() => ({
  state: { ctx: null as Record<string, unknown> | null, offline: false },
}));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => state.ctx,
}));
vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({
  useIsOfflineDocument: () => state.offline,
}));

import { useConnectStart } from './useConnectStart';

const connectedTabs = {
  connected: new Map(),
  grant: vi.fn(),
  addConnectedTab: vi.fn().mockResolvedValue(undefined),
  showConnected: vi.fn(),
  goTo: vi.fn(),
};

const editor = (over: Record<string, unknown> = {}) => ({
  accountUserId: 'user-1',
  documentId: 'space-1',
  documentName: 'Team Room',
  isStructureReadOnly: false,
  embedMode: false,
  sessionShareCode: null,
  connectedTabs,
  activeTab: { id: 't2' },
  tabs: [{ id: 't1' }, { id: 't2' }],
  ...over,
});

beforeEach(() => {
  state.ctx = editor();
  state.offline = false;
  connectedTabs.addConnectedTab.mockClear();
});
afterEach(cleanup);

const opened = () => {
  const { result } = renderHook(() => useConnectStart());
  expect(result.current!.dialog).toBeNull();
  act(() => result.current!.open());
  return result.current!.dialog as ReactElement<ConnectFileDialogProps>;
};

describe('Connect File on the start screen', () => {
  it('opens the wizard for the space, giving way to the empty start tab', () => {
    const dialog = opened();
    expect(isValidElement(dialog)).toBe(true);
    expect(dialog.props).toMatchObject({
      hostId: 'space-1',
      hostKind: 'space',
      hostApp: 'livehuddle',
      hostTitle: 'Team Room',
      hostManaged: true,
    });
    expect(dialog.props.newTabId()).toMatch(/^[0-9a-f-]{36}$/);
    const assign = vi.fn();
    vi.stubGlobal('location', { origin: 'https://example.test', assign });
    dialog.props.onOpenExplorer!();
    expect(assign).toHaveBeenCalledWith('https://example.test/explorer');
    vi.unstubAllGlobals();
    void dialog.props.addTab({ name: 'x' } as never, 'n');
    expect(connectedTabs.addConnectedTab).toHaveBeenCalledWith({ name: 'x' }, 'n', 't2');
  });

  it('adds beside the only tab, and asks both ways only of who manages the space', () => {
    state.ctx = editor({ tabs: [{ id: 't2' }], sessionShareCode: 'abc', documentName: null });
    const dialog = opened();
    expect(dialog.props.hostManaged).toBe(false);
    expect(dialog.props.hostTitle).toBeUndefined();
    void dialog.props.addTab({ name: 'x' } as never, 'n');
    expect(connectedTabs.addConnectedTab).toHaveBeenLastCalledWith({ name: 'x' }, 'n');
  });

  it.each([
    ['a Participant (the tabs read-only)', { isStructureReadOnly: true }],
    ['a guest', { accountUserId: null }],
    ['a space not yet saved', { documentId: null }],
    ['an embed', { embedMode: true }],
  ])('is not offered to %s', (_who, over) => {
    state.ctx = editor(over);
    expect(renderHook(() => useConnectStart()).result.current).toBeUndefined();
  });

  it('is not offered on an Offline space, or outside the editor', () => {
    state.offline = true;
    expect(renderHook(() => useConnectStart()).result.current).toBeUndefined();
    state.offline = false;
    state.ctx = null;
    expect(renderHook(() => useConnectStart()).result.current).toBeUndefined();
  });
});
