// Every call of accounts' but the ones a page opens with (./teams.ts): each change to a team, an organisation, an invitation
// or a brand kit, and what only an organisation's page or a dialog reads. Loaded with the first that is made.

import { isBrandLogo, parseBrandKit, type BrandKitAnswer } from '@liveworkspace/settings/brand-kit';
import { isSquareLogo } from '@liveworkspace/settings/square-logo';
import { errorCodeForStatus } from '@liveworkspace/ui/error-words';
import type { ImportDone, ImportReport, MergeChoice, OrganisationPage } from './organisation-types';
import { TEAM_CREATE_UNCONFIRMED } from './team-unconfirmed';
import {
  TeamsError,
  type AnsweredInvitation,
  type LaterCalls,
  type NamedOrganisation,
  type Read,
  type RemovedMember,
  type Send,
  type SharedMyWork,
  type SpaceLogos,
  type TeamResult,
} from './teams';

const id = encodeURIComponent;

export function laterCalls(send: Send, read: Read): LaterCalls {
  async function change<T>(
    path: string,
    method: string,
    body?: unknown,
    shape: (raw: unknown) => T = (raw) => raw as T,
    // The error for a 504 that names none (the router's own deadline): the change may have happened.
    timedOut = 'failed',
  ): Promise<TeamResult<T>> {
    let res: Response;
    try {
      res = await send(path, method, body);
    } catch {
      return { ok: false, error: 'offline' };
    }
    const raw = (await res.json().catch(() => null)) as { error?: unknown } | null;
    if (!res.ok) {
      const error =
        typeof raw?.error === 'string'
          ? raw.error
          : res.status === 401
            ? 'signed_out'
            : res.status === 504
              ? timedOut
              : // Named by its status, so it reads as its class (error-words.md).
                errorCodeForStatus(res.status);
      const named = (raw as { organisation?: unknown } | null)?.organisation as
        { id?: unknown; name?: unknown } | undefined;
      return typeof named?.id === 'string' && typeof named.name === 'string'
        ? { ok: false, error, organisation: { id: named.id, name: named.name } }
        : { ok: false, error };
    }
    return { ok: true, value: shape(raw) };
  }

  const none = () => null;

  return {
    organisation: async (organisationId, signal) => {
      try {
        return await read<OrganisationPage>(`/organisations/${id(organisationId)}`, signal);
      } catch (e) {
        if (e instanceof TeamsError && (e.status === 404 || e.status === 403)) return null;
        throw e;
      }
    },
    searchOrganisations: async (query, signal) => {
      const found = await read<{ exact?: NamedOrganisation | null; matches?: NamedOrganisation[] }>(
        `/organisations/search?q=${id(query)}`,
        signal,
      );
      return { exact: found.exact ?? null, matches: found.matches ?? [] };
    },
    mergeChoices: async (organisationId, signal) =>
      (
        await read<{ choices?: MergeChoice[] }>(
          `/organisations/${id(organisationId)}/merge`,
          signal,
        )
      ).choices ?? [],
    spaceAiKey: async (spaceId) => {
      type Held = { id: string; key: { provider: string } | null };
      const state = await read<{ myWork?: Held; teams?: Held[] }>('/ai-key').catch(() => null);
      const held = [state?.myWork, ...(state?.teams ?? [])].find((space) => space?.id === spaceId);
      const provider = held?.key?.provider;
      return provider === 'anthropic' ? 'Anthropic' : provider === 'openai' ? 'OpenAI' : null;
    },
    teamLogos: async (signal) => readTeamLogos(await read('/brand-kit/team-logos', signal)),
    renameOrganisation: (organisationId, name) =>
      change(`/organisations/${id(organisationId)}`, 'PATCH', { name }, none),
    setOrganisationDomains: (organisationId, domains) =>
      change<{ domains: string[] }>(`/organisations/${id(organisationId)}/domains`, 'PUT', {
        domains,
      }),
    setOrganisationAdmin: (organisationId, userId, admin) =>
      admin
        ? change(`/organisations/${id(organisationId)}/admins`, 'POST', { userId }, none)
        : change(
            `/organisations/${id(organisationId)}/admins/${id(userId)}`,
            'DELETE',
            undefined,
            none,
          ),
    addTeamToOrganisation: (organisationId, teamId) =>
      change(`/organisations/${id(organisationId)}/teams`, 'POST', { teamId }, none),
    joinEnteredTeam: (organisationId, teamId) =>
      change(
        `/organisations/${id(organisationId)}/teams/${id(teamId)}/join`,
        'POST',
        undefined,
        none,
      ),
    requestForOrganisation: (organisationId, kind, teamId) =>
      change(`/organisations/${id(organisationId)}/requests`, 'POST', { kind, teamId }, (raw) => ({
        added: (raw as { added?: unknown } | null)?.added === true,
      })),
    answerOrganisationRequest: (organisationId, requestId, accept) =>
      change(
        `/organisations/${id(organisationId)}/requests/${id(requestId)}/${accept ? 'accept' : 'refuse'}`,
        'POST',
        undefined,
        none,
      ),
    changeOrganisation: (teamId, to) =>
      change(`/teams/${id(teamId)}/organisation`, 'POST', to, (raw) => {
        const r = raw as { moved?: unknown; requestId?: unknown } | null;
        return {
          moved: r?.moved === true || 'name' in to,
          requestId: typeof r?.requestId === 'string' ? r.requestId : null,
        };
      }),
    checkPeopleImport: (organisationId, input) =>
      change<ImportReport>(`/organisations/${id(organisationId)}/import`, 'POST', {
        ...input,
        check: true,
      }),
    importPeople: (organisationId, input) =>
      change<ImportDone>(`/organisations/${id(organisationId)}/import`, 'POST', {
        ...input,
        check: false,
      }),
    setOrganisationAiOff: (organisationId, off) =>
      change<{ off: boolean }>(`/organisations/${id(organisationId)}/ai-off`, 'PUT', { off }),
    setOrganisationCommunityOff: (organisationId, off) =>
      change<{ off: boolean }>(`/organisations/${id(organisationId)}/community`, 'PUT', { off }),
    removeFromOrganisation: (teamId) =>
      change(`/teams/${id(teamId)}/organisation`, 'DELETE', undefined, (raw) => {
        const r = raw as { organisationId?: unknown; deleted?: unknown } | null;
        return {
          organisationId: typeof r?.organisationId === 'string' ? r.organisationId : '',
          deleted: r?.deleted === true,
        };
      }),
    dismissOrganisationNotice: (noticeId) =>
      change(`/organisations/notices/${id(noticeId)}/dismiss`, 'POST', undefined, none),
    deleteOrganisation: (organisationId) =>
      change(`/organisations/${id(organisationId)}`, 'DELETE', undefined, none),
    mergeOrganisations: (into, from) =>
      change(`/organisations/${id(into)}/merge`, 'POST', { from }, none),
    create: ({ name, organisation, organisationId, joinOrganisationId, onItsOwn }) =>
      change(
        '/teams',
        'POST',
        {
          name,
          organisation: organisation ?? null,
          ...(organisationId ? { organisationId } : {}),
          ...(joinOrganisationId ? { joinOrganisationId } : {}),
          ...(onItsOwn ? { onItsOwn: true } : {}),
        },
        (raw) => {
          const t = raw as { id: string; name: string };
          return { id: t.id, name: t.name };
        },
        TEAM_CREATE_UNCONFIRMED,
      ),
    update: (teamId, patch) =>
      change(`/teams/${id(teamId)}`, 'PATCH', patch, (raw) => {
        const t = raw as { id: string; name: string; organisation: string | null };
        return { id: t.id, name: t.name, organisation: t.organisation ?? null };
      }),
    remove: (teamId, ending) => change(`/teams/${id(teamId)}`, 'DELETE', ending, none),
    setDefaultSpace: (spaceId) => change('/default-space', 'PUT', { spaceId }, none),
    invite: (teamId, input) => change(`/teams/${id(teamId)}/members`, 'POST', input),
    setRole: (teamId, memberId, role) =>
      change(`/teams/${id(teamId)}/members/${id(memberId)}`, 'PATCH', { role }, none),
    removeMember: (teamId, memberId, ending) =>
      change(`/teams/${id(teamId)}/members/${id(memberId)}`, 'DELETE', ending, (raw) => {
        const r = raw as RemovedMember;
        return { teamDeleted: r.teamDeleted === true, removed: r.removed };
      }),
    resendInvite: (teamId, memberId) =>
      change(`/teams/${id(teamId)}/members/${id(memberId)}/resend`, 'POST', undefined, none),
    resetInviteLink: (teamId) => change(`/teams/${id(teamId)}/invite-link`, 'POST'),
    shareMyWork: () => change<SharedMyWork>('/my-work/share', 'POST', { accepted: true }),
    ownSpaceNameSeen: () => change('/own-space/name-seen', 'POST', undefined, none),
    clearInviteLink: (teamId) =>
      change(`/teams/${id(teamId)}/invite-link`, 'DELETE', undefined, none),
    answer: (invitationId, accept) =>
      change(
        `/invitations/${id(invitationId)}/${accept ? 'accept' : 'decline'}`,
        'POST',
        undefined,
        (raw) => {
          const r = raw as AnsweredInvitation;
          return { teamId: r.teamId, teamName: r.teamName, status: r.status };
        },
      ),
    brandKit: (teamId) => change(`/teams/${id(teamId)}/brand-kit`, 'GET', undefined, brandAnswer),
    saveBrandKit: (teamId, kit) =>
      kit
        ? change(`/teams/${id(teamId)}/brand-kit`, 'PUT', { kit }, brandAnswer)
        : change(`/teams/${id(teamId)}/brand-kit`, 'DELETE', undefined, brandAnswer),
    ownBrandKit: () => change('/brand-kit', 'GET', undefined, brandAnswer),
    saveOwnBrandKit: (kit) =>
      kit
        ? change('/brand-kit', 'PUT', { kit }, brandAnswer)
        : change('/brand-kit', 'DELETE', undefined, brandAnswer),
    setTeamLogo: (teamId, logo) =>
      change(
        `/teams/${id(teamId)}/logo`,
        logo ? 'PUT' : 'DELETE',
        logo ? { logo } : undefined,
        logoAnswer,
      ),
    setOrganisationLogo: (organisationId, logo) =>
      change(
        `/organisations/${id(organisationId)}/logo`,
        logo ? 'PUT' : 'DELETE',
        logo ? { logo } : undefined,
        logoAnswer,
      ),
  };
}

// A logo save's answer: the logo now kept, or none.
const logoAnswer = (raw: unknown): { logo: string | null } => {
  const logo = (raw as { logo?: unknown } | null)?.logo;
  return { logo: isSquareLogo(logo) ? logo : null };
};

// A kit as accounts answered it, read through the kit's parser: the tab holds a valid kit or none.
const brandAnswer = (raw: unknown): BrandKitAnswer => {
  const r = (raw ?? {}) as { kit?: unknown; canEdit?: unknown };
  return { kit: parseBrandKit(r.kit), canEdit: r.canEdit === true };
};

/** Accounts' logos read through each logo's check: a team with no logo left is dropped, and so is an organisation. */
export function readTeamLogos(raw: unknown): SpaceLogos {
  const answer = (raw ?? {}) as { logos?: unknown; organisations?: unknown };
  const out: SpaceLogos = { teams: {}, organisations: {} };
  const { logos, organisations } = answer;
  if (logos && typeof logos === 'object') {
    for (const [teamId, value] of Object.entries(logos as Record<string, unknown>)) {
      const v = (value ?? {}) as { light?: unknown; dark?: unknown; own?: unknown };
      const light = isBrandLogo(v.light) ? v.light : null;
      const dark = isBrandLogo(v.dark) ? v.dark : null;
      const own = isSquareLogo(v.own) ? v.own : null;
      if (light || dark || own) out.teams[teamId] = { light, dark, own };
    }
  }
  if (organisations && typeof organisations === 'object') {
    for (const [id, url] of Object.entries(organisations as Record<string, unknown>)) {
      if (isSquareLogo(url)) out.organisations[id] = url;
    }
  }
  return out;
}
