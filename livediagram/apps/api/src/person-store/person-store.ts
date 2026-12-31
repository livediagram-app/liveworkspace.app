// A person's Durable Object (docs/specs/013-workspace/shape-libraries.md "Storage"): one SQLite-backed instance per
// person id (an account or a guest), holding what livediagram keeps for the person rather than for one canvas.
// Today that is their shape libraries. The worker reaches it through person-client.ts; every RPC names the person,
// so a library reports its owner without the store having to remember its own name.
//
// A store that never held anything is never given storage by a read or a purge: those check for the schema first.

import { DurableObject } from 'cloudflare:workers';
import type { ShapeLibrary } from '@livediagram/api-schema';
import type { ItemSql as DocumentSql } from '@liveworkspace/index-app';
import type { Env } from '../types';
import { githubKeepConfig } from '../github/github-config';
import type { PersonTokens } from '../github/github-oauth';
import {
  addInstallation,
  addState,
  dropIdentity,
  forgetIdentity,
  installationsOf,
  readLogin,
  removeInstallation,
  saveIdentity,
  spendState,
  tokenFor,
  type GithubState,
  type GithubTokenAnswer,
} from './github-identity';
import { hasPersonSchema, migratePersonSchema } from './person-schema';
import {
  createLibraryChecked,
  deleteLibrary,
  exportLibraries,
  getLibrary,
  importLibraries,
  listLibraries,
  updateLibraryChecked,
  type LibraryRecord,
  type NewShapeLibrary,
  type ShapeLibraryPatch,
} from './shape-library-store';

// The daily cap's one storage key (spendAiBudget).
const AI_BUDGET_KEY = 'ai-budget';

export class PersonStore extends DurableObject<Env> {
  private ready = false;

  private get sql(): DocumentSql {
    return this.ctx.storage.sql;
  }

  // The schema, made on the first write.
  private writable(): DocumentSql {
    if (!this.ready) {
      migratePersonSchema(this.sql);
      this.ready = true;
    }
    return this.sql;
  }

  // The schema when the store has one, or null for a store that never held anything (a read writes nothing).
  private readable(): DocumentSql | null {
    if (this.ready) return this.sql;
    if (!hasPersonSchema(this.sql)) return null;
    return this.writable();
  }

  async shapeLibraries(ownerId: string): Promise<ShapeLibrary[]> {
    const sql = this.readable();
    return sql ? listLibraries(sql, ownerId) : [];
  }

  async shapeLibrary(ownerId: string, id: string): Promise<ShapeLibrary | null> {
    const sql = this.readable();
    return sql ? getLibrary(sql, ownerId, id) : null;
  }

  async createShapeLibrary(
    ownerId: string,
    lib: NewShapeLibrary,
    cap: number,
  ): Promise<ShapeLibrary | 'cap' | 'exists'> {
    const sql = this.writable();
    return this.ctx.storage.transactionSync(() =>
      createLibraryChecked(sql, ownerId, lib, cap, Date.now()),
    );
  }

  async updateShapeLibrary(
    ownerId: string,
    id: string,
    patch: ShapeLibraryPatch,
  ): Promise<ShapeLibrary | 'not_found' | 'name_taken' | 'changed'> {
    const sql = this.readable();
    if (!sql) return 'not_found';
    return this.ctx.storage.transactionSync(() =>
      updateLibraryChecked(sql, ownerId, id, patch, Date.now()),
    );
  }

  async deleteShapeLibrary(id: string): Promise<boolean> {
    const sql = this.readable();
    return sql ? deleteLibrary(sql, id) : false;
  }

  // A guest signing in (db/account.ts migrateAccount): their libraries, read out of the guest's store...
  async exportShapeLibraries(): Promise<LibraryRecord[]> {
    const sql = this.readable();
    return sql ? exportLibraries(sql) : [];
  }

  // ...and taken in by the account's.
  async adoptShapeLibraries(records: LibraryRecord[]): Promise<{ moved: number; renamed: number }> {
    if (records.length === 0) return { moved: 0, renamed: 0 };
    const sql = this.writable();
    return this.ctx.storage.transactionSync(() => importLibraries(sql, records));
  }

  // The deployment's daily cap on reader requests (src/ai-daily-cap.ts): only the one instance named
  // `~ai-daily-budget` is ever asked, and it keeps nothing but this key. Counts one request against `day` and
  // answers true, or answers false once `cap` requests have been counted that day. A new day starts from zero.
  async spendAiBudget(day: string, cap: number): Promise<boolean> {
    const at = await this.ctx.storage.get<{ day: string; count: number }>(AI_BUDGET_KEY);
    const count = at?.day === day ? at.count : 0;
    if (count >= cap) return false;
    await this.ctx.storage.put(AI_BUDGET_KEY, { day, count: count + 1 });
    return true;
  }

  // ---------- Diagrams kept in GitHub (github-identity.ts; docs/specs/027-repositories/github-diagrams.md) ----------

  // One at a time: a refresh token works once, so two renewals at once would sign the person out.
  private githubTurn: Promise<unknown> = Promise.resolve();

  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const run = this.githubTurn.then(work);
    this.githubTurn = run.catch(() => undefined);
    return run;
  }

  async githubAccount(): Promise<{ login: string | null; installations: number[] }> {
    const sql = this.readable();
    return sql
      ? { login: readLogin(sql), installations: installationsOf(sql) }
      : { login: null, installations: [] };
  }

  async addGithubState(hash: string, state: GithubState): Promise<void> {
    const sql = this.writable();
    this.ctx.storage.transactionSync(() => addState(sql, hash, state, Date.now()));
  }

  async spendGithubState(hash: string): Promise<GithubState | null> {
    const sql = this.readable();
    return sql ? spendState(sql, hash, Date.now()) : null;
  }

  async saveGithubIdentity(personId: string, login: string, tokens: PersonTokens): Promise<void> {
    const config = githubKeepConfig(this.env);
    if (!config) return;
    await this.inTurn(() => saveIdentity(this.writable(), config, personId, login, tokens));
  }

  // The person's token, for the one call that needs it.
  async githubToken(personId: string): Promise<GithubTokenAnswer> {
    const config = githubKeepConfig(this.env);
    const sql = this.readable();
    if (!config || !sql) return { status: 'none' };
    return this.inTurn(() => tokenFor(sql, config, personId, Date.now()));
  }

  // GitHub refused the token: the person signs in again.
  async dropGithubIdentity(): Promise<void> {
    const sql = this.readable();
    if (sql) dropIdentity(sql);
  }

  async addGithubInstallation(id: number): Promise<void> {
    addInstallation(this.writable(), id, Date.now());
  }

  // Disconnected; with nothing left connected the sign-in goes too, here and at GitHub.
  async removeGithubInstallation(personId: string, id: number): Promise<void> {
    const sql = this.readable();
    if (!sql) return;
    removeInstallation(sql, id);
    const config = githubKeepConfig(this.env);
    if (config && installationsOf(sql).length === 0)
      await this.inTurn(() => forgetIdentity(sql, config, personId));
  }

  // The person is gone (their account closed, or the guest they were signed in to an account): everything here
  // goes. Idempotent, and a store that never held anything stays untouched.
  async purge(): Promise<void> {
    if (!this.ready && !hasPersonSchema(this.sql)) return;
    await this.ctx.storage.deleteAll();
    this.ready = false;
  }
}
