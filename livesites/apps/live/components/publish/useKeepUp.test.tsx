// @vitest-environment jsdom
// docs/specs/040-publishing/publishing.md "An open editor keeps up": the rules' list and the connected sources, which
// a publish by a rule changes beside the status.
import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { insertSection, type SectionSource, type Site } from '@livesites/design/site';
import { blankSite, buildSection } from '@livesites/templates/site';
import { useAutomations } from '@liveworkspace/automations-ui/use-automations';
import { rulesWorld } from '../shortcuts/shortcut-testing';
import { liveStatus } from './publish-testing';

const read = vi.fn<(owner: string, ref: { itemId: string }) => Promise<unknown>>();
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@/lib/api/connected', () => ({
  connectedApi: { read: (owner: string, ref: { itemId: string }) => read(owner, ref) },
  connectedPictureUrl: async () => null,
  ConnectedError: class extends Error {},
}));
let site: Site | null = null;
vi.mock('../site/useSite', () => ({ useSite: () => ({ site }) }));

const connected = await import('../site/connected/connected-store');
const { acceptStatus, bindPublishSite, resetPublishStore } = await import('./publish-store');
const { emitPublishChanged } = await import('./publish-signal');
const { useKeepUp } = await import('./useKeepUp');

const DOCS: SectionSource = { kind: 'docs', app: 'liveknowledge', itemId: 'kb1', name: 'Help' };
const content = (version: string) => ({ kind: 'docs' as const, version, name: 'Help', pages: [] });
const build = (id: string) => ({
  id,
  at: 1,
  by: null,
  kind: 'publish' as const,
  ofBuild: null,
  pages: 1,
  bytes: 1,
  kept: true,
  speed: [],
});

beforeEach(() => {
  resetPublishStore();
  connected.resetConnectedForTests();
  read.mockReset();
  bindPublishSite('site-1', { ownerId: 'user-1', shareCode: null });
});
afterEach(cleanup);

describe('the connected sources', () => {
  it('are read again when a build this editor did not have goes live newer than its own read', async () => {
    const section = { ...buildSection('docs.connected'), source: DOCS };
    const blank = blankSite('Harbour');
    site = insertSection(blank, blank.pages[0]!.id, section);
    connected.setConnectedOwner('user-1');
    connected.primeConnected(DOCS, content('v1'));
    const status = (id: string, version: string) =>
      liveStatus({ changes: 0, liveBuild: build(id), connected: { [section.id]: version } });
    renderHook(() => useKeepUp());
    act(() => acceptStatus('site-1', status('b1', 'v1')));
    expect(read).not.toHaveBeenCalled();
    read.mockResolvedValue(content('v2'));
    // A rule published v2, which this editor has not read: not one more change to publish.
    await act(async () => acceptStatus('site-1', status('b2', 'v2')));
    expect(read).toHaveBeenCalledOnce();
    expect(connected.connectedChanges(site, { [section.id]: 'v2' })).toBe(0);
    // The same build again reads nothing.
    await act(async () => acceptStatus('site-1', status('b2', 'v2')));
    expect(read).toHaveBeenCalledOnce();
  });
});

describe('the list of rules', () => {
  it('is read again once a rule’s run is written, and only when it was read before', async () => {
    const world = rulesWorld();
    const wrapper = ({ children }: { children: ReactNode }) => world.wrap(children);
    const { rerender } = renderHook(
      ({ asked }: { asked: boolean }) => {
        useKeepUp();
        useAutomations(world.access.plumbing.client, world.access.scope, asked);
      },
      { wrapper, initialProps: { asked: false } },
    );
    await act(async () => emitPublishChanged({ rules: true }));
    expect(world.client.list).not.toHaveBeenCalled();
    rerender({ asked: true });
    await act(async () => {});
    expect(world.client.list).toHaveBeenCalledOnce();
    await act(async () => emitPublishChanged({ rules: false }));
    expect(world.client.list).toHaveBeenCalledOnce();
    await act(async () => emitPublishChanged({ rules: true }));
    expect(world.client.list).toHaveBeenCalledTimes(2);
  });
});
