// The sign-up channels (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"): a first
// touch reduced to one token from a closed list, which is all that ever leaves the app's api, as the type of
// `Session·Attributed`. The raw source, campaign and referrer never do.

import { LOCAL_PORTS, type SiteId } from '@liveworkspace/sites';
import { firstTouchFromCookies, type FirstTouch } from './first-touch';

/** Every channel, in the order the dashboard lists a tie. */
export const SIGNUP_CHANNELS = [
  'ProductHunt',
  'Directory',
  'Share',
  'Comparison',
  'Template',
  'Embed',
  'Invite',
  'Search',
  'AI',
  'Social',
  'Email',
  'Paid',
  'Campaign',
  'CrossApp',
  'Referral',
  'Direct',
  'Unknown',
] as const;

export type SignupChannel = (typeof SIGNUP_CHANNELS)[number];

export function isSignupChannel(value: unknown): value is SignupChannel {
  return typeof value === 'string' && (SIGNUP_CHANNELS as readonly string[]).includes(value);
}

/** The dashboard's name for each channel, in Title Case. */
export const SIGNUP_CHANNEL_TITLES: Record<SignupChannel, string> = {
  ProductHunt: 'Product Hunt',
  Directory: 'Directories',
  Share: 'Shared Links',
  Comparison: 'Comparison Pages',
  Template: 'Template Pages',
  Embed: 'Embeds',
  Invite: 'Team Invitations',
  Search: 'Search',
  AI: 'AI Assistants',
  Social: 'Social',
  Email: 'Email',
  Paid: 'Paid',
  Campaign: 'Other Campaigns',
  CrossApp: 'Our Other Sites',
  Referral: 'Other Sites',
  Direct: 'Direct',
  Unknown: 'Not Known',
};

const SITE_IDS = Object.keys(LOCAL_PORTS) as SiteId[];

// Names in a utm_source or ref, matched as whole words of it (`google`, `google-ads`, `news.google`).
const PRODUCT_HUNT = ['producthunt', 'product-hunt', 'ph'];
const DIRECTORIES = [
  'directory',
  'marketplace',
  'mcp',
  'mcp-registry',
  'mcpso',
  'mcp.so',
  'smithery',
  'glama',
  'pulsemcp',
  'mcpservers',
  'chrome-web-store',
  'chromewebstore',
  'alternativeto',
  'g2',
  'capterra',
  'saashub',
];
const SOCIAL = [
  'twitter',
  'x',
  'linkedin',
  'reddit',
  'facebook',
  'instagram',
  'youtube',
  'hackernews',
  'hn',
  'bluesky',
  'bsky',
  'mastodon',
  'threads',
  'tiktok',
];
const AI = ['chatgpt', 'openai', 'claude', 'anthropic', 'perplexity', 'gemini', 'copilot'];
const SEARCH = [
  'google',
  'bing',
  'duckduckgo',
  'ecosia',
  'yahoo',
  'brave',
  'kagi',
  'yandex',
  'baidu',
];
const EMAIL = ['email', 'newsletter'];
const PAID = ['cpc', 'ppc', 'paid', 'paid-social', 'paidsocial', 'display'];

// Hosts, matched as the host or any subdomain of it.
const PRODUCT_HUNT_HOSTS = ['producthunt.com'];
const AI_HOSTS = [
  'chatgpt.com',
  'chat.openai.com',
  'claude.ai',
  'perplexity.ai',
  'gemini.google.com',
  'copilot.microsoft.com',
];
const SOCIAL_HOSTS = [
  't.co',
  'x.com',
  'twitter.com',
  'linkedin.com',
  'lnkd.in',
  'reddit.com',
  'facebook.com',
  'instagram.com',
  'youtube.com',
  'news.ycombinator.com',
  'bsky.app',
  'threads.net',
  'tiktok.com',
];
const SEARCH_HOSTS = [
  'bing.com',
  'duckduckgo.com',
  'ecosia.org',
  'search.yahoo.com',
  'search.brave.com',
  'kagi.com',
  'yandex.ru',
  'yandex.com',
  'baidu.com',
];

// A source is matched by its words: `product-hunt`, `google-ads`, `newsletter_dec` all read.
function sourceHas(source: string, names: readonly string[]): boolean {
  if (names.includes(source)) return true;
  const words = source.split(/[._-]+/).filter(Boolean);
  return names.some((name) => words.includes(name));
}

function hostIs(host: string, domains: readonly string[]): boolean {
  return domains.some((d) => host === d || host.endsWith(`.${d}`));
}

// Google's search lives on many country domains (google.co.uk, google.de): any host with a `google` label
// followed only by letters and dots, but the assistant's, which AI_HOSTS takes first. Read in one pass over
// the labels rather than with a regex, which backtracks on a long `google.google.google…` referrer.
function isGoogleHost(host: string): boolean {
  // Where the run of letters and dots that ends the host starts.
  let tail = host.length;
  while (tail > 0 && isLetterOrDot(host.charCodeAt(tail - 1))) tail -= 1;
  let start = 0;
  for (const label of host.split('.')) {
    const after = start + label.length + 1;
    if (label === 'google' && after >= tail && after < host.length) return true;
    start = after;
  }
  return false;
}

function isLetterOrDot(code: number): boolean {
  return code === 46 || (code >= 97 && code <= 122);
}

function isSearchHost(host: string): boolean {
  return hostIs(host, SEARCH_HOSTS) || isGoogleHost(host);
}

function isMastodonHost(host: string): boolean {
  return host === 'mastodon.social' || host.startsWith('mastodon.');
}

/** Whether a host is one of liveworkspace's sites (bare, `www.`, `staging.` or any other subdomain). */
export function isOwnSiteHost(host: string): boolean {
  return hostIs(host, SITE_IDS);
}

function channelOfSource(source: string, medium: string): SignupChannel {
  if (sourceHas(source, PRODUCT_HUNT)) return 'ProductHunt';
  if (medium === 'directory' || sourceHas(source, DIRECTORIES)) return 'Directory';
  if (EMAIL.includes(medium) || sourceHas(source, EMAIL)) return 'Email';
  if (PAID.includes(medium)) return 'Paid';
  if (sourceHas(source, SOCIAL)) return 'Social';
  if (sourceHas(source, AI)) return 'AI';
  if (sourceHas(source, SEARCH)) return 'Search';
  return 'Campaign';
}

function channelOfReferrer(host: string): SignupChannel {
  if (isOwnSiteHost(host)) return 'CrossApp';
  if (hostIs(host, PRODUCT_HUNT_HOSTS)) return 'ProductHunt';
  if (hostIs(host, AI_HOSTS)) return 'AI';
  if (hostIs(host, SOCIAL_HOSTS) || isMastodonHost(host)) return 'Social';
  if (isSearchHost(host)) return 'Search';
  return 'Referral';
}

const LANDING_CHANNELS = {
  share: 'Share',
  embed: 'Embed',
  comparison: 'Comparison',
  invite: 'Invite',
  template: 'Template',
} as const satisfies Record<string, SignupChannel>;

/**
 * The one channel a first touch counts under: a tagged link first, then where it landed, then the site that
 * sent it, else Direct; Unknown without a first touch.
 */
export function signupChannelOf(touch: FirstTouch | null): SignupChannel {
  if (!touch) return 'Unknown';
  const source = touch.source || touch.ref;
  if (source) return channelOfSource(source, touch.medium);
  // A medium with no source still says what kind of link it was.
  if (touch.medium === 'directory') return 'Directory';
  if (EMAIL.includes(touch.medium)) return 'Email';
  if (PAID.includes(touch.medium)) return 'Paid';
  if (touch.landing) return LANDING_CHANNELS[touch.landing];
  if (touch.referrer) return channelOfReferrer(touch.referrer);
  return 'Direct';
}

/** The channel of the first touch in a request's Cookie header: what an app's api sends with a sign-up. */
export function signupChannelFromCookies(cookieHeader: string | null | undefined): SignupChannel {
  return signupChannelOf(firstTouchFromCookies(cookieHeader));
}
