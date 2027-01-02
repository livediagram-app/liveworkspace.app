// Publishing's wire shapes (docs/specs/040-publishing/blueprints/publish-api.md "Doors", "Where things live"): what the
// api answers the editor about a site's publishing, and the records the api writes for the host Worker to read. Types
// and small pure readers only, so the host can import this alone (`@livesites/api-schema/publish`).

export * from './example-addresses';
export * from './free-address';

// --- The shapes a picture is served in (hosting.md "Pictures") -----------------------------------------------------

/** The two shapes the host cuts a picture to, by the last part of its address (`/_media/<sha>/icon`): a favicon, and a
 *  shared link's picture, on white where it is see-through (JPEG has no transparency). Cut from the middle. */
export const PICTURE_SHAPES = {
  icon: { width: 180, height: 180, format: 'image/png', ground: {} },
  card: { width: 1200, height: 630, format: 'image/jpeg', ground: { background: '#ffffff' } },
} as const;
export type PictureShape = keyof typeof PICTURE_SHAPES;

// --- What the host reads (KV) --------------------------------------------------------------------------------------

/** The KV key for a hostname: `host:<hostname>`, a free address's by its internal key (free-address.ts). */
export const hostKey = (hostname: string) => `host:${hostname}`;
/** The KV key for a site: `site:<siteId>`. */
export const siteKey = (siteId: string) => `site:${siteId}`;

/** A hostname's record: the site it serves, or a name moved elsewhere for 30 days. */
export type HostRecord = { siteId: string } | { redirect: string };

export const SITE_STATES = ['live', 'unpublished', 'suspended', 'taken-down'] as const;
export type SiteState = (typeof SITE_STATES)[number];

/** A site's record: which build is live and how to serve it. */
export type SiteRecord = {
  state: SiteState;
  /** The live build (kept while unpublished, so publishing again can roll back). */
  buildId: string | null;
  /** The primary address (`www.example.com` while a custom domain is Live, else the free one's internal key). */
  primary: string;
  /** Every origin the live build frames (video-and-embeds.md "Checks and reports"): a page's `frame-src` is what it
   *  uses of these. */
  frameOrigins?: string[];
};

/** An origin a page's policy may name: https and a plain hostname, nothing that could end a directive. */
export const FRAME_ORIGIN = /^https:\/\/[a-z0-9.-]+$/i;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** A host record read from KV, or null for anything malformed. */
export function readHostRecord(value: unknown): HostRecord | null {
  if (!isObject(value)) return null;
  if (typeof value.siteId === 'string' && value.siteId) return { siteId: value.siteId };
  if (typeof value.redirect === 'string' && value.redirect) return { redirect: value.redirect };
  return null;
}

/** A site record read from KV, or null for anything malformed. */
export function readSiteRecord(value: unknown): SiteRecord | null {
  if (!isObject(value)) return null;
  const state = SITE_STATES.find((s) => s === value.state);
  if (!state || typeof value.primary !== 'string') return null;
  return {
    state,
    buildId: typeof value.buildId === 'string' ? value.buildId : null,
    primary: value.primary,
    ...(Array.isArray(value.frameOrigins)
      ? {
          frameOrigins: value.frameOrigins.filter(
            (o): o is string =>
              typeof o === 'string' &&
              (FRAME_ORIGIN.test(o) || /^http:\/\/localhost:\d{2,5}$/.test(o)),
          ),
        }
      : {}),
  };
}

// --- What the editor reads -----------------------------------------------------------------------------------------

export type Rating = 'good' | 'needs-work' | 'poor';

export type PageSpeed = {
  route: string;
  title: string;
  /** HTML, CSS, script and the preloaded font, in bytes. */
  bytes: number;
  imageCount: number;
  imageBytesPhone: number;
  lcpMs: number;
  cls: number;
  inpMs: number;
  ratings: { lcp: Rating; cls: Rating; inp: Rating };
  fixes: string[];
};

export type BuildSummary = {
  id: string;
  /** Epoch ms. */
  at: number;
  /** Who published it: their display name, or null when unknown. */
  by: string | null;
  kind: 'publish' | 'rollback';
  /** For a rollback, the build it went back to. */
  ofBuild: string | null;
  pages: number;
  /** Every file of the build, in bytes, pictures not included. */
  bytes: number;
  /** Whether its files are still kept (Roll Back can reach it). */
  kept: boolean;
  /** Estimated vitals and weights per page; the home page first. */
  speed: PageSpeed[];
  /** A timed change's own publish: which rule's, what it did, and a few words of it. */
  timed?: { rule: string; name: string; did: 'up' | 'down' | 'changed'; what: string };
};

export const DOMAIN_STATES = [
  'waiting_dns',
  'issuing',
  'live',
  'dns_error',
  'certificate_error',
] as const;
export type DomainState = (typeof DOMAIN_STATES)[number];

export type DnsRecord = { type: 'CNAME' | 'TXT'; name: string; value: string };

export type DomainStatus = {
  hostname: string;
  state: DomainState;
  /** The sentence for an error state, in livesites's words. */
  detail: string | null;
  /** The records to add at the DNS provider: the CNAME, and a TXT when Cloudflare asks for ownership proof. */
  records: DnsRecord[];
  /** Epoch ms of the last check, or null. */
  checkedAt: number | null;
  /** Epoch ms when a domain that has never been Live is released (7 days after it was added), else null. */
  releasesAt: number | null;
};

export type PublishAddress = {
  /** The free name (`harbour-and-hearth`). */
  name: string;
  /** Its internal key (`harbour-and-hearth.livesites.app`, free-address.ts): never shown, never a URL. */
  host: string;
  /** The free address's URL (`https://www.livesites.app/live/harbour-and-hearth/`). */
  freeUrl: string;
  /** The site's primary address, `https://…`, which the panel opens and copies: the custom domain while it is Live,
   *  else `freeUrl`. */
  url: string;
};

/** What a published page is told of one of our own files on it (`/_file/<code>`, video-and-embeds.md "What the page
 *  carries of a file"): its name while its site link opens it, or that it has gone, and never why. */
export type SiteFileAnswer = { name: string } | { gone: true };

export type ThemePart = 'colours' | 'type' | 'shape' | 'motion';

/** One of the changes `changes` counts, named (site-dashboard.md "What it shows, in order"). */
export type PublishChange =
  | {
      kind: 'page';
      pageId: string;
      /** Null for one removed. */ title: string | null;
      change: 'added' | 'edited' | 'removed';
    }
  | { kind: 'theme'; /** Empty when it can't be said. */ parts: ThemePart[] }
  | { kind: 'header' | 'footer' | 'settings' | 'badge' };

export type PublishState = 'never' | SiteState;

export type PublishStatus = {
  state: PublishState;
  address: PublishAddress | null;
  /** An unpublished site still holding its free address: from when it may be released. Absent otherwise. */
  addressReleasesAt?: number;
  liveBuild: BuildSummary | null;
  /** How many changes the live site is behind the saved site; null before a first publish. */
  changes: number | null;
  /** What they are. Absent before a first publish. */
  changed?: PublishChange[];
  /** Newest first, at most 20. */
  history: BuildSummary[];
  domain: DomainStatus | null;
  customDomains: {
    /** Set up on this deployment (CUSTOM_DOMAINS on, with its token and zone). */
    available: boolean;
    /** The owner's tier includes them; null with Pro off (included). */
    included: boolean | null;
  };
  can: {
    /** Publish and Roll Back. */
    publish: boolean;
    /** Address, Unpublish and custom domains (the owner). */
    manage: boolean;
    /** Signed in (a guest may not publish). */
    signedIn: boolean;
  };
  /** "Built with livesites" at the foot of every page: shown, and whether the owner may hide it (Pro). A
   *  change takes effect at the next publish. */
  badge: { shown: boolean; canHide: boolean };
  /** A free name suggested from the site's name, for the first publish. */
  suggestion: string;
  /** The domain free addresses' internal keys use (`livesites.app`). */
  sitesDomain: string;
  /** What a free name is typed after, a free address's URL without its name (`https://www.livesites.app/live/`). */
  freeAddressBase: string;
  /** Pages left out until connected content fills them. */
  skipped: string[];
  /** The live build's connected sections and the version of what each drew (docs/specs/050-connected-content
   *  "Publishing"): the editor counts each whose source has changed since as one more change to publish. */
  connected?: Record<string, string>;
  /** The publishes rules made that were stopped since the last one that went live, newest first and one for each rule
   *  (an Editor's alone). Absent with none. */
  stopped?: StoppedPublish[];
  /** The site's timed changes, the next to happen first. Absent with none. */
  timed?: TimedChange[];
  /** Words from outside waiting for a yes, and the last answers (an Editor's alone). Absent with none. */
  asks?: TimedAsk[];
  /** The last publish made because connected content changed (an Editor's alone). */
  republished?: { at: number; source: string; name: string; edits: number };
};

// --- Timed changes (docs/specs/040-publishing/timed-changes.md) ---------------------------------------------------------

/** What a part holds: words, a picture, a link (null for none), or whether a section shows. */
export type TimedValue =
  | string
  | null
  | { src: string; alt: string }
  | { kind: 'page'; pageId: string }
  | { kind: 'url'; url: string }
  | { kind: 'email'; email: string }
  | { kind: 'section'; sectionId: string }
  | { show: boolean; except?: ('tablet' | 'phone')[] };

/** A link a notice ends with. */
export type TimedNotice = {
  words: string;
  link?: {
    words: string;
    to:
      | { kind: 'page'; pageId: string }
      | { kind: 'url'; url: string }
      | { kind: 'email'; email: string }
      | { kind: 'section'; sectionId: string };
  };
};

/** One thing a timed change has up, or will have. */
export type TimedPartView = {
  /** What two changes share when they cover the same thing. */
  key: string;
  kind: 'notice' | 'text' | 'link' | 'picture' | 'shown';
  /** The part by the name it was picked with. */
  name?: string;
  sectionId?: string;
  nodeId?: string;
  notice?: TimedNotice;
  now?: TimedValue;
  /** What was there, to show and compare. */
  was?: TimedValue;
  /** Deleted since. */
  gone?: true;
  /** A person's own words show in its place (Show Mine Now). */
  mine?: true;
};

export const TIMED_STATES = [
  'coming',
  'showing',
  'down',
  'trying',
  'missed',
  'stuck',
  'gone',
  'waiting',
  'off',
] as const;
export type TimedState = (typeof TIMED_STATES)[number];

/** A rule's timed change as every place shows it. Times are epoch ms. */
export type TimedChange = {
  rule: string;
  name: string;
  /** Who made the rule. */
  by: string | null;
  state: TimedState;
  /** This time round's start and end; null for none (a change with no date, or no end). */
  from: number | null;
  until: number | null;
  /** The next time round's, once this one is over, for one that comes every year. */
  next: number | null;
  yearly: boolean;
  timeZone: string;
  parts: TimedPartView[];
  /** When it went up, and how late; when it came down. */
  upAt?: number;
  lateMs?: number;
  downAt?: number;
  /** Failing: how often, since when, when it is tried again and when it stops being. */
  tries?: number;
  failedAt?: number;
  tryAt?: number;
  tryUntil?: number;
  /** Why it failed, was missed or waits, in words. */
  reason?: string;
  /** Waiting: the site isn't live, or has no copy kept yet. */
  waits?: 'not_live' | 'no_copy';
  /** A week before it goes up again: its words are still to be checked. */
  check?: true;
  /** It missed its time and its end is still ahead: it can be put up now. */
  canPutUp?: true;
  /** Others up, or to be up at the same time, that change the same thing. */
  overlaps?: { rule: string; name: string }[];
};

export const ASK_STATES = ['waiting', 'live', 'unused', 'dropped', 'replaced'] as const;
export type AskState = (typeof ASK_STATES)[number];
/** Words from outside the site that wait for a person's yes, or had their answer. */
export type TimedAsk = {
  id: string;
  rule: string;
  name: string;
  state: AskState;
  at: number;
  /** When nobody's answer drops it. */
  until: number;
  /** When and by whom it was answered. */
  saidAt?: number;
  by?: string | null;
  parts: TimedPartView[];
  /** Another of the same rule's was asked since, or before. */
  again?: true;
};

/** The published copy a timed change is laid over, for Preview (an Editor's alone). */
export type PublishedCopy = { site: unknown; connected: Record<string, unknown> };

/** A rule's publish that was stopped: the live site stayed as it was. */
export type StoppedPublish = {
  /** Epoch ms. */
  at: number;
  /** The rule's id, for one of this site's; its name either way. */
  ruleId: string | null;
  rule: string;
  error: PublishError;
  message: string;
  problems: PublishProblem[];
};

export type PublishProblem = {
  code: string;
  route: string | null;
  nodeId?: string;
  /** Where else to look when one problem is on several pages: a section on each, the first page first. */
  places?: { route: string; nodeId: string }[];
  message: string;
  blocking: boolean;
};

export const PUBLISH_STEPS = ['snapshot', 'pictures', 'build', 'check', 'upload', 'live'] as const;
export type PublishStep = (typeof PUBLISH_STEPS)[number];

/** One line of a publish's NDJSON progress. */
export type PublishEvent =
  | { type: 'step'; step: PublishStep; detail: string }
  | { type: 'done'; status: PublishStatus; warnings: PublishProblem[] }
  | {
      type: 'failed';
      error: PublishError;
      message: string;
      problems?: PublishProblem[];
      retryAfter?: number;
    };

export const PUBLISH_ERRORS = [
  'name_invalid',
  'domain_invalid',
  'sign_in_required',
  'forbidden',
  'custom_domain_needs_pro',
  'taken_down',
  'not_found',
  'name_taken',
  'domain_taken',
  'not_published',
  'not_a_site',
  'publish_running',
  'checks_failed',
  'publish_limited',
  'cloudflare_failed',
  'publishing_off',
  'publish_failed',
] as const;
export type PublishError = (typeof PUBLISH_ERRORS)[number];

/** The body of a refused publishing request. */
export type PublishRefusal = {
  error: PublishError;
  message: string;
  reason?: string;
  problems?: PublishProblem[];
  retryAfter?: number;
  owner?: string;
};

/** The NDJSON content type a publish streams its progress in. */
export const PUBLISH_EVENTS_TYPE = 'application/x-ndjson';

/** Report reasons on the Report This Site page (docs/specs/040-publishing/abuse.md "Reporting a site"). */
export const REPORT_REASONS = [
  { id: 'phishing', label: 'Phishing or Fraud', serious: true },
  { id: 'malware', label: 'Malware', serious: true },
  { id: 'spam', label: 'Spam', serious: false },
  { id: 'hate', label: 'Hate or Harassment', serious: false },
  { id: 'sexual', label: 'Sexual Content', serious: false },
  { id: 'impersonation', label: 'Impersonation', serious: false },
  { id: 'copyright', label: 'Copyright', serious: false },
  { id: 'other', label: 'Something Else', serious: false },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['id'];

export function isReportReason(v: unknown): v is ReportReason {
  return REPORT_REASONS.some((r) => r.id === v);
}

export const REPORT_NOTE_MAX = 500;
