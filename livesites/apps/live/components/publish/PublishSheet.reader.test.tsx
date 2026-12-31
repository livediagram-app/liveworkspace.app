// @vitest-environment jsdom
// The Publish panel to someone who only reads it (docs/specs/040-publishing/publishing.md "What a Participant reads"):
// the button says the state, the panel shows its facts with nothing to press that the api would refuse, and a role
// that changes while it is open changes it with no reload.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BuildSummary, DomainStatus, PublishStatus } from '@livesites/api-schema/publish';
import { bakerySite } from '@livesites/site-build/testing';
import { PublishHost } from './PublishHost';
import { PublishPill } from './PublishPill';
import { PublishSheet } from './PublishSheet';
import {
  acceptStatus,
  bindPublishSite,
  getPublishState,
  openPublish,
  resetPublishStore,
} from './publish-store';
import { liveStatus } from './publish-testing';

const h = vi.hoisted(() => ({ site: null as unknown, canEdit: false }));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));
vi.mock('@/app/site/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => ({ selfParticipant: { id: 'user-1' }, siteId: 'site-1' }),
}));
vi.mock('@/components/site/useSite', () => ({
  useSite: () => ({ site: h.site, canEdit: h.canEdit, commit: () => {} }),
}));
vi.mock('@/components/site/pictures/site-pictures', async (original) => ({
  ...(await original<typeof import('@/components/site/pictures/site-pictures')>()),
  useShownPicture: () => null,
}));

const build = (id: string, over: Partial<BuildSummary> = {}): BuildSummary => ({
  id,
  at: Date.now() - 7_200_000,
  by: 'Thomas',
  kind: 'publish',
  ofBuild: null,
  pages: 7,
  bytes: 54_000,
  kept: true,
  speed: [
    {
      route: '/',
      title: 'Home',
      bytes: 41_000,
      imageCount: 4,
      imageBytesPhone: 180_000,
      lcpMs: 900,
      cls: 0.01,
      inpMs: 64,
      ratings: { lcp: 'good', cls: 'good', inp: 'good' },
      fixes: ['Make the first picture smaller'],
    },
  ],
  ...over,
});
const domain = (state: DomainStatus['state']): DomainStatus => ({
  hostname: 'www.example.com',
  state,
  detail: null,
  records: [],
  checkedAt: null,
  releasesAt: null,
});
const READER = { publish: false, manage: false, signedIn: true };
const published = (over: Partial<PublishStatus> = {}) =>
  liveStatus({
    can: READER,
    liveBuild: build('b5'),
    history: ['b5', 'b4', 'b3', 'b2', 'b1'].map((id) => build(id)),
    customDomains: { available: true, included: null },
    badge: { shown: true, canHide: false },
    ...over,
  });

let served: PublishStatus | { error: string; status: number };
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  resetPublishStore();
  h.site = bakerySite();
  h.canEdit = false;
  served = published();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () =>
    'error' in served
      ? new Response(JSON.stringify({ error: served.error, message: 'No.' }), {
          status: served.status,
        })
      : new Response(JSON.stringify(served), { status: 200 }),
  );
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function read(status: PublishStatus) {
  act(() => {
    bindPublishSite('site-1', { ownerId: 'user-1', shareCode: 'code-p' }, false);
    acceptStatus('site-1', status);
  });
  return render(<PublishSheet siteName="Harbour & Hearth" onUpgrade={() => {}} />);
}

/** Every button and link in the panel, by name. */
const controls = () =>
  [...document.querySelectorAll('[data-publish-sheet] :is(button, a, input, [role=switch])')].map(
    (el) => el.getAttribute('aria-label') ?? el.textContent ?? '',
  );
/** Every heading with nothing under it. */
const emptySections = () =>
  [...document.querySelectorAll('[data-publish-sheet] section')].filter(
    (s) => s.children.length < 2,
  );

describe('the panel to a Participant', () => {
  it('shows a live site’s state, address, pictures, speed and history, and nothing that changes it', () => {
    read(published());
    expect(screen.getByRole('dialog', { name: 'Site Status' })).toBeTruthy();
    expect(screen.getByText('Changes Not Published')).toBeTruthy();
    expect(screen.getByText('livesites.app/live/harbour-and-hearth')).toBeTruthy();
    expect(screen.getByText('Favicon')).toBeTruthy();
    expect(screen.getByText('0.9 s')).toBeTruthy();
    expect(screen.getAllByText(/^Published by Thomas/)).toHaveLength(3);
    // The whole of what there is to press.
    expect(controls()).toEqual([
      'Close Site Status',
      'Copy Link',
      'Open Site',
      'All Pages',
      'Show All 5',
    ]);
    expect(document.querySelector('[data-publish-sheet] :disabled')).toBeNull();
    expect(emptySections()).toEqual([]);
    expect(document.querySelector('[data-publish-foot]')).toBeNull();
    for (const gone of [
      /What Gets Published/,
      /Built with/,
      /Upgrade|Pro/,
      /Custom Domain/,
      /Make the first picture smaller/,
      /Sign in/i,
    ])
      expect(screen.queryByText(gone)).toBeNull();
  });

  it('shows every publish behind Show All', () => {
    read(published());
    fireEvent.click(screen.getByRole('button', { name: 'Show All 5' }));
    expect(screen.getAllByText(/^Published by Thomas/)).toHaveLength(5);
    expect(screen.queryByRole('button', { name: /roll back/i })).toBeNull();
  });

  it('says calmly that a site was never published, and who can', () => {
    read(published({ state: 'never', address: null, liveBuild: null, changes: null, history: [] }));
    expect(
      screen.getByText('Not on the web yet. The site’s owner and Editors can publish it.'),
    ).toBeTruthy();
    expect(screen.queryByText('Free Address')).toBeNull();
    expect(screen.queryByText('History')).toBeNull();
    expect(controls()).toEqual(['Close Site Status']);
    expect(emptySections()).toEqual([]);
    // Nothing is checked against a name it can't choose.
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows a guest the same, never Sign In to Publish', () => {
    read(published({ can: { ...READER, signedIn: false } }));
    expect(screen.getByText('livesites.app/live/harbour-and-hearth')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Sign In/ })).toBeNull();
  });

  it('names a custom domain once it is Live, as the site’s and not theirs', () => {
    const { unmount } = read(published({ domain: domain('dns_error') }));
    expect(screen.queryByText('www.example.com')).toBeNull();
    expect(screen.queryByText('Custom Domain')).toBeNull();
    unmount();
    read(published({ domain: domain('live') }));
    expect(screen.getByText('www.example.com')).toBeTruthy();
    expect(screen.getByText('Live · custom domain')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  it('says a held, taken-down or unpublished site in its overview alone', () => {
    for (const [state, chip] of [
      ['suspended', 'On Hold'],
      ['taken-down', 'Taken Down'],
      ['unpublished', 'Unpublished'],
    ] as const) {
      const { unmount } = read(published({ state, skipped: ['/journal'] }));
      expect(screen.getByText(chip)).toBeTruthy();
      expect(screen.queryByText(/keep editing|Contact support|left out until/)).toBeNull();
      unmount();
    }
  });
});

describe('an Editor through a link', () => {
  it('sees a connected domain’s state, with no records and nothing to press', () => {
    act(() => {
      bindPublishSite('site-1', { ownerId: 'user-1', shareCode: 'code-e' });
      acceptStatus(
        'site-1',
        published({
          can: { publish: true, manage: false, signedIn: true },
          domain: domain('waiting_dns'),
        }),
      );
    });
    render(<PublishSheet siteName="Harbour & Hearth" onUpgrade={() => {}} />);
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('button', { name: /Check Again|Copy Record|Remove/ })).toBeNull();
    expect(screen.queryByText(/Add this record/)).toBeNull();
  });
});

describe('the corner card’s button to a Participant', () => {
  const pill = (status: PublishStatus | null) => {
    act(() => {
      bindPublishSite('site-1', { ownerId: 'user-1', shareCode: 'code-p' }, false);
      if (status) acceptStatus('site-1', status);
    });
    return render(<PublishPill reader />);
  };

  it('says where the site stands in the plain tone, and never Publish', () => {
    for (const [status, name] of [
      [published(), 'Site Status, Live'],
      [published({ changes: 0 }), 'Site Status, Live'],
      [published({ state: 'never', changes: null }), 'Site Status, Not Published'],
      [published({ state: 'unpublished' }), 'Site Status, Unpublished'],
      [published({ state: 'suspended' }), 'Site Status, On Hold'],
      [published({ state: 'taken-down' }), 'Site Status, Taken Down'],
    ] as const) {
      const { unmount } = pill(status);
      const button = screen.getByRole('button', { name });
      expect(button.textContent).not.toMatch(/^Publish/);
      expect(button.className).not.toMatch(/bg-(emerald|amber)-700/);
      unmount();
    }
  });

  it('waits as Status until it is read, and opens the panel', () => {
    pill(null);
    fireEvent.click(screen.getByRole('button', { name: 'Site Status' }));
    expect(getPublishState().open).toBe(true);
  });
});

describe('a role that changes while the panel is open', () => {
  const host = (editor: boolean) => (
    <PublishHost
      siteId="site-1"
      ownerId="user-1"
      shareCode="code"
      editor={editor}
      siteName="Harbour & Hearth"
      editsVersion={0}
      hasUnsavedChanges={() => false}
      onUpgrade={() => {}}
    />
  );
  const asEditor = published({ can: { publish: true, manage: false, signedIn: true } });

  it('takes the controls away at once, and gives them once the api says so', async () => {
    served = asEditor;
    const { rerender } = render(host(true));
    act(() => openPublish());
    expect(await screen.findByRole('button', { name: 'Publish 3 Changes' })).toBeTruthy();
    // Down to a Participant: gone before the next answer is in.
    served = published();
    rerender(host(false));
    expect(screen.queryByRole('button', { name: /^Publish/ })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Site Status' })).toBeTruthy();
    expect(document.activeElement?.id).toBe('publish-sheet-title');
    await act(async () => {});
    // And up again.
    served = asEditor;
    rerender(host(true));
    expect(await screen.findByRole('button', { name: 'Publish 3 Changes' })).toBeTruthy();
  });

  it('closes when the session may no longer open it, and stays closed', async () => {
    const { unmount } = render(host(false));
    act(() => openPublish());
    expect(await screen.findByRole('dialog', { name: 'Site Status' })).toBeTruthy();
    unmount();
    expect(getPublishState().open).toBe(false);
  });

  it('reads the status again when the api refuses for want of the role', async () => {
    served = asEditor;
    render(host(true));
    act(() => openPublish());
    const [rollBack] = await screen.findAllByRole('button', { name: /^Roll back to/ });
    fetchMock.mockImplementationOnce(
      async () =>
        new Response(JSON.stringify({ error: 'forbidden', message: 'No.' }), { status: 403 }),
    );
    served = published();
    fireEvent.click(rollBack!);
    expect(await screen.findByRole('dialog', { name: 'Site Status' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Roll back to/ })).toBeNull();
  });

  it('drops what it held once the site is no longer theirs to read', async () => {
    render(host(false));
    act(() => openPublish());
    expect(await screen.findByText('livesites.app/live/harbour-and-hearth')).toBeTruthy();
    served = { error: 'not_found', status: 404 };
    act(() => openPublish());
    const { refreshPublishStatus } = await import('./publish-store');
    await act(() => refreshPublishStatus());
    expect(screen.queryByText('livesites.app/live/harbour-and-hearth')).toBeNull();
    expect(screen.getByText('This site couldn’t be found.')).toBeTruthy();
  });
});
