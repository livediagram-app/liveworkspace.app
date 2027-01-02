// The timed changes' doors (docs/specs/040-publishing/timed-changes.md "Who may do what"; blueprint timed-changes.md
// "Doors"), under /api/sites/<id>/publish/timed: each an Editor's of the whole site, signed in, as publishing is, and
// a yes to words from outside a person's alone, never an API token's.
import type { PublishedCopy, PublishRefusal } from '@livesites/api-schema/publish';
import { json } from '../../responses';
import { readOptionalBody, type SiteRouteContext } from '../../routes/context';
import type { SiteEnv } from '../../types';
import { readCopy } from '../kept-copy';
import { metaSet } from '../publish-schema';
import type { PublishContext } from '../publish-service';
import { answered, askKept, saidYes } from './asks';
import { roundAfter } from './rule-read';
import type { Hand, TimedChanges } from './timed-changes';

export const isTimedDoor = (rest: string): boolean => rest === 'timed' || rest.startsWith('timed/');

const refuse = (status: number, message: string, error: PublishRefusal['error'] = 'not_found') =>
  json({ error, message } satisfies PublishRefusal, { status });

export async function handleTimedDoor(
  rest: string,
  method: string,
  d: {
    ctx: SiteRouteContext;
    env: SiteEnv;
    pc: PublishContext;
    hand: () => Promise<Hand>;
    /** The status as it now stands, every open editor told. */
    changed: () => Promise<Response>;
  },
): Promise<Response> {
  const { env, pc, ctx } = d;
  const timed: TimedChanges | undefined = env.TIMED;
  const store = env.AUTOMATIONS?.store;
  if (!timed || !store) return refuse(503, 'Publishing isn’t set up here.', 'publishing_off');

  // The published copy, for Preview's As It's Live.
  if (rest === 'timed/copy' && method === 'GET') {
    const reg = await pc.registry.site(pc.siteId);
    const copy = reg?.buildId ? await readCopy(pc.bucket, pc.siteId, reg.buildId) : null;
    if (!copy) return refuse(404, 'This site has no published copy yet.', 'not_published');
    return json({ site: copy.site, connected: copy.connected } satisfies PublishedCopy, {
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  const [, id, what] = rest.split('/');
  if (method !== 'POST' || !id || !what) return refuse(404, 'No such door.');

  if (id === 'asks') {
    const ask = await askKept(env.SITE_DB, what);
    if (!ask) return refuse(404, 'Those words are gone.');
    if (ctx.accountUserId === null)
      return refuse(403, 'A person has to say yes to these words.', 'forbidden');
    const { say } = await readOptionalBody(ctx.request);
    const hand = await d.hand();
    if (say === 'no') {
      // A yes that failed is still being tried: this calls it off.
      if (ask.state !== 'live') await timed.callOff(ask.rule, ask.parts);
      if (ask.state === 'waiting') await answered(env.SITE_DB, ask, 'unused', hand.name);
      return d.changed();
    }
    if (say !== 'live') return refuse(400, 'Say live or no.');
    if (ask.state === 'live' || ask.state === 'replaced')
      return refuse(
        409,
        ask.state === 'live' ? 'Those words are live already.' : 'Newer words are waiting instead.',
      );
    const rule = store.get(ask.rule);
    if (!rule) return refuse(404, 'The rule these words came from is gone.');
    // Exactly what was read: the words kept with the question, never the rule's as they are now.
    const out = await timed.put(rule, { moment: ask.moment, parts: ask.parts, yes: true, hand });
    if (!out.ok && (await timed.trying(ask.rule, ask.parts)))
      await saidYes(env.SITE_DB, ask, hand.name);
    if (!out.ok && !out.skip)
      return refuse(502, `${out.text.replace(/\.$/, '')}.`, 'publish_failed');
    if (!out.ok) return refuse(409, out.text, 'not_published');
    await answered(env.SITE_DB, ask, 'live', hand.name);
    return d.changed();
  }

  if (what === 'down') {
    const out = await timed.lower(id, { hand: await d.hand() });
    return out.ok ? d.changed() : refuse(502, `${out.text.replace(/\.$/, '')}.`, 'publish_failed');
  }
  if (what === 'up') {
    const out = await timed.putUpNow(id, await d.hand());
    return out.ok ? d.changed() : refuse(409, `${out.text.replace(/\.$/, '')}.`, 'publish_failed');
  }
  // Looks Right: this year's words were checked.
  if (what === 'right') {
    const rule = store.get(id);
    const next = rule && roundAfter(rule, Date.now());
    if (!next) return refuse(404, 'That rule is gone.');
    await metaSet(env.SITE_DB, `timed_right:${id}`, String(next.from));
    return d.changed();
  }
  return refuse(404, 'No such door.');
}
