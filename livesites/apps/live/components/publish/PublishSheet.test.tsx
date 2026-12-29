// @vitest-environment jsdom
// The Publish sheet's states (docs/specs/040-publishing/blueprints/publish-panel.md "Tests"): never published, a run
// in progress, live, failed checks, a guest, an Editor who is not the owner, and the custom domain's states.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DomainStatus, PublishStatus } from '@livesites/api-schema/publish';
import { PublishSheet } from './PublishSheet';
import { PublishStatusLine } from './PublishStatusLine';
import { PublishPill } from './PublishPill';
import {
  acceptStatus,
  bindPublishSite,
  getPublishState,
  resetPublishStore,
  runAfter,
} from './publish-store';
import { liveStatus } from './publish-testing';

vi.mock('@/lib/telemetry', () => ({ track: () => {} }));
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  resetPublishStore();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify({ name: 'x', ok: true }), { status: 200 }),
  );
  vi.stubGlobal('fetch', fetchMock);
  bindPublishSite('site-1', { ownerId: 'user-1', shareCode: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(status: PublishStatus) {
  act(() => acceptStatus('site-1', status));
  return render(<PublishSheet siteName="Harbour & Hearth" onUpgrade={() => {}} />);
}

const domain = (over: Partial<DomainStatus>): DomainStatus => ({
  hostname: 'www.example.com',
  state: 'waiting_dns',
  detail: null,
  records: [{ type: 'CNAME', name: 'www', value: 'sites.livesites.app' }],
  checkedAt: Date.now() - 120_000,
  ...over,
});

describe('the Publish sheet', () => {
  it('is a dialog named by its title', () => {
    show(liveStatus());
    const dialog = screen.getByRole('dialog', { name: 'Publish Harbour & Hearth' });
    expect(dialog).toBeTruthy();
    expect(document.activeElement?.id).toBe('publish-sheet-title');
  });

  it('offers the address and Publish before the first publish', () => {
    show(liveStatus({ state: 'never', address: null, changes: null }));
    expect(screen.getByLabelText<HTMLInputElement>('Address').value).toBe('harbour-and-hearth');
    // The name is typed after the free address's path on the app's host, never before a subdomain.
    expect(screen.getByText('livesites.app/live/')).toBeTruthy();
    expect(screen.queryByText(/\.livesites\.app/)).toBeNull();
    expect(screen.getByText(/goes live at this address/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeTruthy();
  });

  it('asks a guest to sign in', () => {
    show(liveStatus({ can: { publish: false, manage: false, signedIn: false } }));
    expect(screen.getByRole('link', { name: 'Sign In to Publish' })).toBeTruthy();
    expect(screen.queryByText('Addresses')).toBeNull();
  });

  it('shows a live site: changes, address, history and Unpublish for the owner', () => {
    show(
      liveStatus({
        history: [
          {
            id: 'b2',
            at: Date.now() - 60_000,
            by: 'Thomas',
            kind: 'publish',
            ofBuild: null,
            pages: 7,
            bytes: 54_000,
            kept: true,
            speed: [],
          },
          {
            id: 'b1',
            at: Date.now() - 7_200_000,
            by: 'Thomas',
            kind: 'publish',
            ofBuild: null,
            pages: 6,
            bytes: 50_000,
            kept: true,
            speed: [],
          },
        ],
        liveBuild: {
          id: 'b2',
          at: Date.now() - 60_000,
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
              fixes: [],
            },
          ],
        },
      }),
    );
    expect(screen.getByRole('button', { name: 'Publish 3 Changes' })).toBeTruthy();
    expect(screen.getByText('livesites.app/live/harbour-and-hearth')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open Site' }).getAttribute('href')).toBe(
      'https://www.livesites.app/live/harbour-and-hearth/',
    );
    expect(screen.getByText('Live · free address')).toBeTruthy();
    expect(screen.getByText('0.9 s')).toBeTruthy();
    expect(screen.getByText('Estimated')).toBeTruthy();
    // Roll Back on the older kept build only.
    expect(screen.getAllByRole('button', { name: /^Roll back to/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    expect(screen.getByText(/stays yours for 30 days/)).toBeTruthy();
  });

  it('keeps an Editor who is not the owner to Publish and Roll Back', () => {
    show(liveStatus({ can: { publish: true, manage: false, signedIn: true } }));
    expect(screen.getByRole('button', { name: 'Publish 3 Changes' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Change Address' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Unpublish' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add Domain' })).toBeNull();
  });

  it('shows a run, then what failed', () => {
    show(liveStatus());
    act(() => {
      let run = runAfter(
        { steps: [], percent: 2, outcome: null, failure: null, warnings: [], startedAt: 0 },
        { type: 'step', step: 'snapshot', detail: '' },
      );
      run = runAfter(run, { type: 'step', step: 'build', detail: '' });
      // The store's run, as startPublish would set it.
      Object.assign(getPublishState(), { run });
      acceptStatus('site-1', liveStatus());
    });
    const bar = screen.getByRole('progressbar', { name: 'Publishing' });
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
    expect(screen.getByText('Building pages')).toBeTruthy();
    expect(screen.getAllByText('Saved site read').length).toBeGreaterThan(0);
  });

  it('lists failed checks', () => {
    show(liveStatus());
    act(() => {
      const run = runAfter(
        { steps: [], percent: 2, outcome: null, failure: null, warnings: [], startedAt: 0 },
        {
          type: 'failed',
          error: 'checks_failed',
          message: '',
          problems: [
            {
              code: 'link_broken',
              route: '/menu',
              message: 'A link goes to a page that isn’t there',
              blocking: true,
            },
          ],
        },
      );
      Object.assign(getPublishState(), { run });
      acceptStatus('site-1', liveStatus());
    });
    expect(screen.getByRole('alert').textContent).toMatch(/A few things need changing/);
    expect(screen.getByText('A link goes to a page that isn’t there (/menu)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeTruthy();
  });

  it('offers Pro for a custom domain on Free', () => {
    show(liveStatus({ customDomains: { available: true, included: false } }));
    expect(screen.getByRole('button', { name: 'See Pro' })).toBeTruthy();
  });

  it('hides custom domains until they are set up here', () => {
    show(liveStatus({ customDomains: { available: false, included: true } }));
    expect(screen.queryByText(/Connect a domain you own/)).toBeNull();
  });

  it('shows Waiting for DNS with its record, Copy Record and Check Again', () => {
    show(liveStatus({ domain: domain({}) }));
    expect(screen.getByText(/Can’t see the DNS record yet · checked 2 mins ago/)).toBeTruthy();
    expect(screen.getByRole('table', { name: 'The DNS record to add' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Value' })).toBeTruthy();
    expect(screen.getByText('sites.livesites.app')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy Record' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Check Again' })).toBeTruthy();
  });

  it('shows Issuing Certificate, an error with its detail, and Live', () => {
    const { unmount } = show(liveStatus({ domain: domain({ state: 'issuing' }) }));
    expect(screen.getByText(/Issuing certificate/)).toBeTruthy();
    unmount();
    const second = show(
      liveStatus({
        domain: domain({ state: 'dns_error', detail: 'The record points to another service.' }),
      }),
    );
    expect(screen.getByText(/The record points to another service/)).toBeTruthy();
    second.unmount();
    show(liveStatus({ domain: domain({ state: 'live' }) }));
    expect(screen.getByText('Live · your domain')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Check Again' })).toBeNull();
    expect(screen.getByText('Sends visitors to www.example.com')).toBeTruthy();
  });

  it('says a held site is on hold, and offers no Publish', () => {
    show(liveStatus({ state: 'suspended' }));
    expect(screen.getByText(/on hold while reports about it are reviewed/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Publish/ })).toBeNull();
  });
});

describe('the pill and the strip line', () => {
  it('say the changes waiting, and open the sheet', () => {
    act(() => acceptStatus('site-1', liveStatus()));
    render(
      <>
        <PublishPill />
        <PublishStatusLine />
      </>,
    );
    expect(screen.getByRole('button', { name: 'Publish, 3 changes to publish' })).toBeTruthy();
    const line = screen.getByRole('button', {
      name: 'Live at livesites.app/live/harbour-and-hearth · 3 changes to publish',
    });
    fireEvent.click(line);
    expect(getPublishState().open).toBe(true);
  });

  // The phone Apps drawer showed the Publish tile as a bare globe: it undoes `phone:sr-only` on its tiles' names
  // (corner-actions.css), and the label had been `phone:hidden`, which it cannot undo.
  it('keeps the label in the page on a phone, for the Apps drawer’s tile to show', () => {
    act(() => acceptStatus('site-1', liveStatus()));
    render(<PublishPill />);
    const label = screen.getByText('Publish', { selector: 'span' });
    expect(label.className).toContain('phone:sr-only');
    expect(label.className).not.toContain('phone:hidden');
  });
});
