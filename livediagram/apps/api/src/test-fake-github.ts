// A GitHub in memory, for diagrams kept in GitHub (docs/specs/027-repositories/github-diagrams.md): git objects with
// their real shas, branches, pull requests that conflict and merge file by file, people with and without push access,
// an App installation, and the webhooks it would send. The tests call it through a stubbed `fetch`; `pnpm --filter
// @livediagram/api fake-github` serves it on localhost for the whole app (scripts/fake-github.ts). It answers only what
// livediagram asks, as GitHub's REST API answers it. One file with no imports of ours, so node runs it as it is. Not a
// `.test.ts` file, so vitest doesn't collect it.
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';

type Tree = Map<string, { mode: string; sha: string }>;
type Commit = {
  sha: string;
  // Every file, by its path from the root.
  files: Tree;
  tree: string;
  parents: string[];
  message: string;
  by: string;
  at: number;
};
type Pull = {
  number: number;
  title: string;
  body: string;
  by: string;
  branch: string;
  // The branch's head as last pushed, kept when the branch goes.
  head: string;
  state: 'open' | 'closed' | 'merged';
};
export type FakeRepository = {
  id: number;
  fullName: string;
  private: boolean;
  branch: string;
  commits: Map<string, Commit>;
  blobs: Map<string, string>;
  // Trees by sha: the files under it, by path from there.
  trees: Map<string, Tree>;
  refs: Map<string, string>;
  pulls: Pull[];
  // Who can push, and who can only read; anyone reads a public one.
  push: Set<string>;
  read: Set<string>;
};
export type FakeDelivery = { event: string; id: string; payload: Record<string, unknown> };
type Session = { login: string; token: string; refresh: string };

const BLOB = '100644';
const bytes = (text: string): number => new TextEncoder().encode(text).byteLength;
const sha1 = (type: string, body: string): string =>
  createHash('sha1')
    .update(`${type} ${new TextEncoder().encode(body).byteLength}\0${body}`)
    .digest('hex');

export class FakeGithub {
  readonly app = {
    id: '4242',
    slug: 'livediagram-test',
    clientId: 'Iv1.livediagram',
    clientSecret: 'fake-client-secret',
    webhookSecret: 'fake-webhook-secret',
  };
  installation: {
    id: number;
    account: string;
    suspended: boolean;
    repositories: Set<number>;
  } | null = null;
  readonly repositories = new Map<number, FakeRepository>();
  readonly people = new Set<string>();
  // Every request, as `METHOD /path` and who asked: `app`, `installation`, a login or null.
  readonly calls: { method: string; path: string; as: string | null; body: unknown }[] = [];
  // Every delivery, in order; `onDelivery` hears each as it is made.
  readonly deliveries: FakeDelivery[] = [];
  onDelivery: (d: FakeDelivery) => void = () => {};
  // Answers every request with this status while set, as an outage does.
  down: number | null = null;
  // Mergeable is worked out in its own time: null this many more reads.
  mergeableAfter = 0;
  // Refuses the next writes to a pull request's branch or list, by path fragment.
  refuse: string | null = null;
  now = (): number => Date.now();

  private readonly codes = new Map<string, string>();
  private readonly sessions = new Map<string, Session>();
  private readonly installationTokens = new Map<
    string,
    { repositories: Set<number> | null; permissions: Record<string, string> }
  >();
  private nextRepository = 9001;

  // ---------- The world -------------------------------------------------------------------------------------------

  addPerson(login: string): string {
    this.people.add(login);
    return login;
  }

  addRepository(
    fullName: string,
    files: Record<string, string>,
    opts: {
      private?: boolean;
      branch?: string;
      push?: string[];
      read?: string[];
      by?: string;
    } = {},
  ): FakeRepository {
    const repo: FakeRepository = {
      id: this.nextRepository++,
      fullName,
      private: opts.private ?? false,
      branch: opts.branch ?? 'main',
      commits: new Map(),
      blobs: new Map(),
      trees: new Map(),
      refs: new Map(),
      pulls: [],
      push: new Set(opts.push ?? []),
      read: new Set(opts.read ?? []),
    };
    this.repositories.set(repo.id, repo);
    const tree: Tree = new Map();
    for (const [path, text] of Object.entries(files))
      tree.set(path, { mode: BLOB, sha: this.blob(repo, text) });
    const first = this.commit(
      repo,
      tree,
      [],
      'First commit',
      opts.by ?? opts.push?.[0] ?? 'someone',
    );
    repo.refs.set(repo.branch, first.sha);
    return repo;
  }

  install(repo: FakeRepository, id = 777): number {
    this.installation ??= {
      id,
      account: repo.fullName.split('/')[0]!,
      suspended: false,
      repositories: new Set(),
    };
    this.installation.repositories.add(repo.id);
    return this.installation.id;
  }

  uninstall(): void {
    const id = this.installation?.id;
    this.installation = null;
    this.installationTokens.clear();
    this.deliver('installation', { action: 'deleted', installation: { id } });
  }

  removeFromInstallation(repo: FakeRepository): void {
    this.installation?.repositories.delete(repo.id);
    this.deliver('installation_repositories', {
      action: 'removed',
      installation: { id: this.installation?.id },
    });
  }

  text(repo: FakeRepository, path: string, ref = repo.branch): string | null {
    const commit = repo.commits.get(repo.refs.get(ref) ?? ref);
    const entry = commit?.files.get(path);
    return entry ? repo.blobs.get(entry.sha)! : null;
  }

  /** A commit on a branch, as somebody pushing it makes one; a null text deletes the file. */
  push(
    repo: FakeRepository,
    files: Record<string, string | null>,
    opts: { branch?: string; by?: string; message?: string; mode?: string } = {},
  ): string {
    const branch = opts.branch ?? repo.branch;
    const parent = repo.commits.get(repo.refs.get(branch)!)!;
    const tree: Tree = new Map(parent.files);
    for (const [path, text] of Object.entries(files)) {
      if (text === null) tree.delete(path);
      else tree.set(path, { mode: opts.mode ?? BLOB, sha: this.blob(repo, text) });
    }
    const by = opts.by ?? 'someone';
    const commit = this.commit(repo, tree, [parent.sha], opts.message ?? 'Change', by);
    this.moved(repo, branch, commit.sha);
    return commit.sha;
  }

  merge(repo: FakeRepository, number: number, by = 'someone'): string {
    const pull = repo.pulls.find((p) => p.number === number)!;
    const tree = this.merged(repo, pull);
    if (!tree) throw new Error(`#${number} conflicts`);
    const main = repo.refs.get(repo.branch)!;
    const commit = this.commit(repo, tree, [main, pull.head], `Merge #${number}`, by);
    pull.state = 'merged';
    this.moved(repo, repo.branch, commit.sha);
    this.pullEvent(repo, pull, 'closed');
    return commit.sha;
  }

  close(repo: FakeRepository, number: number): void {
    const pull = repo.pulls.find((p) => p.number === number)!;
    pull.state = 'closed';
    this.pullEvent(repo, pull, 'closed');
  }

  conflicts(repo: FakeRepository, pull: Pull): boolean {
    return this.merged(repo, pull) === null;
  }

  /** Signs a person in, as the OAuth page does: the code to come back with. */
  code(login: string): string {
    const code = randomBytes(10).toString('hex');
    this.codes.set(code, login);
    return code;
  }

  /** Ends a person's sign-in at GitHub, as revoking the App does. */
  signOut(login: string): void {
    for (const [key, s] of this.sessions) if (s.login === login) this.sessions.delete(key);
  }

  /** The headers and body of a delivery, signed as GitHub signs it. */
  signed(d: FakeDelivery): { headers: Record<string, string>; body: string } {
    const body = JSON.stringify(d.payload);
    const mac = createHmac('sha256', this.app.webhookSecret).update(body).digest('hex');
    return {
      body,
      headers: {
        'Content-Type': 'application/json',
        'X-GitHub-Event': d.event,
        'X-GitHub-Delivery': d.id,
        'X-Hub-Signature-256': `sha256=${mac}`,
      },
    };
  }

  private deliver(event: string, payload: Record<string, unknown>): void {
    const d = { event, id: randomUUID(), payload };
    this.deliveries.push(d);
    this.onDelivery(d);
  }

  private repositoryPayload(repo: FakeRepository) {
    return {
      repository: { id: repo.id, full_name: repo.fullName, default_branch: repo.branch },
      installation: { id: this.installation?.id },
    };
  }

  private pullEvent(repo: FakeRepository, pull: Pull, action: string): void {
    this.deliver('pull_request', { action, number: pull.number, ...this.repositoryPayload(repo) });
  }

  private moved(repo: FakeRepository, branch: string, sha: string): void {
    repo.refs.set(branch, sha);
    this.deliver('push', { ref: `refs/heads/${branch}`, ...this.repositoryPayload(repo) });
    for (const pull of repo.pulls)
      if (pull.branch === branch && pull.state === 'open') {
        pull.head = sha;
        this.pullEvent(repo, pull, 'synchronize');
      }
  }

  // ---------- Git -------------------------------------------------------------------------------------------------

  private blob(repo: FakeRepository, text: string): string {
    const sha = sha1('blob', text);
    repo.blobs.set(sha, text);
    return sha;
  }

  // A tree and every tree under it.
  private tree(repo: FakeRepository, files: Tree): string {
    const listing = [...files].sort(([a], [b]) => (a < b ? -1 : 1));
    const sha = sha1('tree', listing.map(([p, e]) => `${e.mode} ${p}\0${e.sha}`).join('\n'));
    if (repo.trees.has(sha)) return sha;
    repo.trees.set(sha, new Map(listing));
    for (const dir of new Set(
      listing.filter(([p]) => p.includes('/')).map(([p]) => p.split('/')[0]!),
    ))
      this.tree(repo, under(files, dir));
    return sha;
  }

  private commit(
    repo: FakeRepository,
    files: Tree,
    parents: string[],
    message: string,
    by: string,
  ): Commit {
    const tree = this.tree(repo, files);
    const at = this.now();
    const salt = repo.commits.size;
    const sha = sha1('commit', `${tree}\n${parents.join()}\n${message}\n${by}\n${at}\n${salt}`);
    const commit = { sha, files, tree, parents, message, by, at };
    repo.commits.set(sha, commit);
    return commit;
  }

  private history(repo: FakeRepository, from: string): string[] {
    const seen: string[] = [];
    const queue = [from];
    for (let sha = queue.shift(); sha; sha = queue.shift()) {
      if (seen.includes(sha)) continue;
      seen.push(sha);
      queue.push(...repo.commits.get(sha)!.parents);
    }
    return seen;
  }

  // Main with the pull request's files, or null when both changed the same one.
  private merged(repo: FakeRepository, pull: Pull): Tree | null {
    const main = repo.commits.get(repo.refs.get(repo.branch)!)!;
    const head = repo.commits.get(pull.head)!;
    const known = new Set(this.history(repo, main.sha));
    const base = repo.commits.get(this.history(repo, head.sha).find((s) => known.has(s))!)!;
    const out: Tree = new Map(main.files);
    for (const path of new Set([...base.files.keys(), ...head.files.keys()])) {
      const [was, theirs, ours] = [base, head, main].map((c) => c.files.get(path)?.sha);
      if (theirs === was || theirs === ours) continue;
      if (ours !== was) return null;
      const entry = head.files.get(path);
      if (entry) out.set(path, entry);
      else out.delete(path);
    }
    return out;
  }

  // ---------- The API ---------------------------------------------------------------------------------------------

  /** Answers a request to either address: `path` is what follows the API's or the site's origin. */
  async handle(method: string, path: string, headers: Headers, text: string): Promise<Response> {
    const url = new URL(path, 'https://github.test');
    const body: unknown = text ? JSON.parse(text) : undefined;
    const auth = headers.get('Authorization') ?? '';
    const token = auth.replace(/^\w+ /, '');
    const session = this.sessions.get(token);
    const inst = this.installationTokens.get(token);
    const as =
      session?.login ?? (inst ? 'installation' : auth.startsWith('Bearer ey') ? 'app' : null);
    this.calls.push({ method, path: `${url.pathname}${url.search}`, as, body });
    if (this.down !== null) return answer({ message: 'Unavailable' }, this.down);
    if (this.refuse && method !== 'GET' && url.pathname.includes(this.refuse))
      return answer({ message: 'Resource not accessible' }, 403);
    const parts = url.pathname.split('/').slice(1).map(decodeURIComponent);

    if (url.pathname === '/login/oauth/access_token')
      return this.exchange(body as Record<string, string>);
    if (parts[0] === 'applications') {
      this.sessions.delete((body as { access_token: string }).access_token);
      return new Response(null, { status: 204 });
    }
    if (parts[0] === 'app' && parts[1] === 'installations') return this.appDoor(as, parts, body);
    if (as === null || as === 'app') return answer({ message: 'Bad credentials' }, 401);
    if (url.pathname === '/user') return answer({ login: as });
    if (parts[0] === 'user') return this.userDoor(as, parts);

    const repo = [...this.repositories.values()].find((r) =>
      parts[0] === 'repositories'
        ? String(r.id) === parts[1]
        : r.fullName === `${parts[1]}/${parts[2]}`,
    );
    if (!repo || !this.reads(repo, as, inst)) return answer({ message: 'Not Found' }, 404);
    if (parts[0] === 'repositories') return answer(this.repositoryBody(repo, as));
    const writes = method !== 'GET';
    if (writes && inst) return answer({ message: 'Resource not accessible by integration' }, 403);
    if (writes && !repo.push.has(as)) return answer({ message: 'Not Found' }, 404);
    return this.repositoryDoor(
      repo,
      method,
      parts.slice(3),
      url,
      body as Record<string, unknown>,
      as,
      headers,
    );
  }

  private reads(
    repo: FakeRepository,
    as: string,
    inst: { repositories: Set<number> | null } | undefined,
  ): boolean {
    if (inst) {
      const reach =
        this.installation?.repositories.has(repo.id) === true && !this.installation.suspended;
      return reach && (inst.repositories === null || inst.repositories.has(repo.id));
    }
    return !repo.private || repo.push.has(as) || repo.read.has(as);
  }

  private repositoryBody(repo: FakeRepository, as: string) {
    return {
      id: repo.id,
      full_name: repo.fullName,
      private: repo.private,
      default_branch: repo.branch,
      permissions: { admin: false, push: repo.push.has(as), pull: true },
    };
  }

  private exchange(body: Record<string, string>): Response {
    if (body.client_secret !== this.app.clientSecret)
      return answer({ error: 'incorrect_client_credentials' });
    let login: string | undefined;
    if (body.grant_type === 'refresh_token') {
      const old = [...this.sessions.entries()].find(([, s]) => s.refresh === body.refresh_token);
      login = old?.[1].login;
      if (old) this.sessions.delete(old[0]);
    } else {
      login = this.codes.get(body.code!);
      this.codes.delete(body.code!);
    }
    if (!login) return answer({ error: 'bad_verification_code' });
    const session = {
      login,
      token: `ghu_${randomBytes(12).toString('hex')}`,
      refresh: `ghr_${randomBytes(12).toString('hex')}`,
    };
    this.sessions.set(session.token, session);
    return answer({
      access_token: session.token,
      expires_in: 28_800,
      refresh_token: session.refresh,
      refresh_token_expires_in: 15_897_600,
    });
  }

  private appDoor(as: string | null, parts: string[], body: unknown): Response {
    if (as !== 'app') return answer({ message: 'Bad credentials' }, 401);
    const inst = this.installation;
    if (!inst || String(inst.id) !== parts[2]) return answer({ message: 'Not Found' }, 404);
    if (parts[3] !== 'access_tokens')
      return answer({
        id: inst.id,
        account: { login: inst.account },
        suspended_at: inst.suspended ? new Date(0).toISOString() : null,
      });
    if (inst.suspended) return answer({ message: 'This installation has been suspended' }, 403);
    const ask = body as { repository_ids?: number[]; permissions?: Record<string, string> };
    if (ask.repository_ids?.some((id) => !inst.repositories.has(id)))
      return answer({ message: 'Unprocessable' }, 422);
    const token = `ghs_${randomBytes(12).toString('hex')}`;
    this.installationTokens.set(token, {
      repositories: ask.repository_ids ? new Set(ask.repository_ids) : null,
      permissions: ask.permissions ?? {},
    });
    return answer({ token }, 201);
  }

  private userDoor(as: string, parts: string[]): Response {
    const inst = this.installation;
    const mine = inst
      ? [...inst.repositories]
          .map((id) => this.repositories.get(id)!)
          .filter((r) => this.reads(r, as, undefined))
      : [];
    if (parts.length === 2) {
      const list =
        inst && mine.length > 0
          ? [{ id: inst.id, account: { login: inst.account }, suspended_at: null }]
          : [];
      return answer({ total_count: list.length, installations: list });
    }
    if (!inst || String(inst.id) !== parts[2]) return answer({ message: 'Not Found' }, 404);
    return answer({
      total_count: mine.length,
      repositories: mine.map((r) => this.repositoryBody(r, as)),
    });
  }

  private repositoryDoor(
    repo: FakeRepository,
    method: string,
    parts: string[],
    url: URL,
    body: Record<string, unknown>,
    as: string,
    headers: Headers,
  ): Response {
    const none = () => answer({ message: 'Not Found' }, 404);
    const [door, kind, ...rest] = parts;
    const raw = headers.get('Accept')?.includes('raw') === true;
    if (door === 'git') {
      if (kind === 'ref' || kind === 'refs') {
        const branch = rest.slice(1).join('/');
        if (method === 'GET') {
          const sha = repo.refs.get(branch);
          return sha ? answer({ object: { sha, type: 'commit' } }) : none();
        }
        const sha = String(body.sha);
        if (!repo.commits.has(sha)) return answer({ message: 'Object does not exist' }, 422);
        if (method === 'POST') {
          const name = String(body.ref).replace('refs/heads/', '');
          if (repo.refs.has(name)) return answer({ message: 'Reference already exists' }, 422);
          this.moved(repo, name, sha);
          return answer({ object: { sha } }, 201);
        }
        const at = repo.refs.get(branch);
        if (!at) return answer({ message: 'Reference does not exist' }, 422);
        if (body.force !== true && !this.history(repo, sha).includes(at))
          return answer({ message: 'Update is not a fast forward' }, 422);
        this.moved(repo, branch, sha);
        return answer({ object: { sha } });
      }
      if (kind === 'commits' && method === 'GET') {
        const c = repo.commits.get(rest[0]!);
        return c
          ? answer({
              sha: c.sha,
              tree: { sha: c.tree },
              parents: c.parents.map((sha) => ({ sha })),
              message: c.message,
            })
          : none();
      }
      if (kind === 'commits') {
        const files = repo.trees.get(String(body.tree));
        if (!files) return answer({ message: 'Tree does not exist' }, 422);
        const c = this.commit(repo, files, body.parents as string[], String(body.message), as);
        return answer({ sha: c.sha }, 201);
      }
      if (kind === 'trees' && method === 'GET') {
        const files = repo.trees.get(rest[0]!);
        return files
          ? answer(this.treeBody(repo, files, url.searchParams.has('recursive')))
          : none();
      }
      if (kind === 'trees') {
        const files: Tree = new Map(repo.trees.get(String(body.base_tree)) ?? []);
        for (const f of body.tree as { path: string; mode: string; sha: string }[])
          files.set(f.path, { mode: f.mode, sha: f.sha });
        return answer({ sha: this.tree(repo, files) }, 201);
      }
      if (kind === 'blobs' && method === 'POST')
        return answer({ sha: this.blob(repo, String(body.content)) }, 201);
      const text = repo.blobs.get(rest[0]!);
      return text === undefined ? none() : new Response(text);
    }
    if (door === 'contents') {
      const ref = url.searchParams.get('ref') ?? repo.branch;
      const commit = repo.commits.get(repo.refs.get(ref) ?? ref);
      const entry = commit?.files.get([kind, ...rest].join('/'));
      if (!entry) return none();
      return raw
        ? new Response(repo.blobs.get(entry.sha))
        : answer({
            type: 'file',
            sha: entry.sha,
            size: bytes(repo.blobs.get(entry.sha)!),
          });
    }
    if (door === 'compare') {
      const [base, head] = [kind!, ...rest].join('/').split('...') as [string, string];
      if (!repo.commits.has(base) || !repo.commits.has(head)) return none();
      const ahead = this.history(repo, head).includes(base);
      const behind = this.history(repo, base).includes(head);
      return answer({
        status: base === head ? 'identical' : ahead ? 'ahead' : behind ? 'behind' : 'diverged',
      });
    }
    if (door === 'commits') {
      const path = url.searchParams.get('path') ?? '';
      const last = this.lastChange(repo, path, url.searchParams.get('sha') ?? '');
      return answer(
        last
          ? [
              {
                sha: last.sha,
                author: { login: last.by },
                commit: {
                  author: { name: last.by },
                  committer: { date: new Date(last.at).toISOString() },
                },
              },
            ]
          : [],
      );
    }
    if (door === 'pulls') return this.pullDoor(repo, method, kind, url, body, as);
    return none();
  }

  private treeBody(repo: FakeRepository, files: Tree, recursive: boolean) {
    const tree: { path: string; mode: string; type: string; sha: string; size?: number }[] = [];
    for (const [path, e] of files)
      if (recursive || !path.includes('/'))
        tree.push({
          path,
          mode: e.mode,
          type: 'blob',
          sha: e.sha,
          size: bytes(repo.blobs.get(e.sha) ?? ''),
        });
    for (const dir of new Set(
      [...files.keys()].filter((p) => p.includes('/')).map((p) => p.split('/')[0]!),
    ))
      tree.push({
        path: dir,
        mode: '040000',
        type: 'tree',
        sha: this.tree(repo, under(files, dir)),
      });
    return { tree, truncated: false };
  }

  private lastChange(repo: FakeRepository, path: string, from: string): Commit | null {
    let at = repo.commits.get(repo.refs.get(from) ?? from);
    while (at) {
      const parent = at.parents[0] === undefined ? undefined : repo.commits.get(at.parents[0]);
      if (at.files.get(path)?.sha !== parent?.files.get(path)?.sha) return at;
      at = parent;
    }
    return null;
  }

  private pullBody(repo: FakeRepository, pull: Pull) {
    const settling = this.mergeableAfter > 0;
    if (settling) this.mergeableAfter -= 1;
    return {
      number: pull.number,
      title: pull.title,
      state: pull.state === 'open' ? 'open' : 'closed',
      merged: pull.state === 'merged',
      head: { sha: pull.head, ref: pull.branch },
      mergeable: pull.state !== 'open' || settling ? null : !this.conflicts(repo, pull),
    };
  }

  private pullDoor(
    repo: FakeRepository,
    method: string,
    number: string | undefined,
    url: URL,
    body: Record<string, unknown>,
    as: string,
  ): Response {
    if (number !== undefined) {
      const pull = repo.pulls.find((p) => String(p.number) === number);
      return pull ? answer(this.pullBody(repo, pull)) : answer({ message: 'Not Found' }, 404);
    }
    if (method === 'GET') {
      const branch = url.searchParams.get('head')?.split(':')[1];
      return answer(
        repo.pulls
          .filter((p) => p.state === 'open' && p.branch === branch)
          .map((p) => this.pullBody(repo, p)),
      );
    }
    const head = repo.refs.get(String(body.head));
    if (!head) return answer({ message: 'Validation Failed' }, 422);
    const pull: Pull = {
      number: 100 + repo.pulls.length + 1,
      title: String(body.title),
      body: String(body.body),
      by: as,
      branch: String(body.head),
      head,
      state: 'open',
    };
    repo.pulls.push(pull);
    this.pullEvent(repo, pull, 'opened');
    return answer(this.pullBody(repo, pull), 201);
  }
}

const under = (files: Tree, dir: string): Tree =>
  new Map(
    [...files].flatMap(([p, e]) =>
      p.startsWith(`${dir}/`) ? [[p.slice(dir.length + 1), e] as const] : [],
    ),
  );

const answer = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
