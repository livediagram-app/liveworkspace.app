// Every Worker secret, in one place (liveworkspace/docs/specs/001-platform-scope/service-keys.md "The manifest").
//
// Each secret names its holders: the Worker, the name it holds the secret under, and whether that Worker sends it (puts
// it on its calls), receives it (checks it on calls in), or both. Its kind says where its value comes from:
//   internal  generated in process, set on exactly its holders, never stored anywhere but the Workers;
//   pasted    from outside (Google, Stripe, Turnstile, GitHub, Realtime, a registered accounts client, the operator's
//             admin token), asked for once at install;
//   manual    a one-off set by hand, never asked for.
// An internal secret rotates unless it carries `keep`, the reason the Rotate action prints for skipping it.
// service-keys-manifest.test.mjs holds this list to every Worker's Env and .dev.vars.example.

export const APPS = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
  'livesites',
  'livepeople',
];

/** The apps the one MCP runs a package for (liveworkspace/apps/mcp/src/apps.ts): every app but livehuddle. */
export const MCP_APPS = APPS.filter((app) => app !== 'livehuddle');

/** Worker id to its folder. Only Workers that hold a secret are here. */
export const WORKERS = Object.freeze({
  ...Object.fromEntries(
    APPS.flatMap((app) => [
      [`${app}-api`, `${app}/apps/api`],
      [`${app}-router`, `${app}/apps/router`],
    ]),
  ),
  ...Object.fromEntries(
    [
      'accounts',
      'community',
      'drive',
      'export',
      'index',
      'mcp',
      'media',
      'subscription',
      'telemetry',
    ].map((w) => [w, `liveworkspace/apps/${w}`]),
  ),
});

/** The flag a Worker that both sends and receives a key gets in phase 2 of a rotation. */
export const SEND_NEXT_FLAG = 'SERVICE_KEYS_SEND_NEXT';
export const NEXT_SUFFIX = '_NEXT';

/**
 * Names a Worker's Env or .dev.vars.example carries that are never secrets: plain vars a deploy, a default in code or a
 * local run sets (wrangler [vars] and hosted-vars.json keys are read from the files themselves).
 */
export const PLAIN = new Set([
  // livesites's publishing (livesites/docs/specs/040-publishing): where reports are mailed, the host's local api and
  // its local hostnames and router (where the person check's page is), and the Cloudflare for SaaS zone's id. Vars,
  // never secrets.
  'ABUSE_EMAIL',
  'API_ORIGIN',
  'APP_ORIGIN',
  'LOCAL_HOSTS',
  'SAAS_ZONE_ID',
  'SITES_DEV_ORIGIN',
  // livesites's connected content (livesites/docs/specs/050-connected-content): the source apps' api origins when no
  // service binding is set, the local-only fixed sources, and the host's local liveplanner origin. Vars, never secrets.
  'CONNECTED_FIXTURES',
  'FORMS_API_ORIGIN',
  'LIVEDIAGRAM_API_ORIGIN',
  'LIVEDESIGN_API_ORIGIN',
  'LIVEDOCUMENTS_API_ORIGIN',
  'LIVEKNOWLEDGE_API_ORIGIN',
  'LIVEPLANNER_API_ORIGIN',
  'AI_DAILY_CAP',
  'AI_DRAW_REPLAY',
  'AI_GATEWAY',
  'AI_REQUIRE_SIGN_IN',
  'AUTH_ORIGIN',
  'BUILD_ID',
  'CALLS_ALERT_TO',
  'CALLS_USAGE_TEST_GB',
  'CLI_MIN_VERSION',
  'COMMUNITY_ENABLED',
  'DEV_FREE_LIMITS',
  'DRAFTS_RECORDED',
  'E2E_CLAUDE_STAND_IN',
  'EMAIL_DEFAULT_TIME_ZONE',
  'EMAIL_SEND_WINDOW',
  'FORUM_CHECK_LOCAL',
  // livediagram's stand-in GitHub, read only with APP_BASE_URL on localhost.
  'GITHUB_API_URL',
  'GITHUB_WEB_URL',
  'GOOGLE_BASE_URL',
  'INDEX_ENABLED',
  'INDEX_URL',
  'MEDIA_ENABLED',
  'MEDIA_URL',
  'SERVE_APP_PACKAGES',
]);

const up = (app) => app.toUpperCase();
const h = (worker, name, sends, receives) => ({ worker, name, sends, receives });
const pair = (id, holders, extra = {}) => ({
  id,
  kind: 'internal',
  format: 'hex',
  holders,
  ...extra,
});
const pasted = (worker, name, about) => ({
  id: `${worker}:${name}`,
  kind: 'pasted',
  about,
  holders: [h(worker, name, false, true)],
});
const manual = (worker, name, about) => ({
  id: `${worker}:${name}`,
  kind: 'manual',
  about,
  holders: [h(worker, name, false, true)],
});

const perApp = APPS.flatMap((app) => {
  const api = `${app}-api`;
  const U = up(app);
  return [
    pair(`index-${app}`, [
      h(api, 'INDEX_KEY', true, true),
      h('index', `INDEX_KEY_${U}`, true, true),
    ]),
    pair(`media-${app}`, [
      h(api, 'MEDIA_KEY', true, true),
      h('media', `MEDIA_KEY_${U}`, true, true),
    ]),
    pair(`community-${app}`, [
      h(api, 'COMMUNITY_KEY', true, true),
      h('community', `COMMUNITY_KEY_${U}`, true, true),
    ]),
    pair(`subscription-${app}`, [
      h(api, 'SUBSCRIPTION_KEY', true, false),
      h('subscription', `SUBSCRIPTION_KEY_${U}`, false, true),
    ]),
    pair(`drive-${app}`, [
      h(api, 'DRIVE_KEY', false, true),
      h('drive', `DRIVE_KEY_${U}`, true, false),
    ]),
    pair(`data-export-${app}`, [
      h(api, 'DATA_EXPORT_KEY', false, true),
      h('export', `DATA_EXPORT_KEY_${U}`, true, false),
    ]),
    pair(`telemetry-${app}`, [
      h(api, 'TELEMETRY_KEY', true, false),
      h('accounts', `TELEMETRY_KEY_${U}`, true, false),
      h('media', `TELEMETRY_KEY_${U}`, true, false),
      ...(MCP_APPS.includes(app) ? [h('mcp', `${U}_TELEMETRY_KEY`, true, false)] : []),
      h('telemetry', `TELEMETRY_KEY_${U}`, false, true),
    ]),
    pasted(
      api,
      'ACCOUNTS_URL',
      `${app}'s accounts origin (https://www.liveworkspace.app on the hosted apps)`,
    ),
    pasted(
      api,
      'API_RESOURCE',
      `${app}'s api resource, its access tokens' audience (https://${app}.app/api)`,
    ),
    pasted(api, 'ACCOUNTS_CLIENT_ID', `the accounts OAuth client ${app} was registered as`),
    pasted(api, 'ACCOUNTS_CLIENT_SECRET', `that client's secret`),
    ...(app === 'liveknowledge' || app === 'livesites' || app === 'livepeople'
      ? []
      : [manual(api, 'MIGRATION_KEY', 'the old livediagram.app move, set only while it runs')]),
  ];
});

const platform = [
  pair('merge', [
    h('accounts', 'INDEX_MERGE_KEY', true, true),
    h('index', 'MERGE_KEY', true, true),
  ]),
  pair('drive-to-index', [
    h('drive', 'INDEX_KEY_DRIVE', true, false),
    h('index', 'INDEX_KEY_DRIVE', false, true),
  ]),
  pair('index-to-drive', [
    h('index', 'DRIVE_KEY_INDEX', true, false),
    h('drive', 'DRIVE_KEY_INDEX', false, true),
  ]),
  pair('accounts-to-drive', [
    h('accounts', 'DRIVE_KEY_ACCOUNTS', true, false),
    h('drive', 'DRIVE_KEY_ACCOUNTS', false, true),
  ]),
  pair('export-accounts', [
    h('accounts', 'EXPORT_KEY_ACCOUNTS', true, true),
    h('export', 'EXPORT_KEY_ACCOUNTS', true, true),
  ]),
  pair('export-to-index', [
    h('export', 'INDEX_KEY_EXPORT', true, false),
    h('index', 'INDEX_KEY_EXPORT', false, true),
  ]),
  pair('export-to-media', [
    h('export', 'MEDIA_KEY_EXPORT', true, false),
    h('media', 'MEDIA_KEY_EXPORT', false, true),
  ]),
  // Send Feedback's capture (liveworkspace/docs/specs/007-community/feedback.md): Community uploads it as liveplanner's
  // picture with a key of its own, which the media service lets only upload.
  pair('community-to-media', [
    h('community', 'FEEDBACK_MEDIA_KEY', true, false),
    h('media', 'MEDIA_KEY_COMMUNITY', false, true),
  ]),
  pair('media-to-accounts', [
    h('media', 'ACCOUNTS_KEY_MEDIA', true, false),
    h('accounts', 'ACCOUNTS_KEY_MEDIA', false, true),
  ]),
  // A published livesites Contact form's card in a liveplanner plan (livesites/docs/specs/040-publishing/hosting.md
  // "Contact answers"): livesites's api calls liveplanner's internal site-contact door with it.
  pair('livesites-to-liveplanner', [
    h('livesites-api', 'LIVEPLANNER_KEY', true, false),
    h('liveplanner-api', 'LIVEPLANNER_KEY_LIVESITES', false, true),
  ]),
  pair('media-to-index', [
    h('media', 'INDEX_KEY_MEDIA', true, true),
    h('index', 'INDEX_KEY_MEDIA', true, true),
  ]),
  pair('subscription-liveworkspace', [
    h('subscription', 'SUBSCRIPTION_KEY_LIVEWORKSPACE', true, true),
    h('accounts', 'SUBSCRIPTION_KEY', true, false),
    h('index', 'SUBSCRIPTION_KEY', true, false),
    h('media', 'SUBSCRIPTION_KEY', true, true),
  ]),
  pair('workspace-proxy', [
    ...APPS.map((app) => h(`${app}-router`, 'WORKSPACE_PROXY_SECRET', true, false)),
    h('accounts', 'WORKSPACE_PROXY_SECRET', false, true),
    h('index', 'WORKSPACE_PROXY_SECRET', false, true),
  ]),

  // A Worker's own signing and sealing secrets: generated once, never rotated by the action.
  pair('better-auth', [h('accounts', 'BETTER_AUTH_SECRET', false, true)], {
    keep: 'signs every session: rotating it signs everyone out',
  }),
  pair(
    'vapid',
    [
      h('accounts', 'VAPID_PUBLIC_KEY', false, true),
      h('accounts', 'VAPID_PRIVATE_KEY', false, true),
    ],
    {
      format: 'vapid',
      keep: "every phone's push subscription is bound to the public key",
    },
  ),
  pair('accounts-ai-key-secret', [h('accounts', 'AI_KEY_SECRET', false, true)], {
    format: 'versioned',
    keep: 'every stored AI key is sealed under it (it has its own rotation, ai-keys.md)',
  }),
  pair('liveknowledge-ai-key-secret', [h('liveknowledge-api', 'AI_KEY_SECRET', false, true)], {
    keep: "every knowledgebase's stored AI key is sealed under it",
  }),
  pair('livediagram-github-token-key', [h('livediagram-api', 'GITHUB_TOKEN_KEY', false, true)], {
    format: 'base64',
    keep: "seals every person's GitHub sign-in for diagrams kept in GitHub",
  }),
  pair('drive-token-key', [h('drive', 'DRIVE_TOKEN_KEY', false, true)], {
    format: 'base64',
    keep: 'seals every stored Drive refresh token',
  }),
  pair('webhook-key', [h('index', 'WEBHOOK_KEY', false, true)], {
    format: 'base64',
    keep: "seals every webhook's URL and signing secret",
  }),
  pair('grant-signing-key', [h('index', 'GRANT_SIGNING_KEY', false, true)], {
    format: 'grant-jwk',
    keep: 'signs every outstanding grant',
  }),

  pasted('accounts', 'TURNSTILE_SECRET_KEY', 'Turnstile on "send code" (its site key is a var)'),
  pasted(
    'accounts',
    'ADMIN_TOKEN',
    'your own token for registering apps (POST /api/auth/internal/clients)',
  ),
  pasted('accounts', 'GOOGLE_CLIENT_ID', 'the Google OAuth client for "Continue with Google"'),
  pasted('accounts', 'GOOGLE_CLIENT_SECRET', "that Google client's secret"),
  pasted('accounts', 'GITHUB_CLIENT_ID', 'the GitHub OAuth app for "Continue with GitHub"'),
  pasted('accounts', 'GITHUB_CLIENT_SECRET', "that GitHub OAuth app's client secret"),
  manual(
    'accounts',
    'LEGACY_GUEST_ID_HMAC_SECRET',
    "the old livediagram.app's guest secret, for the migration",
  ),
  manual(
    'accounts',
    'LEGACY_GUEST_REKEY_SECRET',
    "the old site's guests' re-key secret, never changed once used",
  ),
  manual(
    'accounts',
    'AI_KEY_SECRET_PREVIOUS',
    "AI_KEY_SECRET's previous value, only while its own rotation runs",
  ),
  pasted('drive', 'GOOGLE_CLIENT_SECRET', "the Drive mirror's Google OAuth client secret"),
  pasted(
    'community',
    'FEEDBACK_WEBHOOK_SECRET',
    "the liveworkspace Feedback board's Incoming Webhook rule secret (lwh_...), minted by that liveplanner rule",
  ),
  pasted('subscription', 'STRIPE_SECRET_KEY', "Stripe's secret key"),
  pasted('subscription', 'STRIPE_WEBHOOK_SECRET', "Stripe's webhook signing secret"),
  pasted(
    'subscription',
    'ACCOUNTS_CLIENT_ID',
    'the accounts OAuth client the subscription service was registered as',
  ),
  pasted('subscription', 'ACCOUNTS_CLIENT_SECRET', "that client's secret"),
  pasted('livehuddle-api', 'REALTIME_APP_ID', 'the Cloudflare Realtime app id for calls'),
  pasted('livehuddle-api', 'REALTIME_APP_TOKEN', "that Realtime app's token"),
  pasted('livehuddle-api', 'TURN_KEY_ID', 'the Cloudflare TURN key id'),
  pasted('livehuddle-api', 'TURN_KEY_API_TOKEN', "that TURN key's API token"),
  pasted('livehuddle-api', 'CALLS_ANALYTICS_TOKEN', "a token that reads the account's calls usage"),
  ...[
    'GITHUB_APP_ID',
    'GITHUB_APP_SLUG',
    'GITHUB_APP_PRIVATE_KEY',
    'GITHUB_APP_CLIENT_ID',
    'GITHUB_APP_CLIENT_SECRET',
    'GITHUB_WEBHOOK_SECRET',
  ].flatMap((name) => [
    pasted('liveplanner-api', name, "liveplanner's GitHub App"),
    pasted('livediagram-api', name, "livediagram's GitHub App, for diagrams kept in GitHub"),
  ]),
];

// livesites's publishing (livesites/docs/specs/040-publishing/blueprints/publish-api.md "Bindings and secrets"): both
// the owner's, set by hand once Cloudflare for SaaS and moderation are set up.
const publishing = [
  manual(
    'livesites-api',
    'CLOUDFLARE_SAAS_TOKEN',
    'a Cloudflare API token with SSL and Certificates: Edit on the livesites.app zone, for custom domains',
  ),
  manual(
    'livesites-api',
    'MODERATION_TOKEN',
    "the moderation door's bearer token, for site takedowns",
  ),
  // The person check on published forms (livesites/docs/specs/040-publishing/hosting.md "The person check"): the
  // Turnstile widget's secret, set by hand once the widget is made (its site key is a var). Unset, every post is refused.
  manual(
    'livesites-api',
    'TURNSTILE_SECRET_KEY',
    "the livesites forms Turnstile widget's secret, for the person check on every published form post",
  ),
];

export const SECRETS = Object.freeze([...perApp, ...platform, ...publishing]);

/** Whether an internal secret rotates. */
export const rotates = (secret) => secret.kind === 'internal' && !secret.keep;

/** The holders of every secret, by Worker. */
export function holdersByWorker(secrets = SECRETS) {
  const by = new Map();
  for (const secret of secrets)
    for (const holder of secret.holders) {
      if (!by.has(holder.worker)) by.set(holder.worker, []);
      by.get(holder.worker).push({ secret, holder });
    }
  return by;
}

/** Workers that both send and receive some secret: their env must go through the rotation's wrapper. */
export function wrappedWorkers(secrets = SECRETS) {
  return [
    ...new Set(
      secrets.flatMap((s) => s.holders.filter((x) => x.sends && x.receives).map((x) => x.worker)),
    ),
  ].sort();
}
