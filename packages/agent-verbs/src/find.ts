// The sweep of the caller's files the MCP's find_<collection> and the CLI's addressing share
// (docs/specs/015-api/mcp-server.md §4.1, docs/specs/015-api/blueprints/cli.md "Addressing"): the caller's personal
// library PLUS every shared library of the teams they've joined. A file filed into a team leaves its owner's
// personal list entirely (docs/specs/013-workspace/team-shared-*.md), so without the team sweep it would be
// invisible to the MCP: the personal GET /<collection> alone is not "the user's files".
//
// The api answers each list under the product's collection (`{ documents }`, `{ designs }`), so the types are keyed
// by it; each product binds them to its summary and folder types (its find-<collection>.ts).
import { ApiError, type ApiClient } from '@liveworkspace/api-client';
import type { AccessLevel } from '@liveworkspace/api-schema/access-levels';
import { VerbRefusal } from './define';
import type { AgentProduct } from './product';
import { isPersonal, PERSONAL, readSpaces, spaceNamed, type NamedSpace } from './spaces';

// A file as the api lists it: the fields the sweep reads. Each product's summary type is this, and more.
// `role` and `ownerName` are on what is shared with the caller alone (`shared=1`).
export type FileSummary = {
  id: string;
  name: string;
  savedAt: number;
  teamId?: string | null;
  role?: AccessLevel;
  ownerName?: string | null;
};

type Listed<C extends string, S> = { [K in C]: S[] };

export type TeamLibrary<C extends string, S> = { teamName: string } & Listed<C, S>;

// Every library the caller reaches, with its folders (a repository link's coverage, the folder picker): the
// personal one, then each joined team's.
export type Libraries<C extends string, S, F> = {
  personal: Listed<C, S> & { folders: F[] };
  teams: ({ id: string; name: string } & Listed<C, S> & { folders: F[] })[];
};

// One search hit. `library` is 'personal' or the team's name, so the calling model can tell the user where a file
// lives (and disambiguate same-named files across libraries). `archived` marks a file in that space's Archive
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Archived"), found only when asked for. `shared` marks
// one someone else shared with the caller (liveworkspace/docs/specs/021-mcp/mcp.md "Items shared with the person"), found
// only when asked for too: its library is SHARED_LIBRARY, `role` what the caller may do with it, `owner` whose it is.
export type FoundFile = {
  id: string;
  name: string;
  updatedAt: number;
  library: string;
  archived?: true;
  shared?: true;
  role?: AccessLevel;
  owner?: string;
};

// The library of what is shared with the caller: it is in none of theirs, and whose space it is in is not said.
export const SHARED_LIBRARY = 'shared';

// The most a list of what is shared is read for: one page at the index (LIST_LIMIT_MAX).
export const SHARED_READ_MAX = 200;

// What a search asks for besides its words: `archived`, what is archived in every space instead of the live libraries;
// `archivedIn`, in one space alone (a team's id or name, or `personal`); `shared`, what others shared with the caller
// instead (exactly the Explorer's Shared With Me), which goes with neither.
export type SearchOptions = { archived?: boolean; archivedIn?: string; shared?: boolean };

export function createFind<S extends FileSummary, F, C extends string>(
  product: Pick<AgentProduct<string, C>, 'collection'>,
) {
  const { collection } = product;
  type Team = Libraries<C, S, F>['teams'][number];
  const team = (id: string, name: string, files: S[], folders: F[]) =>
    ({ id, name, [collection]: files, folders }) as Team;
  const listOf = (answer: Listed<C, S>) => (answer as Record<string, S[]>)[collection]!;
  const readPersonal = (api: ApiClient) => api.json<Listed<C, S>>(`/${collection}`);

  // Each joined team's library, files and folders. Best-effort by design: the personal results must still come
  // back when the teams surface is unavailable (an older api, a race with a membership removal), so failures
  // collapse to "no team files", never an error.
  async function readTeams(api: ApiClient): Promise<Team[]> {
    let teams: NamedSpace[];
    try {
      ({ joined: teams } = await readSpaces(api));
    } catch {
      return [];
    }
    return Promise.all(
      teams.map(async (t) => {
        try {
          const answer = await api.json<Listed<C, S> & { folders: F[] }>(`/teams/${t.id}/library`);
          return team(t.id, t.name, listOf(answer), answer.folders);
        } catch {
          return team(t.id, t.name, [], []);
        }
      }),
    );
  }

  // Fetch every joined team's shared library.
  async function fetchTeamLibraries(api: ApiClient): Promise<TeamLibrary<C, S>[]> {
    const teams = await readTeams(api);
    return teams.map((t) => ({ teamName: t.name, [collection]: listOf(t) }) as TeamLibrary<C, S>);
  }

  // The personal files and folders and each joined team's, in one sweep.
  async function readLibraries(api: ApiClient): Promise<Libraries<C, S, F>> {
    const [personal, { folders }, teams] = await Promise.all([
      readPersonal(api),
      api.json<{ folders: F[] }>('/folders'),
      readTeams(api),
    ]);
    return {
      personal: { [collection]: listOf(personal), folders } as Libraries<C, S, F>['personal'],
      teams,
    };
  }

  // Pure merge + filter + rank: personal and team files together, name-matched against the query, newest saved
  // first, capped at `limit`.
  function matchFiles(
    personal: S[],
    teamLibraries: TeamLibrary<C, S>[],
    query: string | undefined,
    limit: number,
  ): FoundFile[] {
    // Every word in the name, case ignored, as the index finds them (in any order).
    const words = (query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const all: FoundFile[] = [
      ...personal.map((d) => ({ d, library: 'personal' })),
      ...teamLibraries.flatMap((lib) => listOf(lib).map((d) => ({ d, library: lib.teamName }))),
    ].map(({ d, library }) => ({ id: d.id, name: d.name, updatedAt: d.savedAt, library }));
    return all
      .filter((d) => {
        const name = d.name.toLowerCase();
        return words.every((w) => name.includes(w));
      })
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, limit);
  }

  // The joined teams' names by id, for a found file's `library`. Best-effort, as the sweep is: without them, a team's
  // file names its team by id.
  async function teamNames(api: ApiClient): Promise<Map<string, string>> {
    try {
      const { joined } = await readSpaces(api);
      return new Map(joined.map((t) => [t.id, t.name]));
    } catch {
      return new Map();
    }
  }

  // The MCP's find_<collection>: the caller's files (personal and every joined team's) whose name or folder's name
  // holds each word of `query`, newest saved first, at most `limit`, searched and capped at the index in one request
  // (`GET /<collection>?team=all&q=&limit=`), not read whole and matched here; the index ignores case beyond ASCII
  // too. A query it refuses as too long falls back to the sweep and `matchFiles`. With
  // `archived` or `archivedIn`, what is archived alone (`&archived=1`), always at the index: the sweep reads only live libraries,
  // so an archived search has no fallback, and every file it finds is `archived`.
  async function searchFiles(
    api: ApiClient,
    query: string | undefined,
    limit: number,
    options: SearchOptions = {},
  ): Promise<FoundFile[]> {
    if (options.shared) {
      if (options.archived || options.archivedIn !== undefined)
        throw new VerbRefusal({
          status: 400,
          code: 'usage',
          message:
            'shared lists what others shared with you, which has no Archive: leave archived out',
          hint: `find_${collection} with shared alone`,
        });
      return sharedFiles(api, query, limit);
    }
    const q = (query ?? '').trim();
    const archived = options.archived === true || options.archivedIn !== undefined;
    const space =
      options.archivedIn === undefined
        ? 'all'
        : isPersonal(options.archivedIn)
          ? PERSONAL
          : (await spaceNamed(api, options.archivedIn, `find_${collection}`)).id;
    const sweep = async () => {
      const [personal, teams] = await Promise.all([readPersonal(api), fetchTeamLibraries(api)]);
      return matchFiles(listOf(personal), teams, query, limit);
    };
    const params = new URLSearchParams({ team: space, limit: String(limit) });
    if (q) params.set('q', q);
    if (archived) params.set('archived', '1');
    let found: S[];
    let names: Map<string, string>;
    try {
      [found, names] = await Promise.all([
        api.json<Listed<C, S>>(`/${collection}?${params}`).then(listOf),
        teamNames(api),
      ]);
    } catch (err) {
      if (!archived && err instanceof ApiError && err.status === 400) return sweep();
      throw err;
    }
    return found.map((d) => ({
      id: d.id,
      name: d.name,
      updatedAt: d.savedAt,
      library: d.teamId ? (names.get(d.teamId) ?? d.teamId) : 'personal',
      ...(archived ? { archived: true as const } : {}),
    }));
  }

  // What others shared with the caller whose name holds each word of `query`, last opened first, at most `limit`: the
  // index's Shared With Me, asked through the product's api (`GET /<collection>?shared=1`). Every row says the caller's
  // role; one that doesn't is an api's from before `shared`, answering with the library, and is not listed as shared.
  async function sharedFiles(
    api: ApiClient,
    query?: string,
    limit = SHARED_READ_MAX,
  ): Promise<FoundFile[]> {
    const params = new URLSearchParams({ shared: '1', limit: String(limit) });
    const q = (query ?? '').trim();
    if (q) params.set('q', q);
    const found = listOf(await api.json<Listed<C, S>>(`/${collection}?${params}`));
    return found.flatMap((d) =>
      d.role
        ? [
            {
              id: d.id,
              name: d.name,
              updatedAt: d.savedAt,
              library: SHARED_LIBRARY,
              shared: true as const,
              role: d.role,
              ...(d.ownerName ? { owner: d.ownerName } : {}),
            },
          ]
        : [],
    );
  }

  // Every file the caller can reach: the personal library and each joined team's, newest first.
  async function listAllFiles(api: ApiClient): Promise<FoundFile[]> {
    const [personal, teams] = await Promise.all([readPersonal(api), fetchTeamLibraries(api)]);
    return matchFiles(listOf(personal), teams, undefined, Number.POSITIVE_INFINITY);
  }

  return {
    fetchTeamLibraries,
    readLibraries,
    matchFiles,
    searchFiles,
    sharedFiles,
    listAllFiles,
  };
}
