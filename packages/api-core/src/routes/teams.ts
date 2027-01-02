// The caller's teams (from its token: liveworkspace manages them), a team's library, for API clients
// (index-adapters.ts), and a team's people, for the editor's assignee picker and @-mention list (each product's
// docs/specs/012-collaboration/assigned-actions.md, comment-mentions.md). Making a team is the one write:
// liveworkspace makes it for the person signed in (team-create.ts). Renaming and deleting a team, invitations, roles
// and leaving are liveworkspace.app's. Each api's `routes/teams.ts` binds this once.

import { otherSpaces, ownSpaceOf } from '@liveworkspace/api-schema/own-space';
import type { TeamListItem, TeamMember } from '@liveworkspace/api-schema/teams';
import type { TeamPerson } from '@liveworkspace/auth-client';
import { accountsTeamReader, createTeamAccess } from '@liveworkspace/index-app';
import type { ItemRouteContext } from './access';

export type TeamRouteBindings<C extends ItemRouteContext<unknown>, Client, I, F> = {
  /** The name a team's library gives its items (`designs`). */
  collection: string;
  json: (body: unknown, init?: ResponseInit) => Response;
  notFound: () => Response;
  requireOwner: (ctx: C) => string | Response;
  createTeam: (ctx: C) => Promise<Response>;
  /** The invitations waiting for the caller, answered on liveworkspace.app, at the path the product names; null where
   *  the editor asks nothing here. The product compares the segment itself, so its parity test reads the literal. */
  invites: {
    at: (segments: readonly string[]) => boolean;
    answer: (ctx: C, owner: string) => Promise<Response>;
  } | null;
  /** Whether the list says which space is the caller's own. */
  saysOwnSpace: boolean;
  /** Whether this path's `/teams/:id/members` names no team at all (`not_found`), where any other id is a team nobody
   *  is in (`team_not_found`). */
  namesNoTeam: (segments: readonly string[]) => boolean;
  /** The team notices this api answers here (`/teams/:id/<name>`, any method), for somebody in the team; null for a
   *  product whose notices are its items' own routes. */
  notices: {
    names: ReadonlySet<string>;
    handle: (ctx: C, teamId: string, owner: string) => Promise<Response | null>;
  } | null;
  accountsOf: (env: C['env']) => Parameters<typeof accountsTeamReader>[0];
  teamPeople: (env: C['env'], teamId: string) => Promise<TeamPerson[] | null>;
  index: {
    clientFor: (ctx: C) => Client | Response;
    listItems: (client: Client, teamId: string) => Promise<I[]>;
    listFolders: (client: Client, teamId: string) => Promise<F[]>;
    summaryOf: (item: I) => unknown;
    folderOf: (folder: F) => unknown;
    refusal: (err: unknown) => Response;
  };
};

/** GET /api/teams, /api/teams/invites, /api/teams/:id/library and /api/teams/:id/members. */
export function createTeamRoutes<C extends ItemRouteContext<unknown>, Client extends object, I, F>(
  b: TeamRouteBindings<C, Client, I, F>,
) {
  const { json, notFound, index } = b;
  // Team access as every app on the index has it (@liveworkspace/index-app teams.ts): the token's claim, and accounts
  // for a team made or joined since it was minted.
  const teamAccess = createTeamAccess();

  const inTeam = (ctx: C, owner: string, teamId: string): Promise<boolean> =>
    teamAccess.inTeam(accountsTeamReader(b.accountsOf(ctx.env)), owner, ctx.teams ?? null, teamId);
  // Whether somebody who isn't one of its people entered the team as its organisation's admin. What `inTeam` just asked
  // accounts is remembered, so this asks nothing more.
  const entered = async (ctx: C, owner: string, teamId: string): Promise<boolean> =>
    (
      await teamAccess.teamsOf(accountsTeamReader(b.accountsOf(ctx.env)), owner, ctx.teams, teamId)
    ).some((t) => t.id === teamId && t.via === 'organisation');

  return async function handleTeams(ctx: C): Promise<Response> {
    const { request, segments } = ctx;
    if (segments.length === 2 && request.method === 'POST') return b.createTeam(ctx);
    const reads = request.method === 'GET';
    // A product whose notices are here answers a write its caller first, whatever the path.
    if (!reads && !b.notices) return notFound();
    const owner = b.requireOwner(ctx);
    if (owner instanceof Response) return owner;
    if (b.notices && segments.length === 4 && b.notices.names.has(segments[3]!)) {
      const teamId = segments[2]!;
      if (!(await inTeam(ctx, owner, teamId))) return notFound();
      return (await b.notices.handle(ctx, teamId, owner)) ?? notFound();
    }
    if (!reads) return notFound();
    if (segments.length === 2) return json(teamList(ctx));
    if (b.invites && segments.length === 3 && b.invites.at(segments)) {
      return b.invites.answer(ctx, owner);
    }
    if (segments.length === 4 && segments[3] === 'library') {
      return library(ctx, owner, segments[2]!);
    }
    if (segments.length === 4 && segments[3] === 'members' && !b.namesNoTeam(segments)) {
      return members(ctx, owner, segments[2]!);
    }
    return notFound();
  };

  // Beside their own space, whose files are their own to every list (liveworkspace own-space.md).
  function teamList(ctx: C) {
    const teams: TeamListItem[] = otherSpaces(ctx.teams).map((t) => ({
      id: t.id,
      name: t.name,
      organisation: null,
      createdAt: 0,
      updatedAt: 0,
      myRole: t.role,
      memberCount: 0,
    }));
    return b.saysOwnSpace ? { teams, own: ownSpaceOf(ctx.teams) } : { teams };
  }

  async function library(ctx: C, owner: string, teamId: string): Promise<Response> {
    if (!(await inTeam(ctx, owner, teamId))) return notFound();
    const client = index.clientFor(ctx);
    if (client instanceof Response) return client;
    try {
      const [items, folders] = await Promise.all([
        index.listItems(client, teamId),
        index.listFolders(client, teamId),
      ]);
      return json({
        [b.collection]: items.map(index.summaryOf),
        folders: folders.map(index.folderOf),
      });
    } catch (err) {
      return index.refusal(err);
    }
  }

  // A team's joined and invited people, for someone in it (never an API token: the people are not part of the public
  // API). Their names are accounts' profiles; an invited person's is null until they join. A token is as old as its last
  // minting, so the list itself says whether the caller is still one of them (own-space.md "Who is offered, and who is
  // told"): somebody removed hears what somebody never in it does.
  async function members(ctx: C, owner: string, teamId: string): Promise<Response> {
    // A team the caller is not in answers as missing, by name, whoever asks.
    const noTeam = () => json({ error: 'team_not_found' }, { status: 404 });
    if (ctx.token || !(await inTeam(ctx, owner, teamId))) return noTeam();
    const people = await b.teamPeople(ctx.env, teamId);
    if (!people) return noTeam();
    const joined = people.some((p) => p.userId === owner && p.status === 'joined');
    if (!joined && !(await entered(ctx, owner, teamId))) return noTeam();
    const list: TeamMember[] = people.map((p) => ({
      id: p.id,
      teamId,
      userId: p.userId,
      email: p.email,
      role: p.role,
      status: p.status,
      name: p.name,
      // Their chosen presence colour, null for Automatic (the picker and assignee dots wear it).
      color: p.color ?? null,
      createdAt: 0,
      updatedAt: 0,
    }));
    return json({ members: list });
  }
}
