// The site route's body read from the wire (docs/specs/024-agents/site-for-agents.md "change_site"): `{ changes }`,
// 1 to 50 changes, each an object with a known `op`. Each change's fields are read strictly where it is applied
// (apply.ts), so a mistake is named by the change and field it is in.
import {
  SITE_CHANGES_MAX,
  SITE_CHANGE_OPS,
  type SiteChange,
  type SiteRefusal,
} from '@livesites/api-schema';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function parseSiteRequest(
  body: unknown,
): { changes: SiteChange[] } | { refusal: SiteRefusal } {
  if (!isRecord(body) || !Array.isArray(body.changes))
    return { refusal: { code: 'invalid_request', message: 'The body is { "changes": [ ... ] }.' } };
  const list = body.changes;
  if (list.length === 0 || list.length > SITE_CHANGES_MAX)
    return {
      refusal: {
        code: 'invalid_request',
        message: `changes holds 1 to ${SITE_CHANGES_MAX} site changes.`,
      },
    };
  for (let i = 0; i < list.length; i++) {
    const c: unknown = list[i];
    if (!isRecord(c) || !(SITE_CHANGE_OPS as readonly unknown[]).includes(c.op))
      return {
        refusal: {
          code: 'invalid_change',
          message: `Each change is an object with its "op": ${SITE_CHANGE_OPS.join(', ')}.`,
          change: i,
        },
      };
  }
  return { changes: list as SiteChange[] };
}
