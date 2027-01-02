// Every sentence the Publish panel says (docs/specs/040-publishing/publishing.md "The Publish panel"), pure so each is
// tested on its own and the components hold no wording of their own.
import {
  freeAddressLabel,
  type BuildSummary,
  type DomainState,
  type PageSpeed,
  type PublishError,
  type PublishProblem,
  type PublishStatus,
  type PublishStep,
  type Rating,
} from '@livesites/api-schema/publish';
import { formatRelativeTime } from '@liveworkspace/ui/relative-time';

/** A size in bytes, as a person reads it: "412 KB", "1.8 MB", "900 bytes". */
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${Math.max(0, Math.round(bytes))} bytes`;
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  const mb = bytes / 1_000_000;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

/** A time in milliseconds: "64 ms" under a second, "0.9 s" from there. */
export function formatMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

/** A paint time, always in seconds as Lighthouse words it: "0.9 s". */
export function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

/** Layout shift, to two places ("0.01"). */
export function formatShift(cls: number): string {
  return cls.toFixed(2);
}

/** "3 changes", "1 change". */
export function changesWords(n: number): string {
  return `${n} ${n === 1 ? 'change' : 'changes'}`;
}

/** Where the site stands, one tone for the corner card's Publish button and the Publish panel's chip
 *  (site-editor.md "Corner card"): green live and up to date, amber live with changes, slate before it is live, amber
 *  or red when held. */
export type Tone = 'live' | 'pending' | 'idle' | 'warning' | 'error';

export function statusTone(status: PublishStatus | null): Tone {
  if (!status) return 'idle';
  if (status.state === 'live') return status.changes ? 'pending' : 'live';
  if (status.state === 'suspended') return 'warning';
  if (status.state === 'taken-down') return 'error';
  return 'idle';
}

/** The pill's label: what pressing it does next. */
export function pillLabel(running: boolean): string {
  return running ? 'Publishing' : 'Publish';
}

/** The pill's hover card: where the site stands in words first, so its fill is never the only sign. */
export function pillDescription(status: PublishStatus | null): string {
  if (!status || status.state === 'never')
    return 'Not published yet. Put it on the web at a free address, in seconds.';
  switch (status.state) {
    case 'live':
      return status.changes
        ? `${changesWords(status.changes)} not published. Publish to put ${status.changes === 1 ? 'it' : 'them'} live.`
        : 'Live, up to date. See its address, speed and history.';
    case 'unpublished':
      return 'Unpublished. Publish to put it back on the web.';
    case 'suspended':
      return 'On hold while reports about it are reviewed.';
    case 'taken-down':
      return 'Taken down for breaking the Acceptable Use rules.';
  }
}

/** What someone who only reads the status is told on the corner card (publishing.md "What a Participant reads"): the
 *  state itself, never the word Publish. `label` is drawn in the pill; the dot takes `tone`. */
export function readerPillWords(status: PublishStatus | null): {
  label: string;
  tone: Tone;
  description: string;
} {
  if (!status)
    return {
      label: 'Status',
      tone: 'idle',
      description: 'Whether this site is on the web, its address and its history.',
    };
  switch (status.state) {
    case 'never':
      return { label: 'Not Published', tone: 'idle', description: 'Not on the web yet.' };
    case 'live':
      return {
        label: 'Live',
        tone: 'live',
        description: status.changes
          ? `Live, with ${changesWords(status.changes)} not published yet. See its address and history.`
          : 'Live, up to date. See its address and history.',
      };
    case 'unpublished':
      return { label: 'Unpublished', tone: 'idle', description: 'Off the web for now.' };
    case 'suspended':
      return {
        label: 'On Hold',
        tone: 'warning',
        description: 'On hold while reports about it are reviewed.',
      };
    case 'taken-down':
      return {
        label: 'Taken Down',
        tone: 'error',
        description: 'Taken down for breaking the Acceptable Use rules.',
      };
  }
}

/** Each publish step, while it runs. */
export const STEP_RUNNING: Record<PublishStep, string> = {
  snapshot: 'Reading the saved site',
  pictures: 'Resizing pictures',
  build: 'Building pages',
  check: 'Checking links and text',
  upload: 'Sending to 300 cities worldwide',
  live: 'Going live',
};

/** Each step once finished, when the server sent no detail of its own. */
export const STEP_DONE: Record<PublishStep, string> = {
  snapshot: 'Saved site read',
  pictures: 'Pictures ready',
  build: 'Pages built, no editor code sent to visitors',
  check: 'Every link checked',
  upload: 'Sent to 300 cities worldwide',
  live: 'Live',
};

/** The progress bar's share once a step has finished, out of 100. */
export const STEP_DONE_AT: Record<PublishStep, number> = {
  snapshot: 8,
  pictures: 30,
  build: 52,
  check: 62,
  upload: 90,
  live: 100,
};

/** Each refusal, said plainly; the server's own sentence is used where it has one. */
export const ERROR_WORDS: Record<PublishError, string> = {
  name_invalid: 'That address can’t be used. Use letters, numbers and hyphens.',
  domain_invalid: 'That isn’t a domain we can connect. Use a subdomain like www.example.com.',
  sign_in_required: 'Sign in to publish this site.',
  forbidden: 'Only the site’s owner can do that.',
  custom_domain_needs_pro: 'Custom domains come with Pro.',
  taken_down: 'This site has been taken down and can’t be published.',
  not_found: 'This site couldn’t be found.',
  name_taken: 'That address is taken. Try another.',
  domain_taken: 'That domain is connected to another site.',
  not_published: 'Publish the site first.',
  not_a_site: 'Start a site on a tab first, then publish it.',
  publish_running: 'A publish is already running. It will finish in a moment.',
  checks_failed: 'A few things need changing before this site can go live.',
  publish_limited: 'That’s a lot of publishing. Try again in a few minutes.',
  cloudflare_failed: 'The domain service didn’t answer. Try again in a moment.',
  publishing_off: 'Publishing isn’t set up here yet.',
  publish_failed: 'The publish didn’t finish. Nothing changed on the live site. Try again.',
};

/** A problem the checks found, with where it is. */
export function problemWords(problem: PublishProblem): string {
  return problem.route && problem.route !== '/' && !problem.message.includes(problem.route)
    ? `${problem.message} (${problem.route})`
    : problem.message;
}

/** A domain state's short label (the row's second line starts with it). */
export const DOMAIN_LABEL: Record<DomainState, string> = {
  waiting_dns: 'Can’t see the DNS record yet',
  issuing: 'Issuing certificate',
  live: 'Live · your domain',
  dns_error: 'The DNS record points somewhere else',
  certificate_error: 'The certificate couldn’t be issued',
};

/** The sentence under a domain's record. */
export const DOMAIN_HINT: Record<DomainState, string> = {
  waiting_dns:
    'Add this record where your domain’s DNS is managed. HTTPS turns on by itself once the record is found.',
  issuing: 'The record is found. HTTPS is being set up, which usually takes a few minutes.',
  live: 'Visitors to the free address are sent here.',
  dns_error: 'Change the record to the value below, then check again.',
  certificate_error: 'Check the record is still in place, then check again.',
};

/** "checked 2 minutes ago", or nothing before the first check. */
export function checkedWords(checkedAt: number | null, now: number): string {
  if (checkedAt === null) return '';
  return `checked ${formatRelativeTime(Math.max(0, now - checkedAt))}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long a domain that has never been Live has before it is released (custom-domains.md "A domain that never
 *  connects is released"): "6 days left to connect it, then it's released.", or nothing once it has been Live. */
export function releaseWords(releasesAt: number | null, now: number): string {
  if (releasesAt === null) return '';
  const left = releasesAt - now;
  if (left <= 0) return 'Released at the next check.';
  const days = Math.ceil(left / DAY_MS);
  return `${days} ${days === 1 ? 'day' : 'days'} left to connect it, then it’s released.`;
}

/** A record as one line to copy into a DNS provider's form. */
export function recordLine(record: { type: string; name: string; value: string }): string {
  return `${record.type} ${record.name} ${record.value}`;
}

export const RATING_WORDS: Record<Rating, string> = {
  good: 'Good',
  'needs-work': 'Needs Work',
  poor: 'Slow',
};

/** One page's line in All Pages: "Menu · 38 KB · 4 pictures · 1.1 s". */
export function pageSpeedWords(page: PageSpeed): string {
  const pictures = `${page.imageCount} ${page.imageCount === 1 ? 'picture' : 'pictures'}`;
  return `${formatBytes(page.bytes)} · ${pictures} · ${formatSeconds(page.lcpMs)}`;
}

/**
 * A history row's line: "Published by Thomas · 7 pages · 54 KB"; a rollback names the publish it went back to,
 * "Rolled back to 14 December, 10:42 by Thomas" (publishing.md "History and Roll Back"), found in `history`.
 */
export function historyWords(build: BuildSummary, history: readonly BuildSummary[] = []): string {
  const by = build.by ? ` by ${build.by}` : '';
  if (build.kind === 'rollback') {
    const to = history.find((b) => b.id === build.ofBuild && b.kind === 'publish');
    return to ? `Rolled back to ${stampWords(to.at)}${by}` : `Rolled back${by}`;
  }
  // A timed change's own: what it did, by its rule's name.
  if (build.timed) return `Rule${by}. ${build.timed.what}`;
  return `Published${by} · ${build.pages} ${build.pages === 1 ? 'page' : 'pages'} · ${formatBytes(build.bytes)}`;
}

/** What a timed change's publish is called in History: "Closed for the Holidays went up". */
export const timedHistoryWords = (timed: NonNullable<BuildSummary['timed']>): string =>
  timed.did === 'up'
    ? /^Put up a notice/.test(timed.what)
      ? `${timed.name} put up a notice`
      : `${timed.name} went up`
    : timed.did === 'down'
      ? `${timed.name} came down`
      : `${timed.name} was changed`;

/** A publish's moment in words, "14 December, 10:42", in the reader's time zone. */
export function stampWords(at: number): string {
  const d = new Date(at);
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${day}, ${time}`;
}

/** When a build went out, relative to now. */
export function whenWords(at: number, now: number): string {
  const ago = formatRelativeTime(Math.max(0, now - at));
  return ago.charAt(0).toUpperCase() + ago.slice(1);
}

/** The step's line once done, from the server's detail, or the running label when it sent none. */
export function stepDoneWords(step: PublishStep, detail: string): string {
  return detail.trim() || STEP_DONE[step];
}

/** The free address's form as typed (publishing.md "The address"): lower case, letters, digits and single hyphens.
 *  Punctuation at either end is dropped (`Bistro!` is `bistro`); a space or hyphen typed last stays as a hyphen, so the
 *  next word can follow it. */
export function tidyName(typed: string): string {
  const lower = typed.toLowerCase();
  const tail = /[^a-z0-9]+$/.exec(lower)?.[0] ?? '';
  const name = lower
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
  return name && /[\s-]/.test(tail) && name.length < 63 ? `${name}-` : name;
}

/** A typed name once the field is left: no hyphen at either end. */
export function finishName(typed: string): string {
  return tidyName(typed).replace(/-+$/, '');
}

/** A typed domain, cut down to its hostname: "https://www.Example.com/menu" reads "www.example.com". */
export function tidyHostname(typed: string): string {
  return typed
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/\.$/, '');
}

// What has become of an unpublished site's free address. After its 30 days it stays the site's until it is released.
function unpublishedLine(status: PublishStatus, now: number): string {
  if (!status.address) return 'Off the web. Its address was released after 30 days.';
  if (status.addressReleasesAt !== undefined && now >= status.addressReleasesAt)
    return 'Off the web. Its address is still yours until it is released, and publishing again uses it.';
  return 'Off the web. Its address is kept for 30 days.';
}

/** The overview's chip and line (publishing.md "The Publish panel" 1): where the site is now, at a glance. */
export type OverviewWords = {
  chip: string;
  tone: 'live' | 'pending' | 'idle' | 'warning' | 'error' | 'working';
  line: string;
};

export function overviewWords(
  status: PublishStatus,
  now: number,
  running: boolean,
  /** For someone who only reads it: who could publish it, where nobody has. */
  reader = false,
): OverviewWords {
  const at = status.liveBuild?.at ?? status.history[0]?.at ?? null;
  const ago = at === null ? null : formatRelativeTime(Math.max(0, now - at));
  const by = status.liveBuild?.by ? ` by ${status.liveBuild.by}` : '';
  if (running) return { chip: 'Publishing', tone: 'working', line: 'Going live in a few seconds.' };
  const tone = statusTone(status);
  switch (status.state) {
    case 'never':
      return {
        chip: 'Not Published',
        tone,
        line: reader
          ? 'Not on the web yet. The site’s owner and Editors can publish it.'
          : 'Not on the web yet.',
      };
    case 'unpublished':
      return { chip: 'Unpublished', tone, line: unpublishedLine(status, now) };
    case 'suspended':
      return {
        chip: 'On Hold',
        tone,
        line: 'Visitors see a holding page while reports are reviewed.',
      };
    case 'taken-down':
      return {
        chip: 'Taken Down',
        tone,
        line: 'It broke the Acceptable Use rules and can’t be published.',
      };
    case 'live': {
      const changes = status.changes ?? 0;
      if (changes > 0)
        return {
          chip: 'Changes Not Published',
          tone,
          line: ago
            ? `${changesWords(changes)} since it was published ${ago}`
            : `${changesWords(changes)} since the last publish`,
        };
      return {
        chip: 'Live',
        tone,
        line: ago ? `Published ${ago}${by}` : 'The live site matches what you see here.',
      };
    }
  }
}

/** The site's primary address as a person reads it: the custom domain while it is Live, else the free one. */
export function primaryAddressWords(status: PublishStatus): string | null {
  if (status.domain?.state === 'live') return status.domain.hostname;
  return status.address ? freeAddressLabel(status.address.freeUrl) : null;
}

/** "7 pages", "1 page". */
export function pagesWords(n: number): string {
  return `${n} ${n === 1 ? 'page' : 'pages'}`;
}
