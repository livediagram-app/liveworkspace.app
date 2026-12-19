// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Create an Organisation, signed in (liveworkspace/docs/specs/010-site/site.md "Organisations", The buttons): the
// Explorer's New Team with Add to Organisation already on; a team made renews the token and opens its page.

type Props = {
  addToOrganisationFirst?: boolean;
  onSubmit: (input: unknown) => Promise<{ ok: boolean }>;
  onRefresh: (name: string) => Promise<{ ok: boolean }>;
  onClose: () => void;
};
let props: Props | null = null;
const create = vi.fn();
const myTeams = vi.fn();
const renewIdentity = vi.fn(async () => null);

vi.mock('@liveworkspace/explorer/new-team', () => ({
  createTeamsHost: () => ({ create, myTeams, searchOrganisations: vi.fn() }),
  newTeamInput: (input: { name: string; organisation: string | null }) => input,
  recheckMadeTeam: async (
    find: (name: string) => Promise<{ id: string; name: string } | null>,
    name: string,
  ) => {
    const team = await find(name);
    return team ? { ok: true, value: team } : { ok: false, error: 'not_found' };
  },
  TeamFormDialog: (p: Props) => {
    props = p;
    return null;
  },
}));
vi.mock('@/lib/explorer/token', () => ({ accountFetch: vi.fn() }));
vi.mock('@/lib/explorer/new-team', () => ({ renewIdentity }));

const { default: OrganisationNewTeam, openTeam } = await import('./OrganisationNewTeam');

afterEach(() => {
  cleanup();
  props = null;
  vi.clearAllMocks();
});

describe('Create an Organisation’s New Team', () => {
  it('opens with Add to Organisation on, and a team made opens its page', async () => {
    const go = vi.spyOn(openTeam, 'go').mockImplementation(() => {});
    render(<OrganisationNewTeam onClose={() => {}} />);
    expect(props?.addToOrganisationFirst).toBe(true);
    create.mockResolvedValueOnce({ ok: true, value: { id: 'team 1', name: 'Design' } });
    const result = await props!.onSubmit({ name: 'Design', organisation: 'Harbour Studio' });
    expect(result.ok).toBe(true);
    expect(create).toHaveBeenCalledWith({ name: 'Design', organisation: 'Harbour Studio' });
    expect(renewIdentity).toHaveBeenCalled();
    expect(go).toHaveBeenCalledWith('/explorer/team?id=team%201&tab=files');
  });

  it('a refusal stays in the dialog and opens nothing', async () => {
    const go = vi.spyOn(openTeam, 'go').mockImplementation(() => {});
    render(<OrganisationNewTeam onClose={() => {}} />);
    create.mockResolvedValueOnce({ ok: false, error: 'name_taken' });
    expect((await props!.onSubmit({ name: 'Design', organisation: 'X' })).ok).toBe(false);
    expect(go).not.toHaveBeenCalled();
  });

  it('Refresh finds a team that was made after all, and opens it', async () => {
    const go = vi.spyOn(openTeam, 'go').mockImplementation(() => {});
    render(<OrganisationNewTeam onClose={() => {}} />);
    myTeams.mockResolvedValueOnce({ teams: [{ id: 't2', name: 'Research' }] });
    expect((await props!.onRefresh('Research')).ok).toBe(true);
    expect(go).toHaveBeenCalledWith('/explorer/team?id=t2&tab=files');
    myTeams.mockResolvedValueOnce({ teams: [] });
    expect((await props!.onRefresh('Gone')).ok).toBe(false);
  });
});
