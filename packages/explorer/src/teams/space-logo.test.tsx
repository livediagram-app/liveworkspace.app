// A team's and an organisation's square logo in the Explorer (liveworkspace/docs/specs/003-accounts/accounts.md "The
// team's logo", organisations.md "The organisation's logo"; Work Tracker 1789 and 1790), by role: a team's admin and an
// organisation's admin change theirs from the page's badge or its ⋯ menu, through the crop step; a team's member and
// an organisation's member see it and can't. A wrong or oversized file, and a refusal, say why.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamAuditEvent } from '@liveworkspace/index-client';
import { browserLogoCodec } from '@liveworkspace/settings-ui/square-logo';
import type { OrganisationPage, TeamDetails, TeamsHost } from '../data/teams';
import { teamChanges } from '../data/teamChanges';
import { Explorer } from '../explorer/Explorer';
import { auditPill, auditSentence } from '../explorer/audit/rows';
import { createFakeIndex, makeItem } from '../test/fakeClient';
import type { ExplorerView } from '../views';
import { teamLogoStore } from './team-logos';

const LOGO = `data:image/webp;base64,${'C'.repeat(40)}`;
const SAVED = `data:image/webp;base64,${'E'.repeat(40)}`;
const ORG = 'org_north';

const details = (over: Partial<TeamDetails['team']> = {}): TeamDetails => ({
  team: {
    id: 't1',
    name: 'Design',
    organisation: 'Northwind',
    organisationId: ORG,
    myRole: 'admin',
    myMemberId: 'm1',
    ...over,
  },
  members: [
    {
      id: 'm1',
      userId: 'user_me',
      email: 'me@x.test',
      name: 'Sam Doe',
      role: 'admin',
      status: 'joined',
    },
  ],
  inviteLink: null,
});

const orgPage = (role: 'admin' | 'member', logo: string | null = null): OrganisationPage => ({
  organisation: { id: ORG, name: 'Northwind', myRole: role, people: 2, logo },
  teams: [],
  people: [],
  requests: [],
});

function fakeHost(
  team: TeamDetails,
  over: Partial<TeamsHost> = {},
  orgRole: 'admin' | 'member' = 'admin',
): TeamsHost {
  return {
    myTeams: vi.fn(async () => ({
      teams: [
        {
          id: 't1',
          name: 'Design',
          memberCount: 1,
          organisationId: ORG,
          organisation: 'Northwind',
          role: team.team.myRole,
        },
      ],
      invitations: [],
      organisations: [{ id: ORG, name: 'Northwind', role: orgRole }],
      organisationInbox: { requests: [], notices: [] },
    })),
    team: vi.fn(async () => team),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    invite: vi.fn(),
    resendInvite: vi.fn(),
    setRole: vi.fn(),
    removeMember: vi.fn(),
    resetInviteLink: vi.fn(),
    clearInviteLink: vi.fn(),
    answer: vi.fn(),
    teamLogos: vi.fn(async () => ({ teams: {}, organisations: {} })),
    organisation: vi.fn(async () => orgPage(orgRole)),
    setTeamLogo: vi.fn(async (_id: string, logo: string | null) => ({
      ok: true as const,
      value: { logo },
    })),
    setOrganisationLogo: vi.fn(async (_id: string, logo: string | null) => ({
      ok: true as const,
      value: { logo },
    })),
    onTeamsChanged: vi.fn(),
    ...over,
  };
}

function page(view: ExplorerView, host: TeamsHost) {
  render(
    <Explorer
      app="liveplanner"
      client={createFakeIndex({ items: [makeItem(1, { teamId: 't1' })] }).client}
      view={view}
      onNavigate={vi.fn()}
      itemHref={(i) => `/p/${i.id}`}
      onCreate={vi.fn()}
      viewerId="user_me"
      heroHidden
      teams={[{ id: 't1', name: 'Design' }]}
      teamsHost={host}
    />,
  );
}

const file = (name: string, type: string, size = 1000) => {
  const f = new File(['x'], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

/** The dialog's hidden file input, given a file. */
const choose = (f: File) => {
  const input = document.querySelector('input[data-logo-file]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [f] } });
};

/** A 2D context whose pixels read as `rgba` everywhere (opaque white unless given), its fills recorded. */
function canvas(rgba: [number, number, number, number] = [255, 255, 255, 255]) {
  const ctx = {
    fillStyle: '',
    fills: [] as string[],
    fillRect: vi.fn(() => ctx.fills.push(ctx.fillStyle)),
    drawImage: vi.fn(),
    getImageData: (_x: number, _y: number, w: number, h: number) => {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < data.length; i += 4) data.set(rgba, i);
      return { data };
    },
  };
  return ctx as unknown as CanvasRenderingContext2D & { fills: string[] };
}

beforeEach(() => {
  localStorage.clear();
  // jsdom draws nothing: a decoded picture is a sized image, and the canvas answers a small WebP.
  vi.spyOn(browserLogoCodec, 'decode').mockImplementation(async () =>
    Object.assign(document.createElement('img'), { width: 400, height: 200 }),
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvas());
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(SAVED);
  URL.createObjectURL = vi.fn(() => 'blob:picked');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  teamChanges.reset();
});

describe('a team’s logo', () => {
  it('is set by its admin from the badge: a picture picked, cropped with a preview, and saved', async () => {
    const host = fakeHost(details());
    page({ kind: 'team', id: 't1' }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'Add a Team Logo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Team Logo' });
    choose(file('logo.png', 'image/png'));
    expect(await within(dialog).findByRole('group', { name: 'Crop Design’s logo' })).toBeTruthy();
    // The live preview at the page's size and the sidebar's.
    expect(dialog.querySelector('[data-logo-preview="56"]')).toBeTruthy();
    expect(dialog.querySelector('[data-logo-preview="24"]')).toBeTruthy();
    // An opaque white-ground picture starts on White, as logos always looked; Large pads it.
    const background = within(dialog).getByRole('group', { name: 'Background' });
    expect(
      within(background).getByRole('button', { name: 'White' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Large' }));
    expect(
      (await within(dialog).findByRole('button', { name: 'Large' })).getAttribute('aria-pressed'),
    ).toBe('true');
    // The previews show the padding: the 400 by 200 wordmark at 56% of the 56 px square, centred.
    const preview = dialog.querySelector('[data-logo-preview="56"] img') as HTMLImageElement;
    expect(parseFloat(preview.style.width)).toBeCloseTo(56 * 0.56);
    expect(parseFloat(preview.style.left)).toBeCloseTo(56 * 0.22);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Logo' }));
    await waitFor(() => expect(host.setTeamLogo).toHaveBeenCalledWith('t1', SAVED));
    expect(await screen.findByText('Team logo saved.')).toBeTruthy();
    // The sidebar's icon wears it at once, and the page reads the team again.
    await waitFor(() => expect(teamLogoStore(host)!.snapshot().teams.get('t1')?.own).toBe(SAVED));
    await waitFor(() => expect(vi.mocked(host.team).mock.calls.length).toBeGreaterThan(1));
  });

  it('shows the logo in place of the initials, and the menu’s Team Logo removes it', async () => {
    const host = fakeHost(details({ logo: LOGO }));
    page({ kind: 'team', id: 't1' }, host);
    const badge = await screen.findByRole('button', { name: 'Change Team Logo' });
    expect(badge.querySelector('img')!.getAttribute('src')).toBe(LOGO);
    fireEvent.click(screen.getByRole('button', { name: 'Design options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Change Logo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Team Logo' });
    expect(dialog.querySelector('img[data-logo-current]')!.getAttribute('src')).toBe(LOGO);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove Logo' }));
    await waitFor(() => expect(host.setTeamLogo).toHaveBeenCalledWith('t1', null));
    expect(await screen.findByText('Team logo removed.')).toBeTruthy();
  });

  it('is shown to a member, who can’t change it', async () => {
    page({ kind: 'team', id: 't1' }, fakeHost(details({ myRole: 'member', logo: LOGO })));
    const options = await screen.findByRole('button', { name: 'Design options' });
    expect(document.querySelector('img[data-space-badge-logo]')!.getAttribute('src')).toBe(LOGO);
    expect(screen.queryByRole('button', { name: 'Change Team Logo' })).toBeNull();
    fireEvent.click(options);
    await screen.findByRole('menu');
    expect(screen.queryByRole('menuitem', { name: /Team Logo/ })).toBeNull();
  });

  it('says why a file is refused, and why the server refused the logo, and stays open', async () => {
    const host = fakeHost(details(), {
      setTeamLogo: vi.fn(async () => ({ ok: false as const, error: 'logo_invalid' })),
    });
    page({ kind: 'team', id: 't1' }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'Add a Team Logo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Team Logo' });
    choose(file('anim.gif', 'image/gif'));
    expect((await within(dialog).findByRole('alert')).textContent).toBe(
      'Choose a PNG, JPEG, WebP or SVG picture.',
    );
    choose(file('huge.jpg', 'image/jpeg', 7.2 * 1024 * 1024));
    expect(within(dialog).getByRole('alert').textContent).toBe(
      'That picture is 7.2 MB. Choose one under 5 MB.',
    );
    vi.mocked(browserLogoCodec.decode).mockRejectedValueOnce(new Error('broken'));
    choose(file('broken.png', 'image/png'));
    expect(
      await within(dialog).findByText('That picture couldn’t be read. Choose another.'),
    ).toBeTruthy();
    // Dropped on the dialog, an SVG is taken like any picture: drawn to pixels at the crop.
    fireEvent.drop(dialog.querySelector('[data-logo-drop]')!, {
      dataTransfer: { files: [file('mark.svg', 'image/svg+xml')] },
    });
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Save Logo' }));
    expect(
      await within(dialog).findByText(
        'That logo isn’t a picture we can keep. Choose a PNG, JPEG, WebP or SVG picture and crop it again.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Team Logo' })).toBeTruthy();
  });

  it('says a picture too detailed to fit can’t be kept, before it is sent', async () => {
    vi.mocked(HTMLCanvasElement.prototype.toDataURL).mockReturnValue(
      `data:image/png;base64,${'A'.repeat(16_000)}`,
    );
    const host = fakeHost(details());
    page({ kind: 'team', id: 't1' }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'Add a Team Logo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Team Logo' });
    choose(file('photo.jpg', 'image/jpeg'));
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Save Logo' }));
    expect(
      await within(dialog).findByText(
        'That picture is too detailed to keep. Zoom in on part of it, or choose a simpler one.',
      ),
    ).toBeTruthy();
    expect(host.setTeamLogo).not.toHaveBeenCalled();
    // Choose Another opens the file picker again; Cancel closes the dialog.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Choose Another' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Team Logo' })).toBeNull());
  });
});

describe('a logo’s padding and background', () => {
  it('starts a transparent picture on Transparent and saves it with nothing painted behind it', async () => {
    const ctx = canvas([220, 38, 38, 128]);
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(ctx);
    const host = fakeHost(details());
    page({ kind: 'team', id: 't1' }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'Add a Team Logo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Team Logo' });
    choose(file('mark.png', 'image/png'));
    const stage = await within(dialog).findByRole('group', { name: 'Crop Design’s logo' });
    expect(stage.getAttribute('data-logo-fill')).toBe('transparent');
    expect(within(dialog).queryByRole('status')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Logo' }));
    await waitFor(() => expect(host.setTeamLogo).toHaveBeenCalledWith('t1', SAVED));
    expect(ctx.fills).toEqual([]);
  });

  it('says a dark transparent mark is hard to see in dark mode, and Use White saves it on white', async () => {
    const ctx = canvas([15, 23, 42, 200]);
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(ctx);
    const host = fakeHost(details());
    page({ kind: 'team', id: 't1' }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'Add a Team Logo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Team Logo' });
    choose(file('mark.png', 'image/png'));
    expect((await within(dialog).findByRole('status')).textContent).toContain(
      'hard to see in dark mode',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Use White' }));
    await waitFor(() => expect(within(dialog).queryByRole('status')).toBeNull());
    expect(
      (dialog.querySelector('[data-logo-preview="24"]') as HTMLElement).style.backgroundColor,
    ).toBe('rgb(255, 255, 255)');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Logo' }));
    await waitFor(() => expect(host.setTeamLogo).toHaveBeenCalled());
    expect(ctx.fills[0]).toBe('#ffffff');
  });

  it('adjusts the logo it has: Adjust opens it in the crop step as saved, to pad it', async () => {
    const host = fakeHost(details({ logo: LOGO }));
    page({ kind: 'team', id: 't1' }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'Change Team Logo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Team Logo' });
    vi.mocked(browserLogoCodec.decode).mockImplementationOnce(async (blob) => {
      // The saved logo's own bytes, as a WebP.
      expect(blob.type).toBe('image/webp');
      expect(blob.size).toBe(30);
      return Object.assign(document.createElement('img'), { width: 256, height: 256 });
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Adjust' }));
    // As saved: edge to edge (None), on its own white ground.
    const padding = await within(dialog).findByRole('group', { name: 'Padding' });
    expect(within(padding).getByRole('button', { name: 'None' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(within(padding).getByRole('button', { name: 'Small' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save Logo' }));
    await waitFor(() => expect(host.setTeamLogo).toHaveBeenCalledWith('t1', SAVED));
  });
});

describe('an organisation’s logo', () => {
  it('is set by its admin from the menu, and shown in place of its initials', async () => {
    const host = fakeHost(details());
    page({ kind: 'organisation', id: ORG }, host);
    fireEvent.click(await screen.findByRole('button', { name: 'Northwind options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Organisation Logo' }));
    const dialog = await screen.findByRole('dialog', { name: 'Organisation Logo' });
    choose(file('logo.webp', 'image/webp'));
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Save Logo' }));
    await waitFor(() => expect(host.setOrganisationLogo).toHaveBeenCalledWith(ORG, SAVED));
    expect(await screen.findByText('Organisation logo saved.')).toBeTruthy();
    expect(teamLogoStore(host)!.snapshot().organisations.get(ORG)).toBe(SAVED);
  });

  it('opens from its badge, which wears the logo', async () => {
    const host = fakeHost(details(), {
      organisation: vi.fn(async () => orgPage('admin', LOGO)),
    });
    page({ kind: 'organisation', id: ORG }, host);
    const badge = await screen.findByRole('button', { name: 'Change Organisation Logo' });
    expect(badge.querySelector('img')!.getAttribute('src')).toBe(LOGO);
    fireEvent.click(badge);
    expect(await screen.findByRole('dialog', { name: 'Organisation Logo' })).toBeTruthy();
  });

  it('is shown to a member, who can’t change it', async () => {
    const host = fakeHost(
      details({ myRole: 'member' }),
      { organisation: vi.fn(async () => orgPage('member', LOGO)) },
      'member',
    );
    page({ kind: 'organisation', id: ORG }, host);
    await screen.findByRole('tablist', { name: 'Northwind' });
    expect(document.querySelector('img[data-space-badge-logo]')!.getAttribute('src')).toBe(LOGO);
    expect(screen.queryByRole('button', { name: /Organisation Logo/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Northwind options' })).toBeNull();
  });
});

describe('in the audit log', () => {
  const event = (type: string, detail: Record<string, string>) =>
    ({
      type,
      actor: { id: 'user_me', name: 'Sam' },
      title: 'Design',
      detail,
    }) as unknown as TeamAuditEvent;

  it('says who changed or removed a team’s or an organisation’s logo', () => {
    expect(auditSentence(event('team_logo_changed', { removed: 'false' }), 't1').action).toBe(
      'changed the team’s logo',
    );
    expect(auditSentence(event('team_logo_changed', { removed: 'true' }), 't1').action).toBe(
      'removed the team’s logo',
    );
    expect(auditPill('team_logo_changed')).toBe('Settings');
    const org = (removed: string) =>
      auditSentence(event('organisation_changed', { change: 'logo_changed', removed }), ORG).action;
    expect(org('false')).toBe('changed the organisation’s logo');
    expect(org('true')).toBe('removed the organisation’s logo');
  });
});
