// A product's GitHub App: its settings, and the numbers every App shares. Each product has an App of its own, with its
// own permissions; what they share is how an App signs in, checks a delivery and connects an installation. A product is
// off while any secret is missing: `githubAppOf` is null, and its doors answer 404.

/** The largest delivery body read, declared or counted (GitHub's own cap is 25 MB; ours are small). */
export const WEBHOOK_BODY_MAX = 1024 * 1024;
/** One page of GitHub's repository list (`per_page`'s cap). */
export const INSTALLATION_REPOSITORIES_LISTED = 100;
/** The pages of an installation's repositories read: 1,000 repositories, a connect's calls bounded. */
export const REPOSITORY_PAGES_MAX = 10;
/** How long a network over its refused signatures is turned away before its body is read. */
export const REFUSED_NETWORK_TURNED_AWAY_MS = 60_000;
/** The turned-away networks a worker remembers at once; the oldest goes past it. */
export const REFUSED_NETWORKS_KEPT = 1000;
/** How long a connect's state lives: long enough to install the App on GitHub. */
export const CONNECT_STATE_TTL_MS = 10 * 60 * 1000;
/** Where GitHub sends the person back, and the only path the connect's cookie is sent to. */
export const GITHUB_CALLBACK_PATH = '/api/github/callback';
/** How long a delivery id is remembered: GitHub redelivers deliveries up to 3 days old. */
export const DELIVERY_KEEP_MS = 3 * 24 * 60 * 60 * 1000;
/** Every call to GitHub gives up after this. */
export const GITHUB_FETCH_TIMEOUT_MS = 10_000;

export const GITHUB_API = 'https://api.github.com';
export const GITHUB_WEB = 'https://github.com';

export type GithubApp = {
  appId: string;
  slug: string;
  privateKey: string;
  clientId: string;
  clientSecret: string;
  webhookSecret: string;
  // The product, as the `User-Agent` GitHub asks every caller for.
  agent: string;
  // GitHub's two addresses: its own, or a local stand-in's in development.
  api: string;
  web: string;
};

/** The secrets an App needs, as each product's Worker names them. */
export type GithubAppEnv = {
  GITHUB_APP_ID?: string;
  GITHUB_APP_SLUG?: string;
  GITHUB_APP_PRIVATE_KEY?: string;
  GITHUB_APP_CLIENT_ID?: string;
  GITHUB_APP_CLIENT_SECRET?: string;
  GITHUB_WEBHOOK_SECRET?: string;
};

const set = (value: string | undefined): value is string =>
  typeof value === 'string' && value.trim() !== '';

/** The App's settings, or null when any is missing: the feature off. */
export function githubAppOf(
  env: GithubAppEnv,
  agent: string,
  at: { api?: string; web?: string } = {},
): GithubApp | null {
  const {
    GITHUB_APP_ID: appId,
    GITHUB_APP_SLUG: slug,
    GITHUB_APP_PRIVATE_KEY: privateKey,
    GITHUB_APP_CLIENT_ID: clientId,
    GITHUB_APP_CLIENT_SECRET: clientSecret,
    GITHUB_WEBHOOK_SECRET: webhookSecret,
  } = env;
  if (!set(appId) || !set(slug) || !set(privateKey) || !set(clientId) || !set(clientSecret))
    return null;
  if (!set(webhookSecret)) return null;
  return {
    appId: appId.trim(),
    slug: slug.trim(),
    privateKey,
    clientId: clientId.trim(),
    clientSecret,
    webhookSecret,
    agent,
    api: at.api ?? GITHUB_API,
    web: at.web ?? GITHUB_WEB,
  };
}
