// @vitest-environment jsdom
// The Publish sheet's states (docs/specs/040-publishing/blueprints/publish-panel.md "Tests"): never published, a run
// in progress, live, failed checks, a guest, an Editor who is not the owner, and the custom domain's states.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DomainStatus, PublishStatus } from '@livesites/api-schema/publish';
import { PublishSheet } from './PublishSheet';
import { PublishPill } from './PublishPill';
import {
  acceptStatus,
  bindPublishSite,
  getPublishState,
  openPublish,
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
  releasesAt: null,
  ...over,
});

describe('the Publish sheet', () => {
  it('is a dialog named by its title', () => {
    show(liveStatus());
    const dialog = screen.getByRole('dialog', { name: 'Publish Harbour & Hearth' });
    expect(dialog).toBeTruthy();
    expect(document.activeElement?.id).toBe('publish-sheet-title');
  });

  it('leaves Escape to a window open beside it, wherever the focus is', () => {
    show(liveStatus());
    act(() => openPublish());
    const beside = document.body.appendChild(document.createElement('div'));
    beside.dataset.pictureWindow = '';
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(getPublishState().open).toBe(true);
    beside.remove();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(getPublishState().open).toBe(false);
  });

  it('offers the address and Publish before the first publish', () => {
    show(liveStatus({ state: 'never', address: null, changes: null }));
    expect(screen.getByLabelText<HTMLInputElement>('Address').value).toBe('harbour-and-hearth');
    // The name is typed after the free address's path on the app's host, never before a subdomain.
    expect(screen.getByText('livesites.app/live/')).toBeTruthy();
    expect(screen.queryByText(/\.livesites\.app/)).toBeNull();
    expect(screen.getByText(/goes live at this address/)).toBeTruthy();
    // The foot's Publish submits the address form.
    const publish = screen.getByRole('button', { name: 'Publish' });
    expect(publish.getAttribute('type')).toBe('submit');
    expect(publish.getAttribute('form')).toBe('publish-first-form');
    expect(document.getElementById('publish-first-form')?.tagName).toBe('FORM');
    // The overview says it is not on the web, with the home page's picture.
    expect(screen.getByText('Not Published')).toBeTruthy();
    expect(document.querySelector('[data-publish-thumbnail]')).toBeTruthy();
    // The custom domain is offered before the first publish, waiting on it.
    expect(screen.getByText('Custom Domain')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Connect Domain' }).disabled).toBe(
      true,
    );
    expect(screen.getByText(/Publish the site first, then connect your domain/)).toBeTruthy();
  });

  it('asks for an address again once an unpublished site’s old one was released', () => {
    show(liveStatus({ state: 'unpublished', address: null, changes: null }));
    expect(screen.getByLabelText<HTMLInputElement>('Address').value).toBe('harbour-and-hearth');
    const publish = screen.getByRole('button', { name: /^Publish/ });
    expect(publish.getAttribute('type')).toBe('submit');
    expect(publish.getAttribute('form')).toBe('publish-first-form');
    expect(document.getElementById('publish-first-form')?.tagName).toBe('FORM');
  });

  it('offers Preview in the foot, directly left of Publish, to try the site first', () => {
    show(liveStatus({ state: 'never', address: null, changes: null }));
    const foot = document.querySelector('[data-publish-foot]')!;
    const names = [...foot.querySelectorAll('button')].map((b) => b.textContent);
    expect(names).toEqual(['Preview', 'Publish']);
    // With no editor around the sheet there is no site to try: Preview is off, not gone.
    expect(screen.getByRole('button', { name: 'Preview' }).getAttribute('aria-disabled')).toBe(
      'true',
    );
  });

  it('says in the overview whether the live site is up to date', () => {
    const { unmount } = show(liveStatus());
    expect(screen.getByText('Changes Not Published')).toBeTruthy();
    expect(screen.getByText(/^3 changes since/)).toBeTruthy();
    unmount();
    show(
      liveStatus({
        changes: 0,
        liveBuild: {
          id: 'b1',
          at: Date.now() - 7_200_000,
          by: 'Thomas',
          kind: 'publish',
          ofBuild: null,
          pages: 7,
          bytes: 54_000,
          kept: true,
          speed: [],
        },
      }),
    );
    expect(screen.getByText('Live', { selector: '[data-state-chip] span' })).toBeTruthy();
    expect(screen.getByText(/^Published .* by Thomas$/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publish Again' })).toBeTruthy();
  });

  it('shows the live link once a publish is done', () => {
    show(liveStatus());
    act(() => {
      const run = runAfter(
        { steps: [], percent: 2, outcome: null, failure: null, warnings: [], startedAt: 0 },
        { type: 'done', status: liveStatus({ changes: 0 }), warnings: [] },
      );
      Object.assign(getPublishState(), { run });
      acceptStatus('site-1', liveStatus({ changes: 0 }));
    });
    expect(screen.getByText('Your Site Is Live')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'livesites.app/live/harbour-and-hearth' })
        .getAttribute('href'),
    ).toMatch(
      /^https:\/\/www\.livesites\.app\/live\/harbour-and-hearth\/\?ls-look=\d{4}-\d\d-\d\d$/,
    );
    expect(screen.getAllByRole('button', { name: 'Copy Link' }).length).toBeGreaterThan(0);
  });

  it('shows the free address once while the success card is up, and again after Done', async () => {
    show(liveStatus());
    expect(screen.getByText('Free Address')).toBeTruthy();
    act(() => {
      const run = runAfter(
        { steps: [], percent: 2, outcome: null, failure: null, warnings: [], startedAt: 0 },
        { type: 'done', status: liveStatus({ changes: 0 }), warnings: [] },
      );
      Object.assign(getPublishState(), { run });
      acceptStatus('site-1', liveStatus({ changes: 0 }));
    });
    await act(() => new Promise((r) => setTimeout(r, 400)));
    expect(screen.queryByText('Free Address')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Copy Link' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Free Address')).toBeTruthy();
  });

  it('tidies a typed address and publishes it without a trailing hyphen', () => {
    show(liveStatus({ state: 'never', address: null, changes: null }));
    const field = screen.getByLabelText<HTMLInputElement>('Address');
    fireEvent.change(field, { target: { value: 'Bistro!' } });
    expect(field.value).toBe('bistro');
    fireEvent.change(field, { target: { value: 'bistro ' } });
    expect(field.value).toBe('bistro-');
    fireEvent.blur(field);
    expect(field.value).toBe('bistro');
  });

  it('asks a guest to sign in', () => {
    show(liveStatus({ can: { publish: false, manage: false, signedIn: false } }));
    expect(screen.getByRole('link', { name: 'Sign In to Publish' })).toBeTruthy();
    expect(screen.queryByText('Free Address')).toBeNull();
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
    expect(screen.getByRole('link', { name: 'Open Site' }).getAttribute('href')).toMatch(
      // Marked as the editor's own look, which the host counts none of.
      /^https:\/\/www\.livesites\.app\/live\/harbour-and-hearth\/\?ls-look=/,
    );
    expect(screen.getByText('Live · free address')).toBeTruthy();
    expect(screen.getByText('0.9 s')).toBeTruthy();
    expect(screen.getByText('Estimated')).toBeTruthy();
    // Roll Back on the older kept build only.
    expect(screen.getAllByRole('button', { name: /^Roll back to/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    expect(screen.getByText(/stays yours for 30 days/)).toBeTruthy();
    expect(screen.getByText(/After 30 days its published versions are deleted/)).toBeTruthy();
  });

  it('stops saying the site is live once it is unpublished', async () => {
    show(liveStatus());
    act(() => {
      const run = runAfter(
        { steps: [], percent: 2, outcome: null, failure: null, warnings: [], startedAt: 0 },
        { type: 'done', status: liveStatus(), warnings: [] } as never,
      );
      Object.assign(getPublishState(), { run });
      acceptStatus('site-1', liveStatus());
    });
    expect(getPublishState().run?.outcome).toBe('done');
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(liveStatus({ state: 'unpublished' })), { status: 200 }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Unpublish' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Unpublish Site' }));
    await waitFor(() => expect(getPublishState().status?.state).toBe('unpublished'));
    await waitFor(() => expect(getPublishState().run).toBeNull());
  });

  it.each(['suspended', 'taken-down'] as const)(
    'offers no Roll Back on a %s site, which the server would refuse, and offers it once restored',
    (state) => {
      const build = { id: 'b1', at: Date.now() - 60_000, by: 'Ada', kind: 'publish' as const };
      const history = [{ ...build, ofBuild: null, pages: 5, bytes: 1, kept: true, speed: [] }];
      show(liveStatus({ state, history }));
      expect(screen.getByText('History')).toBeTruthy();
      expect(screen.queryByRole('button', { name: /^Roll back to/ })).toBeNull();
      act(() => acceptStatus('site-1', liveStatus({ history })));
      expect(screen.getAllByRole('button', { name: /^Roll back to/ }).length).toBeGreaterThan(0);
    },
  );

  it('keeps an Editor who is not the owner to Publish and Roll Back', () => {
    show(liveStatus({ can: { publish: true, manage: false, signedIn: true } }));
    expect(screen.getByRole('button', { name: 'Publish 3 Changes' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Change Address' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Unpublish' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Connect Domain' })).toBeNull();
    expect(screen.queryByText('Custom Domain')).toBeNull();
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

  it('says one shared problem once', () => {
    show(liveStatus());
    const message =
      "2 Cards sections, 1 on the home page and 1 on /team, couldn't read Kanban. This plan is in the Trash.";
    act(() => {
      const run = runAfter(
        { steps: [], percent: 2, outcome: null, failure: null, warnings: [], startedAt: 0 },
        {
          type: 'failed',
          error: 'checks_failed',
          message,
          problems: [{ code: 'connected_unreadable', route: null, message, blocking: true }],
        },
      );
      Object.assign(getPublishState(), { run });
      acceptStatus('site-1', liveStatus());
    });
    expect(screen.getAllByText(message)).toHaveLength(1);
    expect(screen.queryByRole('list', { name: /./ })).toBeNull();
  });

  it('keeps Connect Domain on Free, greyed with why: Part of Pro, and Upgrade', () => {
    show(liveStatus({ customDomains: { available: true, included: false } }));
    const domain = within(screen.getByRole('region', { name: 'Custom Domain' }));
    const connect = domain.getByRole<HTMLButtonElement>('button', { name: 'Connect Domain' });
    expect(connect.disabled).toBe(true);
    expect(connect.getAttribute('aria-describedby')).toBeTruthy();
    const why = document.getElementById(connect.getAttribute('aria-describedby')!)!;
    expect(why.textContent).toMatch(/Part of Pro\./);
    expect(domain.getByRole('button', { name: 'Upgrade' })).toBeTruthy();
  });

  it('opens Upgrade on the account’s subscription', () => {
    act(() =>
      acceptStatus('site-1', liveStatus({ customDomains: { available: true, included: false } })),
    );
    const onUpgrade = vi.fn();
    render(<PublishSheet siteName="Harbour & Hearth" onUpgrade={onUpgrade} />);
    const domain = within(screen.getByRole('region', { name: 'Custom Domain' }));
    fireEvent.click(domain.getByRole('button', { name: 'Upgrade' }));
    expect(onUpgrade).toHaveBeenCalledTimes(1);
  });

  it('offers custom domains before they are set up here, switched off', () => {
    show(liveStatus({ customDomains: { available: false, included: true } }));
    expect(screen.getByText(/Connect a domain you own/)).toBeTruthy();
    expect(screen.getByText('Not switched on yet.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Connect Domain' }).disabled).toBe(
      true,
    );
  });

  it('opens the domain field in place, labelled inside it', () => {
    show(liveStatus());
    fireEvent.click(screen.getByRole('button', { name: 'Connect Domain' }));
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Your Domain' });
    expect(field.placeholder).toBe('www.example.com');
    expect(screen.getByRole('button', { name: 'Connect' })).toBeTruthy();
  });

  it('shows Waiting for DNS with its record, Copy Record and Check Again', () => {
    show(liveStatus({ domain: domain({}) }));
    expect(screen.getByText(/Can’t see the DNS record yet · checked 2 mins ago/)).toBeTruthy();
    expect(screen.getByRole('table', { name: 'The DNS record to add' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Value' })).toBeTruthy();
    expect(screen.getByText('sites.livesites.app')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy Record' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy CNAME Value' })).toBeTruthy();
    expect(screen.getByText('Pending')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Check Again' })).toBeTruthy();
  });

  it('says how many days a domain that never connected has left, and nothing once Live', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const { unmount } = show(
      liveStatus({ domain: domain({ releasesAt: Date.now() + 5.5 * DAY }) }),
    );
    expect(screen.getByText('6 days left to connect it, then it’s released.')).toBeTruthy();
    unmount();
    show(liveStatus({ domain: domain({ state: 'live', releasesAt: Date.now() + DAY }) }));
    expect(screen.queryByText(/left to connect it/)).toBeNull();
  });

  it('shows Issuing Certificate, an error with its detail, and Live', () => {
    const { unmount } = show(liveStatus({ domain: domain({ state: 'issuing' }) }));
    expect(screen.getByText(/Issuing certificate/)).toBeTruthy();
    expect(screen.getByText('Verifying')).toBeTruthy();
    unmount();
    const second = show(
      liveStatus({
        domain: domain({ state: 'dns_error', detail: 'The record points to another service.' }),
      }),
    );
    expect(screen.getByText(/The record points to another service/)).toBeTruthy();
    expect(screen.getByText('Problem')).toBeTruthy();
    second.unmount();
    show(liveStatus({ domain: domain({ state: 'live' }) }));
    expect(screen.getByText('Live · your domain')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Check Again' })).toBeNull();
    expect(screen.getByText('Sends visitors to www.example.com')).toBeTruthy();
  });

  it('keeps "Built with livesites" on and locked for Free, with Upgrade, and lets Pro switch it', () => {
    const { unmount } = show(liveStatus({ badge: { shown: true, canHide: false } }));
    const free = screen.getByRole<HTMLButtonElement>('switch', {
      name: 'Show “Built with livesites”',
    });
    expect(free.disabled).toBe(true);
    expect(free.getAttribute('aria-checked')).toBe('true');
    expect(free.getAttribute('aria-describedby')).toBe('publish-built-with-note');
    expect(screen.getByText('Pro can hide it.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Upgrade' })).toBeTruthy();
    unmount();
    show(liveStatus({ badge: { shown: false, canHide: true } }));
    const pro = screen.getByRole<HTMLButtonElement>('switch', {
      name: 'Show “Built with livesites”',
    });
    expect(pro.disabled).toBe(false);
    expect(pro.getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Upgrade' })).toBeNull();
    expect(screen.getByText('Ends every page. Changes at the next publish.')).toBeTruthy();
  });

  it('says a held site is on hold, and offers no Publish', () => {
    show(liveStatus({ state: 'suspended' }));
    expect(screen.getByText(/on hold while reports about it are reviewed/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Publish/ })).toBeNull();
  });
});

describe('the corner card’s Publish button', () => {
  it('says the changes waiting, is amber for them, and opens the sheet', () => {
    act(() => acceptStatus('site-1', liveStatus()));
    render(<PublishPill />);
    const pill = screen.getByRole('button', { name: 'Publish, 3 changes to publish' });
    expect(pill.getAttribute('data-publish-tone')).toBe('pending');
    expect(pill.className).toContain('bg-amber-700');
    fireEvent.click(pill);
    expect(getPublishState().open).toBe(true);
  });

  it('is green while live and up to date, and plain before the site is live', () => {
    act(() => acceptStatus('site-1', liveStatus({ changes: 0 })));
    const { unmount } = render(<PublishPill />);
    expect(screen.getByRole('button', { name: 'Publish' }).className).toContain('bg-emerald-700');
    unmount();
    act(() => acceptStatus('site-1', liveStatus({ state: 'never', changes: null })));
    render(<PublishPill />);
    const plain = screen.getByRole('button', { name: 'Publish' });
    expect(plain.getAttribute('data-publish-tone')).toBe('idle');
    expect(plain.className).not.toMatch(/bg-(emerald|amber)-700/);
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
