// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import {
  describeOfflineActionSync,
  mounted,
} from '@liveworkspace/editor-suites/offline-action-suite';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The action page the Explorer on liveworkspace.app sends an Offline design's verbs to
// (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"): this app's delete and sync, as
// the person once known. The page itself is the workbench's, tested there; here
// it runs the app's own Sync into a folder.
const auth = vi.hoisted(() => ({
  value: { accountUserId: null as string | null, authLoaded: false },
  guest: null as string | null,
}));

// The page and the app's own Sync are the real ones, over the shared suites' api, store and index.
const action = vi.hoisted(() => () => import('@liveworkspace/editor-suites/offline-action-suite'));
const convert = vi.hoisted(
  () => () => import('@liveworkspace/editor-suites/offline-convert-suite'),
);
vi.mock(
  '@liveworkspace/workbench/components/offline-action/OfflineActionPage',
  async (importActual) => (await action()).actionPageMock(importActual),
);
vi.mock('@liveworkspace/workbench/lib/index-client', async () =>
  (await action()).actionIndexClientMock(),
);
vi.mock('@/lib/api-client', async () => (await convert()).apiClientMock('design'));
vi.mock('@/lib/api/core', async () => (await convert()).apiCoreMock());
vi.mock('@/lib/offline/offline-images', async () => (await convert()).offlineImagesMock());
vi.mock('@/lib/api/components', async () => (await convert()).componentsApiMock());
vi.mock('@/lib/offline/offline-blob-moves', () => ({
  downloadTabBlobs: vi.fn(),
  uploadTabBlobs: vi.fn(),
}));
vi.mock('@/hooks/persistence/useAccountBootstrap', () => ({
  useAccountBootstrap: () => auth.value,
}));
vi.mock('@/hooks/persistence/useSignedGuestId', () => ({ useSignedGuestId: () => auth.guest }));
vi.mock('@/lib/offline/offline-store', async () => (await convert()).offlineStoreMock('design'));

const { default: Page, metadata } = await import('./page');
const { saveOfflineToCloud } = await import('@/lib/offline/offline-convert');
const { offlineDeleteDesign } = await import('@/lib/offline/offline-store');

afterEach(() => {
  cleanup();
  mounted.props = null;
});

describe('/offline-action', () => {
  it('is kept out of search', () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it('mounts the action page with this app’s delete and sync, no one known yet', () => {
    auth.value = { accountUserId: null, authLoaded: false };
    render(<Page />);
    expect(mounted.props).toMatchObject({
      app: 'livedesign',
      noun: 'design',
      identity: null,
      remove: offlineDeleteDesign,
      sync: saveOfflineToCloud,
    });
  });

  it('names an account as signed in', () => {
    auth.value = { accountUserId: 'u1', authLoaded: true };
    render(<Page />);
    expect(mounted.props?.identity).toEqual({ ownerId: 'u1', signedIn: true });
  });

  it('names this browser’s guest as not signed in, before its id is known too', () => {
    auth.value = { accountUserId: null, authLoaded: true };
    auth.guest = 'guest_1';
    render(<Page />);
    expect(mounted.props?.identity).toEqual({ ownerId: 'guest_1', signedIn: false });
    cleanup();
    auth.guest = null;
    render(<Page />);
    expect(mounted.props?.identity).toEqual({ ownerId: '', signedIn: false });
  });
});

describeOfflineActionSync({
  app: 'livedesign',
  noun: 'design',
  Page,
  signIn: () => void (auth.value = { accountUserId: 'u1', authLoaded: true }),
});
