// Whether a new visitor is likely a person or a bot (liveworkspace/docs/specs/008-telemetry/telemetry.md "Likely real and
// likely bots"). The browser has said what it knows of itself (`Participant·Judged`); this looks at the request that
// carried it, and only ever turns a Real into a Bot. Everything read here is judged and dropped: never stored, never
// logged, never in an error.
//
//   - A name: the user agent names a crawler or one of our own test browsers. That is the browser's own word.
//   - Cloudflare's score, where the zone has Bot Management: 1 (automated) to 99 (a person), and under 30 is likely
//     automated, by Cloudflare's own reading. It weighs far more than we can see, so it decides when it is there.
//   - Else two weak signals together, never one: a data centre's network, no language asked for, no browser's user
//     agent. A VPN is a data centre's network with a real browser on it, so it stays a person.

import { namesAutomation } from '@liveworkspace/sites/automated-browser';
import type { VisitorKind } from '@liveworkspace/telemetry';

const LIKELY_AUTOMATED_BELOW = 30;

// The networks servers are rented on, by AS number. Cloudflare's own is left out: WARP and Private Relay carry people.
const DATA_CENTRES: ReadonlySet<number> = new Set([
  ...[16509, 14618, 8987], // Amazon
  ...[396982, 15169], // Google
  8075, // Microsoft
  14061, // DigitalOcean
  ...[24940, 213230], // Hetzner
  16276, // OVH
  63949, // Linode
  20473, // Vultr
  31898, // Oracle
  ...[45102, 37963], // Alibaba
  ...[132203, 45090], // Tencent
  51167, // Contabo
  12876, // Scaleway
  ...[60781, 28753], // Leaseweb
  9009, // M247
  ...[60068, 212238], // Datacamp
  36351, // IBM
]);

type Cf = { asn?: unknown; botManagement?: { score?: unknown } | null } | undefined;

/** The kind of visitor whose browser sent this request. Never throws: what can't be judged keeps the browser's word. */
export function visitorKindOf(request: Request, said: string | null): VisitorKind {
  if (said === 'Bot') return 'Bot';
  try {
    const userAgent = request.headers.get('User-Agent') ?? '';
    if (namesAutomation(userAgent)) return 'Bot';
    const cf = (request as { cf?: Cf }).cf;
    const score = cf?.botManagement?.score;
    // Zero is Cloudflare's "not scored".
    if (typeof score === 'number' && score >= 1 && score <= 99)
      return score < LIKELY_AUTOMATED_BELOW ? 'Bot' : 'Real';
    const weak = [
      typeof cf?.asn === 'number' && DATA_CENTRES.has(cf.asn),
      !request.headers.get('Accept-Language'),
      !userAgent.startsWith('Mozilla/'),
    ];
    return weak.filter(Boolean).length >= 2 ? 'Bot' : 'Real';
  } catch {
    return 'Real';
  }
}

type Event = { category: string; action: string; type?: string | null };

const isJudged = (e: Event) => e.category === 'Participant' && e.action === 'Judged';
const isNewVisitor = (e: Event) => e.category === 'Participant' && e.action === 'Created';

/**
 * A page's events with each `Participant·Judged` judged. Only as many as the batch's new visitors are kept, so the
 * kinds can never add up to more than New Visitors; one that arrives alone leaves its visitor Not Known.
 */
export function judgeVisitors<E extends Event>(request: Request, events: readonly E[]): E[] {
  if (!events.some(isJudged)) return [...events];
  let left = events.filter(isNewVisitor).length;
  return events.flatMap((e) => {
    if (!isJudged(e)) return [e];
    return left-- > 0 ? [{ ...e, type: visitorKindOf(request, e.type ?? null) }] : [];
  });
}
