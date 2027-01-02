// A save that still carries a Contact form's old setting (docs/specs/040-publishing/enquiries.md "Forms made before
// this"): from an editor opened before places were rules. Reading the tab drops it, so it is never stored; what it said
// is kept aside for a form that has no rule yet, as chosen by the person who saved it and nobody else, and only once
// that save was let through.
import { oldSendTos, type OldSendTo } from '@livesites/design/site';
import type { SiteEnv } from '../types';

const said = new WeakMap<Request, Map<string, OldSendTo>>();

/** A tab save's body as it arrived, before anything reads it. */
export function hearOldSendTo(request: Request, body: unknown): void {
  const olds = oldSendTos((body as { site?: unknown } | null)?.site);
  if (olds.size > 0) said.set(request, olds);
}

/** The save was let through, as `writer`. */
export function keepOldSendTo(
  env: Pick<SiteEnv, 'ENQUIRIES'>,
  request: Request,
  writer: string,
): void {
  for (const [section, old] of said.get(request) ?? [])
    env.ENQUIRIES?.noteOld(section, old, writer);
  said.delete(request);
}
