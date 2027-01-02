// The site registry's Durable Object (docs/specs/040-publishing/blueprints/publish-api.md "Where things live"): one
// instance (`idFromName('registry')`) holding every site's name, domain, live pointer, reports and moderation in its
// SQLite, and the only writer of the host's KV. Its methods are RPC; the logic is registry-core.ts.

import { DurableObject } from 'cloudflare:workers';
import type { Env } from '../types';
import { ContactSends, type SendBy, type SendEnd } from './contact-sends';
import { sitesDomainOf } from './publish-env';
import {
  RegistryCore,
  type DomainClaim,
  type DomainUpdate,
  type GoLive,
  type RegistrySql,
} from './registry-core';
import type { Moderation, ModerationAction, ReportInput } from './registry-moderation';

function sqlOf(storage: DurableObjectStorage): RegistrySql {
  return {
    rows: <T>(query: string, ...bindings: unknown[]) =>
      storage.sql.exec(query, ...bindings).toArray() as T[],
    run: (query, ...bindings) => {
      storage.sql.exec(query, ...bindings);
    },
    script: (ddl) => {
      storage.sql.exec(ddl);
    },
  };
}

export class SiteRegistry extends DurableObject<Env> {
  private readonly core: RegistryCore;
  private readonly sends: ContactSends;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.core = new RegistryCore(sqlOf(ctx.storage), env.SITES_KV ?? null, sitesDomainOf(env));
    this.sends = new ContactSends(sqlOf(ctx.storage));
  }

  site(siteId: string) {
    return this.core.site(siteId);
  }
  siteOfHost(host: string) {
    return this.core.siteOfHost(host);
  }
  checkName(name: string, siteId: string) {
    return this.core.checkName(name, siteId);
  }
  goLive(input: GoLive) {
    return this.core.goLive(input);
  }
  unpublish(siteId: string) {
    return this.core.unpublish(siteId);
  }
  trash(siteId: string) {
    return this.core.trash(siteId);
  }
  untrash(siteId: string) {
    return this.core.untrash(siteId);
  }
  unverifiedDomains(before: number, limit?: number) {
    return this.core.unverifiedDomains(before, limit);
  }
  releaseDomain(siteId: string, hostname: string) {
    return this.core.releaseDomain(siteId, hostname);
  }
  changeName(siteId: string, name: string) {
    return this.core.changeName(siteId, name);
  }
  setDomain(siteId: string, domain: DomainClaim) {
    return this.core.setDomain(siteId, domain);
  }
  updateDomain(siteId: string, update: DomainUpdate) {
    return this.core.updateDomain(siteId, update);
  }
  removeDomain(siteId: string) {
    return this.core.removeDomain(siteId);
  }
  setBadge(siteId: string, show: boolean) {
    return this.core.setBadge(siteId, show);
  }
  report(input: ReportInput) {
    return this.core.report(input);
  }
  moderate(
    siteId: string,
    action: ModerationAction,
    reason: string | null,
    by: string,
    kind?: Moderation['kind'],
  ) {
    return this.core.moderate(siteId, action, reason, by, kind);
  }
  reportsSince(since: number, limit?: number) {
    return this.core.reportsSince(since, limit);
  }
  moderationOf(siteId: string) {
    return this.core.moderationOf(siteId);
  }
  forget(siteId: string) {
    return this.core.forget(siteId);
  }
  forgotFiles(siteId: string) {
    return this.core.forgotFiles(siteId);
  }
  leftHostnames(limit: number, siteId?: string | null) {
    return this.core.leftHostnames(limit, siteId);
  }
  isLeftHostname(cfId: string) {
    return this.core.isLeftHostname(cfId);
  }
  settleHostname(cfId: string, gone: boolean) {
    return this.core.settleHostname(cfId, gone);
  }
  filesDue(limit: number) {
    return this.core.filesDue(limit);
  }
  claimFiles(siteId: string) {
    return this.core.claimFiles(siteId);
  }
  filesComing(siteId: string) {
    return this.core.filesComing(siteId);
  }
  filesDeleted(siteId: string) {
    return this.core.filesDeleted(siteId);
  }
  filesLater(siteId: string) {
    return this.core.filesLater(siteId);
  }
  dropOldReports() {
    return this.core.dropOldReports();
  }
  owedMail(limit: number, siteId?: string | null) {
    return this.core.owedMail(limit, siteId);
  }
  claimMail(id: number) {
    return this.core.claimMail(id);
  }
  settleMail(id: number, done: boolean) {
    return this.core.settleMail(id, done);
  }
  contactState(key: string) {
    return this.sends.state(key);
  }
  claimContact(key: string, by: SendBy) {
    return this.sends.claim(key, by);
  }
  contactToEmail(key: string) {
    this.sends.toEmail(key);
  }
  settleContact(key: string, end: SendEnd) {
    this.sends.settle(key, end);
  }
}

/** The registry's one instance, or null when this deployment doesn't publish. */
export function siteRegistry(
  env: Pick<Env, 'SITE_REGISTRY'>,
): DurableObjectStub<SiteRegistry> | null {
  if (!env.SITE_REGISTRY) return null;
  return env.SITE_REGISTRY.get(env.SITE_REGISTRY.idFromName('registry'));
}
