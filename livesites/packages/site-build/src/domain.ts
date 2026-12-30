// A custom domain as a person types it (docs/specs/040-publishing/custom-domains.md "The domain"): normalised, then
// refused with a reason when it can't be one. Pure; uniqueness and Cloudflare are the api's.

export type DomainRefusal = 'format' | 'apex' | 'ours';

export const DOMAIN_REFUSAL_TEXT: Readonly<Record<DomainRefusal, string>> = {
  format: 'Enter a domain like www.example.com.',
  apex: 'Use www.example.com, and set example.com to forward to it at your domain provider.',
  ours: 'That’s one of livesites’s own addresses. Use a domain of your own.',
};

/** Second-level suffixes under which the registrable part is three labels (`example.co.uk`). Not the whole Public
 *  Suffix List: enough to tell an apex from a subdomain for the domains people bring. */
const TWO_PART_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'me.uk',
  'ltd.uk',
  'plc.uk',
  'net.uk',
  'sch.uk',
  'ac.uk',
  'gov.uk',
  'com.au',
  'net.au',
  'org.au',
  'co.nz',
  'org.nz',
  'co.za',
  'com.br',
  'com.mx',
  'co.jp',
  'ne.jp',
  'or.jp',
  'co.in',
  'co.kr',
  'com.sg',
  'com.hk',
  'com.tr',
  'co.il',
  'com.cn',
  'com.tw',
  'co.id',
  'com.my',
  'com.ar',
]);

/** Lower case, trimmed, any scheme, path or port dropped, a trailing dot dropped, international names as punycode. */
export function normaliseHostname(input: string): string {
  let text = input.trim().toLowerCase();
  text = text.replace(/^[a-z]+:\/\//, '');
  // Up to the first `/`, `?` or `#`: a search, not `/[/?#].*$/`, which reran from each one.
  const path = text.search(/[/?#]/);
  if (path !== -1) text = text.slice(0, path);
  text = text.replace(/:\d+$/, '').replace(/\.$/, '');
  try {
    // URL's parser gives the punycode form (www.café.fr -> www.xn--caf-dma.fr).
    return new URL(`http://${text}`).hostname;
  } catch {
    return text;
  }
}

/** The registrable part of a hostname (`example.com`, `example.co.uk`). */
export function registrableOf(hostname: string): string {
  const labels = hostname.split('.');
  const lastTwo = labels.slice(-2).join('.');
  return TWO_PART_SUFFIXES.has(lastTwo) ? labels.slice(-3).join('.') : lastTwo;
}

/** The record's name at the domain's DNS provider: the labels before the registrable part (`www`). */
export function recordNameOf(hostname: string): string {
  const registrable = registrableOf(hostname);
  return hostname.slice(0, hostname.length - registrable.length).replace(/\.$/, '') || '@';
}

/** Why `hostname` (already normalised) can't be a custom domain, or null. `ourDomains` are the platform's own
 *  (`livesites.app`, `liveworkspace.app`, ...): nothing at or under them. */
export function validateCustomDomain(
  hostname: string,
  ourDomains: readonly string[],
): DomainRefusal | null {
  if (hostname.length > 253 || !hostname.includes('.')) return 'format';
  const labels = hostname.split('.');
  if (
    labels.some(
      (l) => l.length === 0 || l.length > 63 || !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(l),
    )
  )
    return 'format';
  if (/^\d+$/.test(labels[labels.length - 1]!)) return 'format';
  if (ourDomains.some((d) => hostname === d || hostname.endsWith(`.${d}`))) return 'ours';
  if (hostname === registrableOf(hostname)) return 'apex';
  return null;
}
