// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The action page the Explorer on liveworkspace.app sends an Offline document's verbs to
// (liveworkspace/docs/specs/004-index/one-explorer.md "Offline on liveworkspace.app"): this app's delete and sync, as
// the person once known. The page itself is the workbench's, tested there.
const seen = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));
const auth = vi.hoisted(() => ({
  value: { accountUserId: null as string | null, authLoaded: false },
  guest: null as string | null,
}));

vi.mock('@liveworkspace/workbench/components/offline-action/OfflineActionPage', () => ({
  OfflineActionPage: (props: Record<string, unknown>) => {
    seen.props = props;
    return null;
  },
}));
vi.mock('@/hooks/persistence/useAccountBootstrap', () => ({
  useAccountBootstrap: () => auth.value,
}));
vi.mock('@/hooks/persistence/useSignedGuestId', () => ({ useSignedGuestId: () => auth.guest }));
vi.mock('@/lib/offline/offline-convert', () => ({ saveOfflineToCloud: vi.fn() }));
vi.mock('@/lib/offline/offline-store', () => ({ offlineDeleteDocument: vi.fn() }));

const { default: Page, metadata } = await import('./page');
const { saveOfflineToCloud } = await import('@/lib/offline/offline-convert');
const { offlineDeleteDocument } = await import('@/lib/offline/offline-store');

afterEach(() => {
  cleanup();
  seen.props = null;
});

describe('/offline-action', () => {
  it('is kept out of search', () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it('mounts the action page with this app’s delete and sync, no one known yet', () => {
    auth.value = { accountUserId: null, authLoaded: false };
    render(<Page />);
    expect(seen.props).toMatchObject({
      app: 'liveknowledge',
      noun: 'document',
      identity: null,
      remove: offlineDeleteDocument,
      sync: saveOfflineToCloud,
    });
  });

  it('names an account as signed in', () => {
    auth.value = { accountUserId: 'u1', authLoaded: true };
    render(<Page />);
    expect(seen.props?.identity).toEqual({ ownerId: 'u1', signedIn: true });
  });

  it('names this browser’s guest as not signed in, before its id is known too', () => {
    auth.value = { accountUserId: null, authLoaded: true };
    auth.guest = 'guest_1';
    render(<Page />);
    expect(seen.props?.identity).toEqual({ ownerId: 'guest_1', signedIn: false });
    cleanup();
    auth.guest = null;
    render(<Page />);
    expect(seen.props?.identity).toEqual({ ownerId: '', signedIn: false });
  });
});
