// One GitHub App installation (docs/specs/027-repositories/blueprints/github-diagrams.md): who connected it, what
// each repository keeps, and the syncs, one at a time. A Durable Object per installation id, so two deliveries, an
// unlock and the hourly check never read and act at once. It holds no token: each sync asks GitHub for one that can
// only read the one repository, and lets it go.
import { DurableObject } from 'cloudflare:workers';
import type { GithubConnectionView } from '@livediagram/api-schema';
import { installationToken } from '@liveworkspace/github-app';
import { documentRoom } from '../document-client';
import { personStore } from '../person-client';
import type { Env } from '../types';
import { connectorAccess, type ConnectorAccess } from './connector-access';
import {
  GITHUB_CONNECTIONS_MAX,
  GITHUB_REPOSITORIES_MAX,
  githubKeepConfig,
  githubOrigin,
  REPOSITORY_RECHECK_MS,
  SYNC_RETRY_MAX_MS,
  SYNC_RETRY_MS,
  SYNC_SOON_MS,
  TIER_RECHECK_MS,
  type GithubKeepConfig,
} from './github-config';
import {
  installationState,
  pushableRepositories,
  readRepository,
  type RemoteRepository,
} from './github-rest';
import { InstallationStore, type JobRow, type RepositoryRow } from './installation-store';
import { keepIncluded } from './keep-tier';
import { SyncFailure, syncRepository } from './repository-sync';

export type ConnectInput = {
  installationId: number;
  account: string;
  person: { id: string; name: string };
  // The repositories they can push to, as GitHub just said.
  repositories: Pick<RemoteRepository, 'id' | 'fullName' | 'private' | 'branch'>[];
};

/** A webhook, reduced to what may be looked at again (github-delivery.ts). */
export type InstallationHint = {
  delivery: string;
  installationId: number;
  // The repositories to read again; `all` for every one.
  repositories: number[] | 'all';
  // Which repositories the installation reaches changed, or whether it stands at all.
  reach: boolean;
};

/** The jobs row that asks again what each person can push to; no repository has this id. */
const REACH_JOB = 0;

export type SyncNow = 'ok' | 'down' | 'gone';

export class GithubInstallation extends DurableObject<Env> {
  private readonly store: InstallationStore;
  private turn: Promise<unknown> = Promise.resolve();

  constructor(state: DurableObjectState, env: Env) {
    super(state, env);
    this.store = new InstallationStore(state.storage.sql);
  }

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const run = this.turn.then(work);
    this.turn = run.catch(() => undefined);
    return run;
  }

  // ---------- What the api asks (installation-client.ts) ----------------------------------------------------------

  /** The person's connection saved with what they can push to, and each repository looked at. */
  async connectPerson(input: ConnectInput): Promise<'ok' | 'full'> {
    const known = this.store.connections().some((c) => c.personId === input.person.id);
    if (!known && this.store.connections().length >= GITHUB_CONNECTIONS_MAX) return 'full';
    const now = Date.now();
    this.ctx.storage.transactionSync(() => {
      this.store.setMeta(input.installationId, input.account);
      this.store.connect(input.person, now);
      this.store.setReach(input.person.id, input.repositories);
      for (const r of input.repositories) this.want(r.id, now, true);
    });
    console.info('[github-diagrams] sync', {
      installationId: input.installationId,
      connected: input.repositories.length,
    });
    await this.arm();
    return 'ok';
  }

  /** The person's connection ended: what only it kept is unlocked, and what another person's still may keep stays. */
  disconnect(personId: string): Promise<void> {
    return this.inTurn(async () => {
      if (!this.store.exists()) return;
      const reached = this.store.reachOf(personId);
      this.store.disconnect(personId);
      for (const repoId of reached) {
        const others = this.store.connectionsOf(repoId).length > 0;
        for (const doc of this.store.documents(repoId)) {
          if (others && doc.personId !== personId) continue;
          if (doc.state !== null)
            await documentRoom(this.env, doc.documentId).githubRelease(repoId);
          this.store.dropDocument(repoId, doc.documentId);
        }
        if (others) this.want(repoId, Date.now(), true);
        else this.store.dropRepository(repoId);
      }
      await this.arm();
    });
  }

  /** The person's own view: their repositories, and of the diagrams, only what they may manage by name. */
  async view(personId: string): Promise<GithubConnectionView | null> {
    if (!this.store.exists()) return null;
    const meta = this.store.meta();
    const connection = this.store.connections().find((c) => c.personId === personId);
    const config = githubKeepConfig(this.env);
    if (!meta || !connection || !config) return null;
    const reach = new Set(this.store.reachOf(personId));
    await this.recheckTier(reach);
    return {
      installationId: meta.installationId,
      account: meta.account,
      connectedAt: connection.connectedAt,
      manageUrl: `${config.app.web}/apps/${encodeURIComponent(config.app.slug)}/installations/new`,
      repositories: this.store
        .repositories()
        .filter((r) => reach.has(r.id))
        .map((r) => ({
          id: r.id,
          name: r.fullName,
          private: r.private,
          branch: r.branch,
          link: r.link,
          ...(r.linkError ? { linkError: r.linkError } : {}),
          diagrams: this.store.documents(r.id).map((d) =>
            d.personId === personId
              ? {
                  id: d.documentId,
                  ...(d.name ? { name: d.name } : {}),
                  ...(d.state ? { state: d.state } : {}),
                  ...(d.pull !== null ? { pull: d.pull } : {}),
                  ...(d.reason ? { reason: d.reason } : {}),
                  ...(d.space ? { space: d.space } : {}),
                }
              : // Someone else's: only that there is one, and where it stands.
                {
                  ...(d.state ? { state: d.state } : {}),
                  // Nobody is told the tier of a space they may not be in.
                  ...(d.reason && d.reason !== 'needs_pro' ? { reason: d.reason } : {}),
                },
          ),
        })),
    };
  }

  // Someone looking at a diagram that needs Pro may have just upgraded: its repository is looked at again, once a minute.
  private tierAskedAt = 0;
  private async recheckTier(repoIds: ReadonlySet<number>): Promise<void> {
    const now = Date.now();
    if (now - this.tierAskedAt < TIER_RECHECK_MS) return;
    const waiting = [...repoIds].filter((id) =>
      this.store.documents(id).some((d) => d.reason === 'needs_pro'),
    );
    if (waiting.length === 0) return;
    this.tierAskedAt = now;
    for (const id of waiting) this.want(id, now, true);
    await this.arm();
  }

  /** A signed webhook: look again, soon and once. */
  async hint(hint: InstallationHint): Promise<void> {
    if (!this.store.exists() || this.store.connections().length === 0) return;
    const now = Date.now();
    if (!this.store.hear(hint.delivery, now)) return;
    // Asked from the alarm: GitHub waits ten seconds for a delivery's answer.
    if (hint.reach) this.want(REACH_JOB, now, true);
    const known = this.store.repositories().map((r) => r.id);
    const ids = hint.repositories === 'all' ? known : hint.repositories;
    for (const id of ids) if (known.includes(id)) this.want(id, now, hint.reach);
    await this.arm();
  }

  /** One repository read now, for an unlock or a lock that must start from what GitHub holds. */
  syncNow(repoId: number): Promise<SyncNow> {
    return this.inTurn(async () => {
      if (!this.store.exists() || !this.store.repository(repoId)) return 'gone';
      const job = { repoId, dueAt: 0, attempts: 0, soon: 0, full: true };
      const done = await this.pass(repoId, () => this.run(job));
      await this.arm();
      return done;
    });
  }

  /** A diagram's room made a pull request, or let one go: noted, and read again soon. */
  async noted(repoId: number, documentId: string, pull: number | null): Promise<void> {
    if (!this.store.exists()) return;
    const doc = this.store.documents(repoId).find((d) => d.documentId === documentId);
    if (doc) this.store.saveDocument(repoId, { ...doc, pull, pullSeen: null });
    if (this.store.repository(repoId)) this.want(repoId, Date.now() + SYNC_SOON_MS, true);
    await this.arm();
  }

  // ---------- The syncs -------------------------------------------------------------------------------------------

  override async alarm(): Promise<void> {
    if (!this.store.exists()) return;
    await this.inTurn(async () => {
      for (const job of this.store.jobs()) {
        if (job.dueAt > Date.now()) break;
        await this.pass(job.repoId, async () => {
          if (job.repoId === REACH_JOB) await this.runReach(job);
          else await this.run(job);
        });
        // The App was removed: nothing is left to look at.
        if (!this.store.exists()) return;
      }
    });
    await this.arm();
  }

  private async arm(): Promise<void> {
    const next = this.store.exists() ? this.store.jobs()[0] : undefined;
    if (!next) return;
    // Never sooner than now: a past due time would be refused by nothing, but reads oddly in the dashboard.
    await this.ctx.storage.setAlarm(Math.max(next.dueAt, Date.now()));
  }

  // A look asked for. One that comes while the same one is under way may have come too late for it to see, and what the
  // pass writes when it ends (due in an hour, or done) would forget it: held, and asked again then.
  private running: number | null = null;
  private asked: { at: number; full: boolean } | null = null;
  private want(repoId: number, at: number, full: boolean): void {
    if (this.running === repoId)
      this.asked = {
        at: Math.min(at, this.asked?.at ?? at),
        full: full || this.asked?.full === true,
      };
    this.store.want(repoId, at, full);
  }

  private askedMeanwhile(): { at: number; full: boolean } | null {
    return this.asked;
  }

  private async pass<T>(repoId: number, run: () => Promise<T>): Promise<T> {
    this.running = repoId;
    this.asked = null;
    try {
      return await run();
    } finally {
      this.running = null;
      const asked = this.askedMeanwhile();
      this.asked = null;
      if (asked && this.store.exists() && (repoId === REACH_JOB || this.store.repository(repoId)))
        this.store.want(repoId, asked.at, asked.full);
    }
  }

  // What each person can push to, asked again; a GitHub that doesn't answer is asked later.
  private async runReach(job: JobRow): Promise<void> {
    if (await this.refreshReach()) {
      if (this.store.exists()) this.store.dropJob(REACH_JOB);
      return;
    }
    const wait = Math.min(SYNC_RETRY_MS * 2 ** Math.min(job.attempts, 10), SYNC_RETRY_MAX_MS);
    this.store.setJob({ ...job, dueAt: Date.now() + wait, attempts: job.attempts + 1 });
  }

  // One job, and when its repository is due again.
  private async run(job: JobRow): Promise<SyncNow> {
    const config = githubKeepConfig(this.env);
    const row = this.store.repository(job.repoId);
    if (!row) {
      this.store.dropJob(job.repoId);
      return 'gone';
    }
    // The App's settings were taken away: nothing is asked of GitHub, and nothing is locked meanwhile (keep-store.ts).
    if (!config) {
      this.store.setJob({ ...job, dueAt: Date.now() + SYNC_RETRY_MAX_MS });
      return 'down';
    }
    try {
      const outcome = await this.sync(config, row, job);
      if (outcome === 'gone') return 'gone';
      const keeps = this.store.documents(row.id).length > 0;
      if (outcome.soon)
        this.store.setJob({
          ...job,
          dueAt: Date.now() + SYNC_SOON_MS,
          attempts: 0,
          soon: job.soon + 1,
          full: true,
        });
      else if (keeps)
        this.store.setJob({
          repoId: row.id,
          dueAt: Date.now() + REPOSITORY_RECHECK_MS,
          attempts: 0,
          soon: 0,
          full: true,
        });
      else this.store.dropJob(row.id);
      return 'ok';
    } catch (err) {
      const attempts = job.attempts + 1;
      const wait = Math.min(SYNC_RETRY_MS * 2 ** Math.min(job.attempts, 10), SYNC_RETRY_MAX_MS);
      console.warn('[github-diagrams] sync', {
        repositoryId: row.id,
        why: err instanceof SyncFailure ? err.why : err instanceof Error ? err.name : 'error',
        attempts,
      });
      this.store.setJob({ ...job, dueAt: Date.now() + wait, attempts, soon: 0, full: true });
      return 'down';
    }
  }

  private async sync(
    config: GithubKeepConfig,
    row: RepositoryRow,
    job: JobRow,
  ): Promise<{ soon: boolean } | 'gone'> {
    const { app } = config;
    const { installationId } = this.store.meta()!;
    const token = await installationToken(app, installationId, Date.now(), {
      permissions: { metadata: 'read', contents: 'read', pull_requests: 'read' },
      repositoryIds: [row.id],
    });
    if (!token) {
      if (await this.stillReaches(config, installationId, row)) throw new SyncFailure('down');
      return 'gone';
    }
    const people = new Map<string, ConnectorAccess>();
    const tierOf = keepIncluded(this.env).of;
    const access = (personId: string) => {
      const held = people.get(personId) ?? connectorAccess(this.env, personId, tierOf);
      people.set(personId, held);
      return held;
    };
    try {
      return await syncRepository(
        {
          store: this.store,
          installationId,
          caller: { app, token },
          origin: githubOrigin(this.env),
          access,
          room: (documentId) => documentRoom(this.env, documentId),
        },
        row,
        { full: job.full, soonTries: job.soon },
      );
    } catch (err) {
      // The repository itself is gone from GitHub, or out of the installation's reach.
      if (
        err instanceof SyncFailure &&
        err.why === 'missing' &&
        !(await this.stillReaches(config, installationId, row))
      )
        return 'gone';
      throw err;
    }
  }

  // Whether GitHub still lets this installation read the repository; its diagrams are unlocked when it says no. No
  // answer is no reason to unlock.
  private async stillReaches(
    config: GithubKeepConfig,
    installationId: number,
    row: RepositoryRow,
  ): Promise<boolean> {
    const state = await installationState(config.app, installationId, Date.now());
    if (state === 'down') return true;
    if (state === 'gone') {
      await this.uninstalled();
      return false;
    }
    if (state.suspended) {
      // It may come back: the connections stay, and GitHub says when (`unsuspend`).
      for (const repo of this.store.repositories()) await this.releaseAll(repo.id);
      return false;
    }
    const token = await installationToken(config.app, installationId, Date.now());
    if (!token) return true;
    const read = await readRepository({ app: config.app, token }, row.id);
    if (read.ok || (read.why !== 'missing' && read.why !== 'refused')) return true;
    await this.releaseAll(row.id);
    this.store.dropRepository(row.id);
    return false;
  }

  private async releaseAll(repoId: number): Promise<void> {
    for (const doc of this.store.documents(repoId)) {
      if (doc.state !== null) await documentRoom(this.env, doc.documentId).githubRelease(repoId);
      this.store.dropDocument(repoId, doc.documentId);
    }
    this.store.dropJob(repoId);
    const row = this.store.repository(repoId);
    if (row) this.store.saveRepository({ ...row, head: null, link: 'waiting', linkError: null });
  }

  // The App was removed from the account: everything unlocks and the object is empty again.
  private async uninstalled(): Promise<void> {
    const id = this.store.meta()!.installationId;
    for (const repo of this.store.repositories()) await this.releaseAll(repo.id);
    for (const c of this.store.connections())
      await personStore(this.env, c.personId).removeGithubInstallation(id);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.store.forget();
    console.info('[github-diagrams] sync', { installationId: id, uninstalled: true });
  }

  // Which repositories each person can push to, asked again as them: after repositories were added to or taken out of
  // the installation. Someone GitHub won't answer for keeps what they had. False when GitHub itself didn't answer.
  private async refreshReach(): Promise<boolean> {
    const config = githubKeepConfig(this.env);
    const meta = this.store.meta();
    if (!config || !meta) return false;
    const state = await installationState(config.app, meta.installationId, Date.now());
    if (state === 'gone') {
      await this.uninstalled();
      return true;
    }
    if (state === 'down') return false;
    if (state.suspended) {
      for (const repo of this.store.repositories()) await this.releaseAll(repo.id);
      return true;
    }
    for (const c of this.store.connections()) {
      const token = await personStore(this.env, c.personId).githubToken();
      if (token.status !== 'ok') continue;
      const list = await pushableRepositories(
        { app: config.app, token: token.token },
        meta.installationId,
        GITHUB_REPOSITORIES_MAX,
      );
      if (!list.ok) continue;
      const before = this.store.reachOf(c.personId);
      const now = new Set(list.value.map((r) => r.id));
      this.ctx.storage.transactionSync(() => {
        this.store.setReach(c.personId, list.value);
        for (const id of now) this.want(id, Date.now(), true);
      });
      // Out of everyone's reach: its diagrams unlock.
      for (const id of before)
        if (!now.has(id) && this.store.connectionsOf(id).length === 0) {
          await this.releaseAll(id);
          this.store.dropRepository(id);
        }
    }
    return true;
  }
}
