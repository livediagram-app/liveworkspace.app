// An organisation's Restrict Members (liveworkspace/docs/specs/003-accounts/organisations.md "Restrict Members",
// owner 2026-12-12): the email domains a person must have to join any of its teams. With none set anyone may join, as
// before. Checked wherever someone joins a team: an invitation sent, an invitation accepted, a join link used and a
// join request made or accepted. People already in stay, and a team moving in keeps its people; the People tab marks
// anyone outside the domains.

import { type Actor, fail, ok, type Result } from '../teams/shared.ts';
import { organisationEvent, organisationStanding } from './shared.ts';

/** The most domains one organisation keeps. */
export const MAX_ORGANISATION_DOMAINS = 20;

const DOMAIN = /^(?=.{3,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;

/** A domain as kept: lower case, no "@" or spaces, a dot in it ("@JustEat.com " is "justeat.com"); null if not one. */
export function cleanDomain(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const d = raw.trim().toLowerCase().replace(/^@+/, '').replace(/\.$/, '');
  return DOMAIN.test(d) ? d : null;
}

/** The domain of an address, lower case; null without one. */
export function domainOf(email: string | null | undefined): string | null {
  if (!email) return null;
  const at = email.lastIndexOf('@');
  return at > 0
    ? email
        .slice(at + 1)
        .trim()
        .toLowerCase()
    : null;
}

/** Whether an address is on one of `domains` (none set: every address is). */
export function onDomains(email: string | null | undefined, domains: readonly string[]): boolean {
  if (domains.length === 0) return true;
  const d = domainOf(email);
  return d !== null && domains.includes(d);
}

export async function readDomains(db: D1Database, organisationId: string): Promise<string[]> {
  const rows = await db
    .prepare('SELECT domain FROM organisation_domain WHERE organisationId = ? ORDER BY domain')
    .bind(organisationId)
    .all<{ domain: string }>();
  return (rows.results ?? []).map((r) => r.domain);
}

/** The domains of the organisation a team is in (none for a team on its own). */
export async function teamDomains(db: D1Database, teamId: string): Promise<string[]> {
  const rows = await db
    .prepare(
      `SELECT d.domain FROM organisation_domain d JOIN team t ON t.organisationId = d.organisationId
       WHERE t.id = ? AND t.deletedAt IS NULL ORDER BY d.domain`,
    )
    .bind(teamId)
    .all<{ domain: string }>();
  return (rows.results ?? []).map((r) => r.domain);
}

/** Refused when `email` may not join `teamId` under its organisation's domains: 403 `email_domain_restricted`, naming
 *  them so the page can say which. Null when it may. */
export async function domainRefusal(
  db: D1Database,
  teamId: string,
  email: string | null | undefined,
): Promise<Result<never> | null> {
  const domains = await teamDomains(db, teamId);
  if (onDomains(email, domains)) return null;
  return { ok: false, status: 403, error: 'email_domain_restricted', extra: { domains } };
}

/** Sets an organisation's domains, its admins only: the whole list each time, empty to lift the restriction. */
export async function setDomains(
  db: D1Database,
  actor: Actor,
  organisationId: string,
  raw: unknown,
  now = Date.now(),
): Promise<Result<{ domains: string[] }>> {
  const standing = await organisationStanding(db, organisationId, actor.id);
  if (!standing?.role) return fail(404, 'not_found');
  if (standing.role !== 'admin') return fail(403, 'admin_only');
  if (!Array.isArray(raw)) return fail(400, 'domains_invalid');
  const domains: string[] = [];
  for (const item of raw) {
    const d = cleanDomain(item);
    if (!d) {
      return {
        ok: false,
        status: 400,
        error: 'domain_invalid',
        extra: { domain: String(item).slice(0, 100) },
      };
    }
    if (domains.includes(d)) continue;
    // Stopped at the first over the limit, so a list of any length costs no more to refuse.
    if (domains.length >= MAX_ORGANISATION_DOMAINS) return fail(400, 'too_many_domains');
    domains.push(d);
  }
  domains.sort();
  await db.batch([
    db.prepare('DELETE FROM organisation_domain WHERE organisationId = ?').bind(organisationId),
    ...domains.map((d) =>
      db
        .prepare(
          'INSERT INTO organisation_domain (organisationId, domain, createdAt) VALUES (?, ?, ?)',
        )
        .bind(organisationId, d, now),
    ),
    organisationEvent(db, {
      organisationId,
      organisationName: standing.name,
      change: 'domains_changed',
      actor,
      at: now,
      detail: { domains: domains.join(', ') },
    }),
  ]);
  return ok({ domains });
}
