// livediagram's calls to GitHub's REST API (docs/specs/027-repositories/blueprints/github-diagrams.md "A sync",
// "Writing the file"). Reads take an installation token that can only read one repository; every write takes a
// person's own token. Each gives up after GITHUB_FETCH_TIMEOUT_MS. Three failures are told apart, because they mean
// different things to a kept diagram: `missing` (GitHub says there is no such thing), `refused` (this caller may
// not), and `down` (no answer, a rate limit, a shape not understood), which never moves anything. Nothing here logs
// a token, a path or a file.
import { readCappedBody } from '@liveworkspace/api-kit/request-body';
import {
  appJwt,
  field,
  GITHUB_FETCH_TIMEOUT_MS,
  githubHeaders,
  githubId,
  isFullName,
  type GithubApp,
} from '@liveworkspace/github-app';
import { cutText } from '@livediagram/document';

export type GithubFailure = 'missing' | 'refused' | 'signed_out' | 'down';
export type Answer<T> = { ok: true; value: T } | { ok: false; why: GithubFailure };

export type GithubCaller = { app: Pick<GithubApp, 'agent' | 'api'>; token: string };

const ok = <T>(value: T): Answer<T> => ({ ok: true, value });
const failed = (why: GithubFailure): { ok: false; why: GithubFailure } => ({ ok: false, why });

/** A git object id. */
export const isSha = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(value);

const BRANCH_MAX = 255;
export const isBranch = (value: unknown): value is string =>
  typeof value === 'string' && value !== '' && value.length <= BRANCH_MAX;

const LOGIN_MAX = 100;
export const loginOf = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? cutText(value, LOGIN_MAX) : null;

const TITLE_MAX = 256;
const pathOf = (path: string) => path.split('/').map(encodeURIComponent).join('/');

function whyOf(res: Response): GithubFailure {
  if (res.status === 401) return 'signed_out';
  if (res.status === 404 || res.status === 409 || res.status === 410) return 'missing';
  // A 403 is a refusal unless GitHub says it is counting: then it is not about this person at all.
  if (
    res.status === 403 &&
    res.headers.get('x-ratelimit-remaining') !== '0' &&
    !res.headers.has('retry-after')
  )
    return 'refused';
  if (res.status === 422) return 'refused';
  return 'down';
}

async function send(
  caller: GithubCaller,
  method: string,
  path: string,
  options: { body?: unknown; accept?: string } = {},
): Promise<Response | null> {
  try {
    return await fetch(`${caller.app.api}${path}`, {
      method,
      headers: {
        ...githubHeaders(caller.app, `Bearer ${caller.token}`),
        ...(options.accept ? { Accept: options.accept } : {}),
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      signal: AbortSignal.timeout(GITHUB_FETCH_TIMEOUT_MS),
    });
  } catch (err) {
    console.warn('[github-diagrams] call failed', {
      method,
      error: err instanceof Error ? err.name : 'error',
    });
    return null;
  }
}

/** One call read as `read` understands it; a body `read` answers null for is `down`. */
async function ask<T>(
  caller: GithubCaller,
  method: string,
  path: string,
  read: (body: unknown) => T | null,
  body?: unknown,
): Promise<Answer<T>> {
  const res = await send(caller, method, path, { body });
  if (!res) return failed('down');
  if (!res.ok) return failed(whyOf(res));
  let parsed: unknown;
  try {
    parsed = await res.json();
  } catch {
    return failed('down');
  }
  const value = read(parsed);
  return value === null ? failed('down') : ok(value);
}

// ---------- Reads -------------------------------------------------------------------------------------------------

export type RemoteRepository = {
  id: number;
  fullName: string;
  private: boolean;
  branch: string;
  // Whether this caller may push: the check every unlock and lock makes, as the person.
  push: boolean;
};

export function repositoryFrom(body: unknown): RemoteRepository | null {
  const id = githubId(field(body, 'id'));
  const fullName = field(body, 'full_name');
  const branch = field(body, 'default_branch');
  if (id === undefined || !isFullName(fullName) || !isBranch(branch)) return null;
  return {
    id,
    fullName,
    // Unknown reads as private: its names are then shown to fewer people, never to more.
    private: field(body, 'private') !== false,
    branch,
    // An archived repository takes no push from anyone.
    push: field(field(body, 'permissions'), 'push') === true && field(body, 'archived') !== true,
  };
}

/** By id, so a renamed or moved repository is still itself. */
export const readRepository = (c: GithubCaller, id: number): Promise<Answer<RemoteRepository>> =>
  ask(c, 'GET', `/repositories/${id}`, (body) => {
    const repo = repositoryFrom(body);
    return repo?.id === id ? repo : null;
  });

/** A branch's commit. `missing`: no such branch, or an empty repository. */
export const readBranch = (
  c: GithubCaller,
  repo: string,
  branch: string,
): Promise<Answer<string>> =>
  ask(c, 'GET', `/repos/${repo}/git/ref/heads/${pathOf(branch)}`, (body) => {
    const sha = field(field(body, 'object'), 'sha');
    return isSha(sha) ? sha : null;
  });

/** Where `head` stands against `base` in history. */
export const compareCommits = (
  c: GithubCaller,
  repo: string,
  base: string,
  head: string,
): Promise<Answer<'ahead' | 'behind' | 'identical' | 'diverged'>> =>
  ask(c, 'GET', `/repos/${repo}/compare/${base}...${head}?per_page=1`, (body) => {
    const status = field(body, 'status');
    return status === 'ahead' ||
      status === 'behind' ||
      status === 'identical' ||
      status === 'diverged'
      ? status
      : null;
  });

export type RemoteCommit = { tree: string; parents: string[]; message: string };

export const readCommit = (
  c: GithubCaller,
  repo: string,
  sha: string,
): Promise<Answer<RemoteCommit>> =>
  ask(c, 'GET', `/repos/${repo}/git/commits/${sha}`, (body) => {
    const tree = field(field(body, 'tree'), 'sha');
    const parents = field(body, 'parents');
    const message = field(body, 'message');
    if (!isSha(tree) || !Array.isArray(parents)) return null;
    return {
      tree,
      parents: parents.map((p) => field(p, 'sha')).filter(isSha),
      message: typeof message === 'string' ? message : '',
    };
  });

export type TreeEntry = { path: string; mode: string; type: string; sha: string; size: number };

/** A tree's entries. `truncated`: GitHub cut the list short, so what is missing from it is unknown. */
export const readTree = (
  c: GithubCaller,
  repo: string,
  sha: string,
  recursive = false,
): Promise<Answer<{ entries: TreeEntry[]; truncated: boolean }>> =>
  ask(c, 'GET', `/repos/${repo}/git/trees/${sha}${recursive ? '?recursive=1' : ''}`, (body) => {
    const list = field(body, 'tree');
    if (!Array.isArray(list)) return null;
    const entries: TreeEntry[] = [];
    for (const e of list) {
      const path = field(e, 'path');
      const mode = field(e, 'mode');
      const type = field(e, 'type');
      const id = field(e, 'sha');
      const size = field(e, 'size');
      if (typeof path !== 'string' || typeof mode !== 'string' || typeof type !== 'string')
        continue;
      if (!isSha(id)) continue;
      entries.push({ path, mode, type, sha: id, size: typeof size === 'number' ? size : 0 });
    }
    return { entries, truncated: field(body, 'truncated') === true };
  });

/** A blob's text, read no further than `max` bytes; `null` for one over it, or not UTF-8. */
export async function readBlob(
  c: GithubCaller,
  repo: string,
  sha: string,
  max: number,
): Promise<Answer<string | null>> {
  const res = await send(c, 'GET', `/repos/${repo}/git/blobs/${sha}`, {
    accept: 'application/vnd.github.raw+json',
  });
  if (!res) return failed('down');
  if (!res.ok) return failed(whyOf(res));
  try {
    const bytes = res.body
      ? await readCappedBody(res.body as ReadableStream<Uint8Array>, max)
      : new Uint8Array();
    if (!bytes) return ok(null);
    return ok(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
  } catch (err) {
    return err instanceof TypeError ? ok(null) : failed('down');
  }
}

/** The blob a path holds at a commit, or null when it holds no file there. */
export async function readFileBlob(
  c: GithubCaller,
  repo: string,
  path: string,
  commit: string,
): Promise<Answer<string | null>> {
  const answer = await ask<{ sha: string | null }>(
    c,
    'GET',
    `/repos/${repo}/contents/${pathOf(path)}?ref=${commit}`,
    (body) => {
      const sha = field(body, 'sha');
      return { sha: field(body, 'type') === 'file' && isSha(sha) ? sha : null };
    },
  );
  if (answer.ok) return ok(answer.value.sha);
  return answer.why === 'missing' ? ok(null) : answer;
}

/** A file's text at a commit, or null when it has none there. */
export async function readFileAt(
  c: GithubCaller,
  repo: string,
  path: string,
  commit: string,
  max: number,
): Promise<Answer<string | null>> {
  const res = await send(c, 'GET', `/repos/${repo}/contents/${pathOf(path)}?ref=${commit}`, {
    accept: 'application/vnd.github.raw+json',
  });
  if (!res) return failed('down');
  if (res.status === 404) return ok(null);
  if (!res.ok) return failed(whyOf(res));
  try {
    const bytes = res.body
      ? await readCappedBody(res.body as ReadableStream<Uint8Array>, max)
      : new Uint8Array();
    return ok(bytes ? new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes) : null);
  } catch {
    return failed('down');
  }
}

/** Whether the App is still installed: `gone` when GitHub says it is not, `down` when it does not say. */
export async function installationState(
  app: Pick<GithubApp, 'appId' | 'privateKey' | 'agent' | 'api'>,
  id: number,
  now: number,
): Promise<{ account: string; suspended: boolean } | 'gone' | 'down'> {
  let token: string;
  try {
    token = await appJwt(app, now);
  } catch (err) {
    console.error('[github-diagrams] app key unreadable', { error: String(err) });
    return 'down';
  }
  const answer = await ask({ app, token }, 'GET', `/app/installations/${id}`, (body) => {
    const account = loginOf(field(field(body, 'account'), 'login'));
    if (!account || githubId(field(body, 'id')) !== id) return null;
    return { account, suspended: field(body, 'suspended_at') != null };
  });
  if (answer.ok) return answer.value;
  return answer.why === 'missing' ? 'gone' : 'down';
}

export type RemoteInstallation = { id: number; account: string; suspended: boolean };

/** This App's installations the person can reach, as the person; the first hundred. */
export const userInstallations = (c: GithubCaller): Promise<Answer<RemoteInstallation[]>> =>
  ask(c, 'GET', '/user/installations?per_page=100', (body) => {
    const list = field(body, 'installations');
    if (!Array.isArray(list)) return null;
    return (list as unknown[]).flatMap((i) => {
      const id = githubId(field(i, 'id'));
      const account = loginOf(field(field(i, 'account'), 'login'));
      return id !== undefined && account
        ? [{ id, account, suspended: field(i, 'suspended_at') != null }]
        : [];
    });
  });

const PAGE = 100;
const PAGES_MAX = 10;

/** The installation's repositories this person can push to, at most `max`, as the person. */
export async function pushableRepositories(
  c: GithubCaller,
  installationId: number,
  max: number,
): Promise<Answer<RemoteRepository[]>> {
  const out = new Map<number, RemoteRepository>();
  for (let page = 1; page <= PAGES_MAX && out.size < max; page += 1) {
    const answer = await ask(
      c,
      'GET',
      `/user/installations/${installationId}/repositories?per_page=${PAGE}&page=${page}`,
      (body) => {
        const list = field(body, 'repositories');
        return Array.isArray(list) ? (list as unknown[]) : null;
      },
    );
    if (!answer.ok) return answer;
    for (const r of answer.value) {
      const repo = repositoryFrom(r);
      if (repo?.push && out.size < max) out.set(repo.id, repo);
    }
    if (answer.value.length < PAGE) break;
  }
  return ok([...out.values()]);
}

export type LastChange = { commit: string; by: string | null; at: number | null };

/** The last commit on `from` that touched `path`: who to name for a change. Null when there is none. */
export const readLastChange = (
  c: GithubCaller,
  repo: string,
  path: string,
  from: string,
): Promise<Answer<LastChange | null>> =>
  ask<{ change: LastChange | null }>(
    c,
    'GET',
    `/repos/${repo}/commits?path=${encodeURIComponent(path)}&sha=${from}&per_page=1`,
    (body) => {
      if (!Array.isArray(body)) return null;
      const last: unknown = body[0];
      const sha = field(last, 'sha');
      if (!isSha(sha)) return { change: null };
      const commit = field(last, 'commit');
      const date = field(field(commit, 'committer'), 'date');
      const at = typeof date === 'string' ? Date.parse(date) : NaN;
      return {
        change: {
          commit: sha,
          by:
            loginOf(field(field(last, 'author'), 'login')) ??
            loginOf(field(field(commit, 'author'), 'name')),
          at: Number.isFinite(at) ? at : null,
        },
      };
    },
  ).then((a) => (a.ok ? ok(a.value.change) : a));

export type RemotePull = {
  number: number;
  title: string;
  state: 'open' | 'closed' | 'merged';
  head: string;
  // GitHub works it out in its own time: null while it does.
  mergeable: boolean | null;
};

export function pullFrom(body: unknown): RemotePull | null {
  const number = githubId(field(body, 'number'));
  const head = field(field(body, 'head'), 'sha');
  const state = field(body, 'state');
  const title = field(body, 'title');
  const mergeable = field(body, 'mergeable');
  if (number === undefined || !isSha(head) || (state !== 'open' && state !== 'closed')) return null;
  return {
    number,
    title: typeof title === 'string' ? cutText(title, TITLE_MAX) : '',
    state: field(body, 'merged') === true ? 'merged' : state,
    head,
    mergeable: typeof mergeable === 'boolean' ? mergeable : null,
  };
}

export const readPull = (
  c: GithubCaller,
  repo: string,
  number: number,
): Promise<Answer<RemotePull>> =>
  ask(c, 'GET', `/repos/${repo}/pulls/${number}`, (body) => {
    const pull = pullFrom(body);
    return pull?.number === number ? pull : null;
  });

/** The open pull request from `branch`, or null for none. */
export const findPull = (
  c: GithubCaller,
  repo: string,
  branch: string,
): Promise<Answer<RemotePull | null>> =>
  ask<{ pull: RemotePull | null }>(
    c,
    'GET',
    `/repos/${repo}/pulls?state=open&per_page=1&head=${encodeURIComponent(`${repo.split('/')[0]}:${branch}`)}`,
    (body) => (Array.isArray(body) ? { pull: body.length > 0 ? pullFrom(body[0]) : null } : null),
  ).then((a) => (a.ok ? ok(a.value.pull) : a));

// ---------- Writes: always with a person's own token, never the App's ----------------------------------------------

const shaFrom = (body: unknown): string | null => {
  const sha = field(body, 'sha');
  return isSha(sha) ? sha : null;
};

export const createBlob = (c: GithubCaller, repo: string, content: string) =>
  ask(c, 'POST', `/repos/${repo}/git/blobs`, shaFrom, { content, encoding: 'utf-8' });

export const createTree = (
  c: GithubCaller,
  repo: string,
  base: string,
  files: readonly { path: string; sha: string }[],
) =>
  ask(c, 'POST', `/repos/${repo}/git/trees`, shaFrom, {
    base_tree: base,
    tree: files.map((f) => ({ path: f.path, mode: '100644', type: 'blob', sha: f.sha })),
  });

export const createCommit = (
  c: GithubCaller,
  repo: string,
  commit: { message: string; tree: string; parent: string },
) =>
  ask(c, 'POST', `/repos/${repo}/git/commits`, shaFrom, {
    message: commit.message,
    tree: commit.tree,
    parents: [commit.parent],
  });

/** A new branch at `sha`. `refused` when one of that name exists. */
export const createBranch = (c: GithubCaller, repo: string, branch: string, sha: string) =>
  ask(c, 'POST', `/repos/${repo}/git/refs`, () => true, { ref: `refs/heads/${branch}`, sha });

/** The branch moved forward to `sha`, never forced: a branch someone else moved refuses. */
export const moveBranch = (c: GithubCaller, repo: string, branch: string, sha: string) =>
  ask(c, 'PATCH', `/repos/${repo}/git/refs/heads/${pathOf(branch)}`, () => true, {
    sha,
    force: false,
  });

export const createPull = (
  c: GithubCaller,
  repo: string,
  pull: { title: string; body: string; head: string; base: string },
) => ask(c, 'POST', `/repos/${repo}/pulls`, pullFrom, pull);
