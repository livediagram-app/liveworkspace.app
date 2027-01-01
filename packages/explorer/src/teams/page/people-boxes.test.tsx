// The People tab's boxes (liveworkspace/docs/specs/004-index/one-explorer.md "A team's page", The People tab's cards;
// Work Tracker 2190 and 2191): the invite link in each of its states for the role that sees it, and what each role can do,
// in words a screen reader reads. Google Drive's are team-drive-card.test.tsx, the plan's ../team-plan.test.tsx and a
// guest's ../../explorer/own-space.test.tsx.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { meResponse, serviceFetch, team } from '@liveworkspace/subscription-ui/testing';
import { proOnForTests, withPro } from '@liveworkspace/subscription-ui/testing/who';
import type { InviteLink, TeamDetails, TeamMember, TeamResult } from '../../data/teams';
import { ToastProvider } from '../../ui/Toasts';
import type { TeamActions } from '../useTeamActions';
import { linkDaysLeft } from './people';
import { SpacePlaces } from './SpacePlaces';
import { InviteLinkCard, RolesCard } from './TeamSideCards';

const DAY = 86_400_000;
const URL_ = 'https://liveworkspace.app/join?token=abc';
const live = (days = 6): InviteLink => ({ url: URL_, expiresAt: Date.now() + days * DAY - 1000 });

const box = () => document.querySelector<HTMLElement>('[data-team-link]')!;
const ticks = () =>
  [...document.querySelectorAll('[data-ticket-day]')].filter(
    (d) => d.getAttribute('data-ticket-day') === 'left',
  ).length;

function show(link: InviteLink | null, setLink: TeamActions['setLink'] = vi.fn()) {
  const actions = { setLink } as unknown as TeamActions;
  const view = (shown: InviteLink | null) => (
    <ToastProvider>
      <InviteLinkCard link={shown} space={{ name: 'Harbour Studio' }} actions={actions} />
    </ToastProvider>
  );
  const out = render(view(link));
  return { land: (next: InviteLink | null) => out.rerender(view(next)) };
}

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn(async () => {}) },
    configurable: true,
  });
});

describe('the invite link', () => {
  it('off: says what it does and for how long, with one button, its ticket greyed', () => {
    show(null);
    expect(box().getAttribute('data-team-link')).toBe('off');
    expect(within(box()).getByText('Off')).toBeTruthy();
    expect(box().textContent).toContain('let anyone signed in join as a Member for 7\u00a0days');
    expect(
      within(box())
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Turn On Link']);
    expect(ticks()).toBe(0);
    expect(box().querySelector('[data-picture]')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('turning on: stays busy, then hands the keyboard to Copy Link', async () => {
    let done!: (r: TeamResult<unknown>) => void;
    const { land } = show(
      null,
      vi.fn(() => new Promise<TeamResult<unknown>>((resolve) => (done = resolve))),
    );
    const on = within(box()).getByRole('button', { name: 'Turn On Link' });
    on.focus();
    fireEvent.click(on);
    expect(on.getAttribute('aria-busy')).toBe('true');
    await act(async () => done({ ok: true, value: null }));
    land(live());
    expect(document.activeElement).toBe(within(box()).getByRole('button', { name: 'Copy Link' }));
  });

  it('on: the role it gives, the day it ends and the days left, Copy Link the one filled button', () => {
    show(live(3));
    expect(within(box()).getByText('On')).toBeTruthy();
    expect(box().textContent).toMatch(/opens it joins as a Member\. Ends [^ ]+\./);
    expect(ticks()).toBe(3);
    expect(within(box()).getByRole<HTMLInputElement>('textbox', { name: 'Join link' }).value).toBe(
      URL_,
    );
    const filled = within(box())
      .getAllByRole('button')
      .filter((b) => b.className.includes('bg-brand-700'));
    expect(filled.map((b) => b.textContent)).toEqual(['Copy Link']);
  });

  it('just copied: the button says so and turns green, and a screen reader hears it', async () => {
    show(live());
    fireEvent.click(within(box()).getByRole('button', { name: 'Copy Link' }));
    const copied = await within(box()).findByRole('button', { name: 'Copied' });
    expect(copied.className).toContain('bg-emerald-700');
    expect(within(box()).getByText('Link copied').getAttribute('role')).toBe('status');
    // The ground follows the button (group-has).
    expect(box().querySelector('[data-picture]')!.className).toContain(
      'group-has-[[data-copied]]/card:from-emerald-100',
    );
  });

  it('makes a new one, turns off with the keyboard kept, and says a refusal with nothing changed', async () => {
    const setLink = vi.fn<TeamActions['setLink']>(async () => ({ ok: true, value: null }));
    const { land } = show(live(), setLink);
    fireEvent.click(within(box()).getByRole('button', { name: 'Make a New Link' }));
    await waitFor(() => expect(setLink).toHaveBeenLastCalledWith(true));
    const off = within(box()).getByRole<HTMLButtonElement>('button', { name: 'Turn Off' });
    await waitFor(() => expect(off.hasAttribute('aria-disabled')).toBe(false));
    setLink.mockResolvedValueOnce({ ok: false, error: 'admin_only' });
    fireEvent.click(off);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(box().getAttribute('data-team-link')).toBe('on');
    await waitFor(() => expect(off.hasAttribute('aria-disabled')).toBe(false));
    fireEvent.click(off);
    await waitFor(() => expect(setLink).toHaveBeenLastCalledWith(false));
    land(null);
    expect(document.activeElement).toBe(
      within(box()).getByRole('button', { name: 'Turn On Link' }),
    );
  });

  it('keeps the keyboard on Make a New Link while it is out, and takes no second press', () => {
    const setLink = vi.fn<TeamActions['setLink']>(() => new Promise<never>(() => {}));
    show(live(), setLink);
    const again = within(box()).getByRole<HTMLButtonElement>('button', { name: 'Make a New Link' });
    again.focus();
    fireEvent.click(again);
    fireEvent.click(again);
    expect(again.disabled).toBe(false);
    expect(again.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(again);
    expect(setLink).toHaveBeenCalledTimes(1);
  });

  it('counts a part day as a day left, and none once it has ended', () => {
    const now = Date.now();
    expect(linkDaysLeft(now + 7 * DAY, now)).toBe(7);
    expect(linkDaysLeft(now + 1, now)).toBe(1);
    expect(linkDaysLeft(now - 1, now)).toBe(0);
  });
});

describe('what each role can do', () => {
  it('lists both roles by name, a member’s rights inside an admin’s', () => {
    render(<RolesCard helpHref="/help/roles" />);
    const words = (role: string) =>
      within(screen.getByRole('list', { name: role }))
        .getAllByRole('listitem')
        .map((li) => li.textContent);
    expect(words('Admin')).toEqual([
      'Invite and remove people',
      'Change roles',
      'Connect Google Drive',
    ]);
    expect(words('Member')).toEqual([
      'See and edit its files',
      'Share a file with a link',
      'Restore or empty the Trash',
    ]);
    expect(screen.getByRole('heading', { name: 'Admin' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Member' })).toBeTruthy();
    expect(screen.getByText('And everything a Member can:')).toBeTruthy();
    // Shown at every width, a phone's too; every glyph is beside its words and hidden.
    expect(document.querySelector('[data-team-roles]')!.className).not.toMatch(/(^|\s|:)hidden\b/);
    for (const svg of document.querySelectorAll('[data-team-roles] svg'))
      expect(svg.closest('[aria-hidden]')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Learn about team roles' })).toBeTruthy();
  });
});

describe('every place taken', () => {
  proOnForTests();
  const five: TeamMember[] = Array.from({ length: 5 }, (_, i) => ({
    id: `m${i}`,
    userId: `user_${i}`,
    email: null,
    name: `Person ${i}`,
    role: 'member',
    status: 'joined',
  }));

  it('keeps its words and has no button: the Plan box beside it does', async () => {
    const { fetcher } = serviceFetch({
      me: meResponse({ teams: [team('t:t1', 'Design', 'admin')] }),
    });
    const details = { team: { id: 't1' }, members: five } as unknown as TeamDetails;
    render(withPro(<SpacePlaces teamId="t1" members={details.members} />, fetcher));
    expect(
      await screen.findByText(
        'All 5 places on Free are taken, invitations included. Pro has room for everyone.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
