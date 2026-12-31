// What one GitHub App installation's object keeps (docs/specs/027-repositories/blueprints/github-diagrams.md
// "Storage"): who connected it and which repositories they can push to, what each repository keeps, the syncs due, and
// the deliveries already heard. Ids, names and hashes: no token and no file.
import type {
  GithubLinkState,
  GithubNotKeptReason,
  GithubKeepState,
} from '@livediagram/api-schema';
import { DELIVERY_KEEP_MS } from '@liveworkspace/github-app';
import type { ItemSql } from '@liveworkspace/index-app';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  id              INTEGER PRIMARY KEY CHECK (id = 1),
  installation_id INTEGER NOT NULL,
  account         TEXT    NOT NULL
);
CREATE TABLE IF NOT EXISTS connections (
  person_id    TEXT    PRIMARY KEY,
  name         TEXT    NOT NULL,
  connected_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reach (
  person_id TEXT    NOT NULL,
  repo_id   INTEGER NOT NULL,
  PRIMARY KEY (person_id, repo_id)
);
CREATE TABLE IF NOT EXISTS repositories (
  repo_id        INTEGER PRIMARY KEY,
  full_name      TEXT    NOT NULL,
  private        INTEGER NOT NULL,
  default_branch TEXT    NOT NULL,
  head           TEXT    NULL,
  link_state     TEXT    NOT NULL DEFAULT 'waiting',
  link_error     TEXT    NULL
);
CREATE TABLE IF NOT EXISTS documents (
  repo_id     INTEGER NOT NULL,
  document_id TEXT    NOT NULL,
  path        TEXT    NOT NULL,
  person_id   TEXT    NULL,
  name        TEXT    NULL,
  state       TEXT    NULL,
  reason      TEXT    NULL,
  pull        INTEGER NULL,
  pull_seen   TEXT    NULL,
  space       TEXT    NULL,
  PRIMARY KEY (repo_id, document_id)
);
CREATE TABLE IF NOT EXISTS files (
  repo_id     INTEGER NOT NULL,
  sha         TEXT    NOT NULL,
  document_id TEXT    NULL,
  PRIMARY KEY (repo_id, sha)
);
CREATE TABLE IF NOT EXISTS jobs (
  repo_id  INTEGER PRIMARY KEY,
  due_at   INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  soon     INTEGER NOT NULL DEFAULT 0,
  full     INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS deliveries (
  id TEXT    PRIMARY KEY,
  at INTEGER NOT NULL
);
`;

export type RepositoryRow = {
  id: number;
  fullName: string;
  private: boolean;
  branch: string;
  head: string | null;
  link: GithubLinkState;
  linkError: string | null;
};

export type DocumentRow = {
  documentId: string;
  path: string;
  personId: string | null;
  name: string | null;
  // Where it stands while this repository keeps it; null for one that did not lock (`reason`).
  state: GithubKeepState | null;
  reason: GithubNotKeptReason | null;
  pull: number | null;
  // The pull request as last acted on, so an unchanged one asks nothing more.
  pullSeen: string | null;
  // The space that needs Pro (`p:<id>` or `t:<id>`), while the reason is `needs_pro`.
  space: string | null;
};

export type ConnectionRow = { personId: string; name: string; connectedAt: number };
export type JobRow = {
  repoId: number;
  dueAt: number;
  attempts: number;
  soon: number;
  full: boolean;
};

type Raw = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);

const repositoryOf = (r: Raw): RepositoryRow => ({
  id: Number(r.repo_id),
  fullName: String(r.full_name),
  private: r.private === 1,
  branch: String(r.default_branch),
  head: str(r.head),
  link: r.link_state as GithubLinkState,
  linkError: str(r.link_error),
});

const documentOf = (r: Raw): DocumentRow => ({
  documentId: String(r.document_id),
  path: String(r.path),
  personId: str(r.person_id),
  name: str(r.name),
  state: r.state as GithubKeepState | null,
  reason: r.reason as GithubNotKeptReason | null,
  pull: typeof r.pull === 'number' ? r.pull : null,
  pullSeen: str(r.pull_seen),
  space: str(r.space),
});

export class InstallationStore {
  private readonly sql: ItemSql;
  private ready = false;

  constructor(sql: ItemSql) {
    this.sql = sql;
  }

  private rows(query: string, ...bindings: unknown[]): Raw[] {
    if (!this.ready) {
      this.sql.exec(SCHEMA);
      // An object made before diagrams kept in GitHub were Pro's.
      const have = this.sql.exec('PRAGMA table_info(documents)').toArray();
      if (!have.some((c) => c.name === 'space'))
        this.sql.exec('ALTER TABLE documents ADD COLUMN space TEXT NULL');
      this.ready = true;
    }
    return this.sql.exec(query, ...bindings).toArray();
  }

  /** Whether anything was ever kept here: a delivery for an installation nobody connected makes no schema. */
  exists(): boolean {
    return (
      this.ready ||
      this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'connections'").toArray().length > 0
    );
  }

  forget(): void {
    this.ready = false;
  }

  meta(): { installationId: number; account: string } | null {
    const row = this.rows('SELECT installation_id, account FROM meta')[0];
    return row
      ? { installationId: Number(row.installation_id), account: String(row.account) }
      : null;
  }

  setMeta(installationId: number, account: string): void {
    this.rows(
      `INSERT INTO meta (id, installation_id, account) VALUES (1, ?, ?)
       ON CONFLICT (id) DO UPDATE SET account = excluded.account`,
      installationId,
      account,
    );
  }

  // ---------- Connections -----------------------------------------------------------------------------------------

  /** Oldest first: the order a diagram several of them could keep is given out in. */
  connections(): ConnectionRow[] {
    return this.rows(
      'SELECT person_id, name, connected_at FROM connections ORDER BY connected_at, person_id',
    ).map((r) => ({
      personId: String(r.person_id),
      name: String(r.name),
      connectedAt: Number(r.connected_at),
    }));
  }

  /** The people whose connection reaches this repository. */
  connectionsOf(repoId: number): ConnectionRow[] {
    const reach = new Set(
      this.rows('SELECT person_id FROM reach WHERE repo_id = ?', repoId).map((r) =>
        String(r.person_id),
      ),
    );
    return this.connections().filter((c) => reach.has(c.personId));
  }

  connect(person: { id: string; name: string }, now: number): void {
    this.rows(
      `INSERT INTO connections (person_id, name, connected_at) VALUES (?, ?, ?)
       ON CONFLICT (person_id) DO UPDATE SET name = excluded.name`,
      person.id,
      person.name,
      now,
    );
  }

  /** What a person can push to here, replaced. */
  setReach(
    personId: string,
    repositories: readonly { id: number; fullName: string; private: boolean; branch: string }[],
  ): void {
    this.rows('DELETE FROM reach WHERE person_id = ?', personId);
    for (const r of repositories) {
      this.rows('INSERT INTO reach (person_id, repo_id) VALUES (?, ?)', personId, r.id);
      this.rows(
        `INSERT INTO repositories (repo_id, full_name, private, default_branch) VALUES (?, ?, ?, ?)
         ON CONFLICT (repo_id) DO UPDATE SET full_name = excluded.full_name,
           private = excluded.private, default_branch = excluded.default_branch`,
        r.id,
        r.fullName,
        r.private ? 1 : 0,
        r.branch,
      );
    }
  }

  reachOf(personId: string): number[] {
    return this.rows(
      'SELECT repo_id FROM reach WHERE person_id = ? ORDER BY repo_id',
      personId,
    ).map((r) => Number(r.repo_id));
  }

  disconnect(personId: string): void {
    this.rows('DELETE FROM connections WHERE person_id = ?', personId);
    this.rows('DELETE FROM reach WHERE person_id = ?', personId);
  }

  // ---------- Repositories ----------------------------------------------------------------------------------------

  repositories(): RepositoryRow[] {
    return this.rows('SELECT * FROM repositories ORDER BY full_name').map(repositoryOf);
  }

  repository(id: number): RepositoryRow | null {
    const row = this.rows('SELECT * FROM repositories WHERE repo_id = ?', id)[0];
    return row ? repositoryOf(row) : null;
  }

  saveRepository(r: RepositoryRow): void {
    this.rows(
      `UPDATE repositories SET full_name = ?, private = ?, default_branch = ?, head = ?,
         link_state = ?, link_error = ? WHERE repo_id = ?`,
      r.fullName,
      r.private ? 1 : 0,
      r.branch,
      r.head,
      r.link,
      r.linkError,
      r.id,
    );
  }

  dropRepository(id: number): void {
    for (const table of ['repositories', 'reach', 'documents', 'files', 'jobs'])
      this.rows(`DELETE FROM ${table} WHERE repo_id = ?`, id);
  }

  // ---------- Documents and files ---------------------------------------------------------------------------------

  documents(repoId: number): DocumentRow[] {
    return this.rows(
      'SELECT * FROM documents WHERE repo_id = ? ORDER BY path, document_id',
      repoId,
    ).map(documentOf);
  }

  saveDocument(repoId: number, d: DocumentRow): void {
    this.rows(
      `INSERT OR REPLACE INTO documents
         (repo_id, document_id, path, person_id, name, state, reason, pull, pull_seen, space)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      repoId,
      d.documentId,
      d.path,
      d.personId,
      d.name,
      d.state,
      d.reason,
      d.pull,
      d.pullSeen,
      d.space,
    );
  }

  dropDocument(repoId: number, documentId: string): void {
    this.rows('DELETE FROM documents WHERE repo_id = ? AND document_id = ?', repoId, documentId);
  }

  /** The diagram each blob holds, by sha; null for one that is not a diagram's. */
  files(repoId: number): Map<string, string | null> {
    return new Map(
      this.rows('SELECT sha, document_id FROM files WHERE repo_id = ?', repoId).map((r) => [
        String(r.sha),
        str(r.document_id),
      ]),
    );
  }

  saveFiles(repoId: number, files: ReadonlyMap<string, string | null>): void {
    this.rows('DELETE FROM files WHERE repo_id = ?', repoId);
    for (const [sha, id] of files)
      this.rows('INSERT INTO files (repo_id, sha, document_id) VALUES (?, ?, ?)', repoId, sha, id);
  }

  // ---------- Jobs and deliveries ---------------------------------------------------------------------------------

  jobs(): JobRow[] {
    return this.rows('SELECT * FROM jobs ORDER BY due_at').map((r) => ({
      repoId: Number(r.repo_id),
      dueAt: Number(r.due_at),
      attempts: Number(r.attempts),
      soon: Number(r.soon),
      full: r.full === 1,
    }));
  }

  /** A sync wanted by `at`: never later than one already due, and whole when either asks for it. */
  want(repoId: number, at: number, full: boolean): void {
    this.rows(
      `INSERT INTO jobs (repo_id, due_at, full) VALUES (?, ?, ?)
       ON CONFLICT (repo_id) DO UPDATE SET due_at = MIN(due_at, excluded.due_at),
         full = MAX(full, excluded.full), attempts = 0, soon = 0`,
      repoId,
      at,
      full ? 1 : 0,
    );
  }

  setJob(job: JobRow): void {
    this.rows(
      'INSERT OR REPLACE INTO jobs (repo_id, due_at, attempts, soon, full) VALUES (?, ?, ?, ?, ?)',
      job.repoId,
      job.dueAt,
      job.attempts,
      job.soon,
      job.full ? 1 : 0,
    );
  }

  dropJob(repoId: number): void {
    this.rows('DELETE FROM jobs WHERE repo_id = ?', repoId);
  }

  /** Whether this delivery is new; heard from now on. */
  hear(id: string, now: number): boolean {
    this.rows('DELETE FROM deliveries WHERE at < ?', now - DELIVERY_KEEP_MS);
    return (
      this.rows('INSERT OR IGNORE INTO deliveries (id, at) VALUES (?, ?) RETURNING id', id, now)
        .length > 0
    );
  }
}
