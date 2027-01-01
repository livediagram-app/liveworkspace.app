// Each of accounts' calls that loads with the first one made (./team-calls.ts): where it goes, what it sends and what its
// answer is read as.
import { describe, expect, it, vi } from 'vitest';
import { createTeamsHost, type TeamsHost } from './teams';

const host = (answer: unknown, status = 200) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) =>
    status === 200 ? Response.json(answer) : Response.json(answer, { status }),
  );
  return { fetch, teams: createTeamsHost({ baseUrl: '/a', fetch: fetch as never }) };
};
type Name = Exclude<keyof TeamsHost, 'onTeamsChanged' | 'myTeams' | 'team'>;
const LOGO = 'data:image/png;base64,AAAA';
const none = null;

// [name, what it is called with, the request, the body, accounts' answer, the value read from it]
const CHANGES: [Name, unknown[], string, unknown, unknown, unknown][] = [
  ['renameOrganisation', ['o', 'N'], 'PATCH /organisations/o', { name: 'N' }, {}, none],
  [
    'setOrganisationDomains',
    ['o', ['x.com']],
    'PUT /organisations/o/domains',
    { domains: ['x.com'] },
    { domains: [] },
    { domains: [] },
  ],
  [
    'setOrganisationAdmin',
    ['o', 'u', true],
    'POST /organisations/o/admins',
    { userId: 'u' },
    {},
    none,
  ],
  [
    'setOrganisationAdmin',
    ['o', 'u', false],
    'DELETE /organisations/o/admins/u',
    undefined,
    {},
    none,
  ],
  ['addTeamToOrganisation', ['o', 't'], 'POST /organisations/o/teams', { teamId: 't' }, {}, none],
  ['joinEnteredTeam', ['o', 't'], 'POST /organisations/o/teams/t/join', undefined, {}, none],
  [
    'requestForOrganisation',
    ['o', 'add_team', 't'],
    'POST /organisations/o/requests',
    { kind: 'add_team', teamId: 't' },
    { added: true },
    { added: true },
  ],
  [
    'answerOrganisationRequest',
    ['o', 'r', true],
    'POST /organisations/o/requests/r/accept',
    undefined,
    {},
    none,
  ],
  [
    'answerOrganisationRequest',
    ['o', 'r', false],
    'POST /organisations/o/requests/r/refuse',
    undefined,
    {},
    none,
  ],
  [
    'changeOrganisation',
    ['t', { name: 'N' }],
    'POST /teams/t/organisation',
    { name: 'N' },
    {},
    { moved: true, requestId: null },
  ],
  [
    'changeOrganisation',
    ['t', { organisationId: 'o' }],
    'POST /teams/t/organisation',
    { organisationId: 'o' },
    { requestId: 'r' },
    { moved: false, requestId: 'r' },
  ],
  [
    'checkPeopleImport',
    ['o', { rows: [] }],
    'POST /organisations/o/import',
    { rows: [], check: true },
    { rows: [] },
    { rows: [] },
  ],
  [
    'importPeople',
    ['o', { rows: [] }],
    'POST /organisations/o/import',
    { rows: [], check: false },
    { rows: [] },
    { rows: [] },
  ],
  [
    'setOrganisationAiOff',
    ['o', true],
    'PUT /organisations/o/ai-off',
    { off: true },
    { off: true },
    { off: true },
  ],
  [
    'setOrganisationCommunityOff',
    ['o', true],
    'PUT /organisations/o/community',
    { off: true },
    { off: true },
    { off: true },
  ],
  [
    'removeFromOrganisation',
    ['t'],
    'DELETE /teams/t/organisation',
    undefined,
    { organisationId: 'o', deleted: true },
    { organisationId: 'o', deleted: true },
  ],
  [
    'removeFromOrganisation',
    ['t'],
    'DELETE /teams/t/organisation',
    undefined,
    {},
    { organisationId: '', deleted: false },
  ],
  [
    'dismissOrganisationNotice',
    ['n'],
    'POST /organisations/notices/n/dismiss',
    undefined,
    {},
    none,
  ],
  ['deleteOrganisation', ['o'], 'DELETE /organisations/o', undefined, {}, none],
  ['mergeOrganisations', ['o', 'p'], 'POST /organisations/o/merge', { from: 'p' }, {}, none],
  [
    'create',
    [{ name: 'T' }],
    'POST /teams',
    { name: 'T', organisation: null },
    { id: 't', name: 'T', rev: 1 },
    { id: 't', name: 'T' },
  ],
  [
    'create',
    [{ name: 'T', organisationId: 'o', joinOrganisationId: 'p', onItsOwn: true }],
    'POST /teams',
    { name: 'T', organisation: null, organisationId: 'o', joinOrganisationId: 'p', onItsOwn: true },
    { id: 't', name: 'T' },
    { id: 't', name: 'T' },
  ],
  [
    'update',
    ['t', { name: 'U' }],
    'PATCH /teams/t',
    { name: 'U' },
    { id: 't', name: 'U' },
    { id: 't', name: 'U', organisation: null },
  ],
  [
    'remove',
    ['t', { files: 'move', to: 'w' }],
    'DELETE /teams/t',
    { files: 'move', to: 'w' },
    {},
    none,
  ],
  ['setDefaultSpace', [null], 'PUT /default-space', { spaceId: null }, {}, none],
  [
    'invite',
    ['t', { email: 'a@x.com', role: 'member' }],
    'POST /teams/t/members',
    { email: 'a@x.com', role: 'member' },
    { id: 'm' },
    { id: 'm' },
  ],
  ['setRole', ['t', 'm', 'admin'], 'PATCH /teams/t/members/m', { role: 'admin' }, {}, none],
  [
    'removeMember',
    ['t', 'm', { defaultSpaceId: 'w' }],
    'DELETE /teams/t/members/m',
    { defaultSpaceId: 'w' },
    { removed: 'self' },
    { teamDeleted: false, removed: 'self' },
  ],
  ['resendInvite', ['t', 'm'], 'POST /teams/t/members/m/resend', undefined, {}, none],
  ['resetInviteLink', ['t'], 'POST /teams/t/invite-link', undefined, { url: 'u' }, { url: 'u' }],
  ['clearInviteLink', ['t'], 'DELETE /teams/t/invite-link', undefined, {}, none],
  ['shareMyWork', [], 'POST /my-work/share', { accepted: true }, { id: 'my_u' }, { id: 'my_u' }],
  ['ownSpaceNameSeen', [], 'POST /own-space/name-seen', undefined, {}, none],
  [
    'answer',
    ['i', true],
    'POST /invitations/i/accept',
    undefined,
    { teamId: 't', teamName: 'T', status: 'joined' },
    { teamId: 't', teamName: 'T', status: 'joined' },
  ],
  [
    'answer',
    ['i', false],
    'POST /invitations/i/decline',
    undefined,
    { teamId: 't', teamName: 'T', status: 'declined' },
    { teamId: 't', teamName: 'T', status: 'declined' },
  ],
  [
    'brandKit',
    ['t'],
    'GET /teams/t/brand-kit',
    undefined,
    { canEdit: true },
    { kit: null, canEdit: true },
  ],
  [
    'saveBrandKit',
    ['t', null],
    'DELETE /teams/t/brand-kit',
    undefined,
    null,
    { kit: null, canEdit: false },
  ],
  [
    'saveBrandKit',
    ['t', { a: 1 }],
    'PUT /teams/t/brand-kit',
    { kit: { a: 1 } },
    {},
    { kit: null, canEdit: false },
  ],
  ['ownBrandKit', [], 'GET /brand-kit', undefined, {}, { kit: null, canEdit: false }],
  ['saveOwnBrandKit', [null], 'DELETE /brand-kit', undefined, {}, { kit: null, canEdit: false }],
  [
    'saveOwnBrandKit',
    [{ a: 1 }],
    'PUT /brand-kit',
    { kit: { a: 1 } },
    {},
    { kit: null, canEdit: false },
  ],
  ['setTeamLogo', ['t', LOGO], 'PUT /teams/t/logo', { logo: LOGO }, { logo: 7 }, { logo: null }],
  ['setTeamLogo', ['t', null], 'DELETE /teams/t/logo', undefined, null, { logo: null }],
  [
    'setOrganisationLogo',
    ['o', LOGO],
    'PUT /organisations/o/logo',
    { logo: LOGO },
    {},
    { logo: null },
  ],
  [
    'setOrganisationLogo',
    ['o', null],
    'DELETE /organisations/o/logo',
    undefined,
    {},
    { logo: null },
  ],
];
const READS: [Name, unknown[], string, unknown, unknown][] = [
  ['organisation', ['o'], '/organisations/o', { id: 'o' }, { id: 'o' }],
  [
    'searchOrganisations',
    ['a b'],
    '/organisations/search?q=a%20b',
    {},
    { exact: null, matches: [] },
  ],
  ['mergeChoices', ['o'], '/organisations/o/merge', {}, []],
  ['spaceAiKey', ['t'], '/ai-key', { teams: [{ id: 't', key: { provider: 'openai' } }] }, 'OpenAI'],
  [
    'spaceAiKey',
    ['my'],
    '/ai-key',
    { myWork: { id: 'my', key: { provider: 'anthropic' } } },
    'Anthropic',
  ],
  ['spaceAiKey', ['x'], '/ai-key', {}, null],
];
const run = (teams: TeamsHost, name: Name, args: unknown[]) =>
  (teams[name] as (...sent: unknown[]) => Promise<unknown>)(...args);

describe('a change', () => {
  it.each(CHANGES)('%s %j', async (name, args, request, body, answer, value) => {
    const { fetch, teams } = host(answer);
    expect(await run(teams, name, args)).toEqual({ ok: true, value });
    const [url, init] = fetch.mock.calls[0]!;
    expect(`${init!.method} ${url.slice(2)}`).toBe(request);
    expect(init!.body === undefined ? undefined : JSON.parse(init!.body as string)).toEqual(body);
  });

  it('answers a refusal by its code, and names the organisation that holds a taken name', async () => {
    const taken = {
      error: 'organisation_name_taken',
      organisation: { id: 'o', name: 'Acme', x: 1 },
    };
    expect(await host(taken, 409).teams.update('t', {})).toEqual({
      ok: false,
      error: 'organisation_name_taken',
      organisation: { id: 'o', name: 'Acme' },
    });
    expect(await host({}, 401).teams.update('t', {})).toEqual({ ok: false, error: 'signed_out' });
  });

  it('answers offline when it never arrived', async () => {
    const teams = createTeamsHost({ fetch: async () => Promise.reject(new TypeError('offline')) });
    expect(await teams.remove('t')).toEqual({ ok: false, error: 'offline' });
  });
});

describe('a read', () => {
  it.each(READS)('%s %j', async (name, args, path, answer, value) => {
    const { fetch, teams } = host(answer);
    expect(await run(teams, name, args)).toEqual(value);
    expect(fetch.mock.calls[0]![0]).toBe(`/a${path}`);
  });

  it('is nothing for an organisation they aren’t in, no key where keys can’t be read, and fails otherwise', async () => {
    for (const status of [403, 404])
      expect(await host({}, status).teams.organisation!('o')).toBeNull();
    await expect(host({}, 500).teams.organisation!('o')).rejects.toThrow('500');
    expect(await host({}, 500).teams.spaceAiKey!('t')).toBeNull();
  });
});
