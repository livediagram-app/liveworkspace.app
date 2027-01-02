# Integrating an app

What an app (livediagram, liveplanner, …) needs once it's registered ([sign-in.md](../003-accounts/sign-in.md#registering-an-app)).
It's written against livediagram's shape: a browser app sends `Authorization: Bearer <token>`
to an API Worker, and that token comes from the app's own Worker.

## Secrets and config on the app's Worker

| Name                              | Example                                                                                        |
| --------------------------------- | ---------------------------------------------------------------------------------------------- |
| `ACCOUNTS_URL`                    | `https://www.liveworkspace.app`                                                                |
| `ACCOUNTS_ISSUER`                 | `https://www.liveworkspace.app/api/auth` (the `issuer` in `/.well-known/openid-configuration`) |
| `ACCOUNTS_CLIENT_ID`              | from `register-client.ts`                                                                      |
| `ACCOUNTS_CLIENT_SECRET` (secret) | from `register-client.ts`                                                                      |
| `API_RESOURCE`                    | `https://livediagram.app/api`                                                                  |

## Three routes on the app's Worker

The refresh token lives in an `HttpOnly` cookie on the app's own domain. The browser never sees
it. It only ever holds a short-lived access token in memory.

```ts
import {
  authorizeUrl,
  createPkcePair,
  exchangeCode,
  randomState,
  refreshTokens,
} from '@liveworkspace/auth-client';

const credentials = (env: Env) => ({
  accountsUrl: env.ACCOUNTS_URL,
  clientId: env.ACCOUNTS_CLIENT_ID,
  clientSecret: env.ACCOUNTS_CLIENT_SECRET,
});
const callbackUrl = (request: Request) => new URL('/auth/callback', request.url).toString();

// GET /auth/sign-in → the accounts site
async function signIn(request: Request, env: Env) {
  const { verifier, challenge } = await createPkcePair();
  const state = randomState();
  const to = authorizeUrl({
    accountsUrl: env.ACCOUNTS_URL,
    clientId: env.ACCOUNTS_CLIENT_ID,
    redirectUri: callbackUrl(request),
    state,
    codeChallenge: challenge,
    resource: env.API_RESOURCE,
  });
  return new Response(null, {
    status: 302,
    headers: {
      location: to,
      'set-cookie': `lw_pkce=${state}.${verifier}; Path=/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
  });
}

// GET /auth/callback?code=…&state=… → back in the app, signed in
async function callback(request: Request, env: Env) {
  const url = new URL(request.url);
  const [state, verifier] = cookie(request, 'lw_pkce')?.split('.') ?? [];
  if (!state || state !== url.searchParams.get('state'))
    return new Response('Bad state', { status: 400 });
  const tokens = await exchangeCode(credentials(env), {
    code: url.searchParams.get('code') ?? '',
    redirectUri: callbackUrl(request),
    codeVerifier: verifier!,
    resource: env.API_RESOURCE,
  });
  const headers = new Headers({ location: '/' });
  headers.append('set-cookie', 'lw_pkce=; Path=/auth; Max-Age=0');
  headers.append('set-cookie', refreshCookie(tokens.refreshToken!));
  return new Response(null, { status: 302, headers });
}

// POST /auth/token → { accessToken, expiresAt } for the browser to send as Bearer
async function token(request: Request, env: Env) {
  const refreshToken = cookie(request, 'lw_refresh');
  if (!refreshToken) return Response.json({ signedIn: false }, { status: 401 });
  const tokens = await refreshTokens(credentials(env), {
    refreshToken,
    resource: env.API_RESOURCE,
  });
  return Response.json(
    { accessToken: tokens.accessToken, expiresAt: tokens.expiresAt },
    { headers: { 'set-cookie': refreshCookie(tokens.refreshToken!), 'cache-control': 'no-store' } },
  );
}

const refreshCookie = (value: string) =>
  `lw_refresh=${value}; Path=/auth; HttpOnly; Secure; SameSite=Strict; Max-Age=${30 * 24 * 3600}`;
```

(`cookie(request, name)` is whatever cookie reader the app already has.)

In production, pass `accountsFetch(env.ACCOUNTS)` as the last argument of `exchangeCode` and `refreshTokens`, so
they go over the service binding, and answer a failed refresh by `accountsRefused(err)`: signed out (401, cookie
cleared) only when it is true; otherwise 503 with the cookie kept, since the accounts site just didn't answer.

For a "Create account" button, pass `prompt: 'create'` to `authorizeUrl`. The accounts site then
opens its registration page (first name, last name, email, code) instead of sign-in. Everything
after that is the same.

`prompt: 'none'` never shows a page: the accounts site answers at once with a code when there is a
liveworkspace session and with `error=login_required` when there isn't. That is how an app signs
someone in without a click; `@liveworkspace/auth-client/silent` holds the whole of it, the page's boot
script, the `/api/auth/silent` route and the callback's half
([accounts.md](../003-accounts/accounts.md#signing-in-without-a-click)).

Who signed in comes from the ID token: `sub`, `email`, `name`, `given_name` and `family_name`.

In the browser, keep the access token in memory. Call `POST /auth/token` on load and again a
minute before `expiresAt`, then send the token as `Authorization: Bearer …`.
Refresh tokens rotate, and two tabs refreshing at once is fine: the accounts Worker replays the
same answer for five minutes.

## Deleting an account

An app's Delete Account closes the person's liveworkspace account, for every app, not just
the app's own data. Being signed in is not enough: the account needs the 6-digit code emailed to
it ([sign-in.md](../003-accounts/sign-in.md#closing-an-account)). The app's Worker has two routes,
and `@liveworkspace/auth-client` makes their answers, so every app answers the same:

```ts
import { confirmDeletionCode, requestDeletionCode } from '@liveworkspace/auth-client';

// POST /api/account/deletion-code: the code is emailed to the account.
const sent = await requestDeletionCode(credentials, accessToken);
return Response.json(sent.body, { status: sent.status });

// DELETE /api/account { code }: checked before anything is deleted.
const confirmed = await confirmDeletionCode(credentials, accessToken, body.code);
if (!confirmed.ok) return Response.json(confirmed.answer.body, { status: confirmed.answer.status });
await deleteAppData(env, userId);
await confirmed.closeAccount(); // `closeAccount`, with the same code
// then clear the refresh cookie: the refresh token died with the account
```

`credentials` is `{ accountsUrl: env.ACCOUNTS_URL, clientId: env.ACCOUNTS_CLIENT_ID, clientSecret:
env.ACCOUNTS_CLIENT_SECRET }`, or null where sign-in isn't set up (both routes then refuse). In that
order, a failure on the last step leaves a signed-in person who can try again with the same code; the
other way round, the app's data would be left with no account to reach it. The accounts Worker
needs the app's client secret as well as the token, so it runs in the Worker.

Once the account is closed and the page's session ended, the page goes to liveworkspace.app's Sorry to See You Go page
(`goodbyeUrlFor(location.host)` from `@liveworkspace/sites`, [site.md](../010-site/site.md#sorry-to-see-you-go-goodbye)),
as every app's does.

## Checking the token in the API Worker

Build the verifier once at module scope so the key set
stays cached for the life of the isolate:

```ts
import { createVerifier } from '@liveworkspace/auth-client';

let verify: ReturnType<typeof createVerifier> | undefined;

export async function accountOf(request: Request, env: Env) {
  verify ??= createVerifier({ issuer: env.ACCOUNTS_ISSUER, audience: env.API_RESOURCE });
  const token = bearerTokenOf(request.headers.get('authorization'));
  return token ? verify(token) : null; // { userId, email, emailVerified, scopes } | null
}
```

Fetch the key set through a service binding to accounts, not over its public route: a Worker's fetch to another
Worker's public route can stall (on 2026-11-13 those fetches stalled 5 s each and signed-in calls failed). Bind
`ACCOUNTS` to `liveworkspace-accounts` (staging: `liveworkspace-accounts-staging`) in the API Worker's
`wrangler.toml`, both environments, and pass it as `keysFrom`:

```ts
verify ??= createVerifier({
  issuer: env.ACCOUNTS_ISSUER,
  audience: env.API_RESOURCE,
  keysFrom: env.ACCOUNTS,
});
```

The binding is asked first, with jose's own cache and cooldown and a shorter timeout of 2 s (a binding that
stalls would otherwise hold a cold check for jose's 5 s before the public route is tried); the public route is
asked, with jose's default 5 s, only when it is missing, throws or times out, so a local run without accounts still checks tokens over `ACCOUNTS_URL`. The index's grant
keys come the same way: bind `INDEX` to `liveworkspace-index` (`-staging`), and `@liveworkspace/index-app`'s
`verifyGrant` passes it to `createGrantVerifier` as `keysFrom`, in the API Worker and in every item's Durable
Object (which gets the Worker's env, bindings included).

`userId` is the account id (`user_…`; accounts imported from Clerk keep their Clerk id), so everything keyed on
it (owner ids, team members, API tokens) is one id across apps. `email` + `emailVerified` are what team
invitations match on.

An API token (`lwt_…`) is checked at liveworkspace, never by the app: `@liveworkspace/auth-client/api-tokens`
holds the whole of it over the Worker's `ACCOUNTS_URL`, `ACCOUNTS_CLIENT_ID` and `ACCOUNTS_CLIENT_SECRET`.
`resolveApiToken(env, token)` answers the account behind a token (null when liveworkspace doesn't know it),
remembering each answer for a minute per isolate, and throws `AccountsUnavailable` when liveworkspace can't answer, so
the route answers 503. With any of the three unset it throws `AccountsNotConfigured`, answered
`503 sign_in_not_configured`: the app can't tell a good token from a bad one, so it never calls one bad. `mintApiToken` makes one for an
AI tool being connected and `revokePresentedToken` ends the one presented. `accountCredentials(env)` is the
client those calls use. Each product's api re-exports the module at `src/db/api-tokens.ts`.

## Installing the package

It is a workspace package, `@liveworkspace/auth-client` in `packages/auth-client`: add it to the app's
`package.json` as `"@liveworkspace/auth-client": "workspace:*"` (`corepack pnpm --filter <package> add
@liveworkspace/auth-client@workspace:*`).

## liveplanner

liveplanner is wired this way. Its routes live on its API Worker under `/api/auth/*`
(`liveplanner/apps/api/src/routes/auth.ts`), on the same origin as the app, and it uses the
workspace package directly (`"@liveworkspace/auth-client": "workspace:*"`). It derives the issuer
from `ACCOUNTS_URL` (`${ACCOUNTS_URL}/api/auth`) rather than taking `ACCOUNTS_ISSUER`. Register it
once per environment with its callback on each origin it serves (registering adds each origin's `/auth/guest`,
the guest hand-off's return):

```sh
ADMIN_TOKEN=… node apps/accounts/scripts/register-client.ts \
  --accounts https://www.liveworkspace.app \
  --name liveplanner \
  --app liveplanner.app \
  --redirect https://www.liveplanner.app/api/auth/callback \
  --redirect https://liveplanner.app/api/auth/callback \
  --resource https://liveplanner.app/api
```

Locally, against a development accounts Worker, the redirect is
`http://localhost:3200/api/auth/callback` (the router) and the resource `http://localhost/api`
(liveplanner/docs/development/local-development.md).

## The app's MCP

An app has no MCP Worker. Its `apps/mcp` is a package (no `wrangler.toml`, no `.env.example`, no dev or deploy
scripts) that exports `createMcpApp` with no authorization server of its own, and liveworkspace's one MCP
(`liveworkspace/apps/mcp`) runs it in process. Adding one is wiring on that Worker: the app's api service binding
(`<APP>_API`), its `<APP>_BASE_URL` var, an `<APP>_TELEMETRY_KEY` secret (the same value as the app's api
`TELEMETRY_KEY`), its entry in the one MCP's `apps.ts` and its tools' recorded copy for the eval. The app's api reports
the one MCP as its `OAUTH_ISSUER` (`https://mcp.liveworkspace.app`, staging `https://mcp-staging.liveworkspace.app`), so its CLI signs
in there; the app has no consent or device page of its own ([the app MCPs fold in](../021-mcp/mcp.md#the-app-mcps-fold-in)).

### Before the app is offered at the approval page

The approval page offers every app the MCP serves, so an app joins `apps.ts` only once its api can check a token **in
production as well as staging**. Four settings on the app's api do that, set per environment: `ACCOUNTS_URL`,
`ACCOUNTS_CLIENT_ID`, `ACCOUNTS_CLIENT_SECRET` and `API_RESOURCE`. Staging having them says nothing of production. Check
each environment, from the app's `apps/api`:

1. **The names are there:** `corepack pnpm exec wrangler secret list` (production) and the same with `--env staging` each
   list all four. It prints names, never values.
2. **Sign-in starts:** `curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://www.<app>.app/api/auth/sign-in`
   (and `https://staging.<app>.app/...`) answers a 302 to the accounts site. A 404 (`sign_in_not_configured`) means one of
   the four is missing.

Without them the app's calls fail through the MCP while the other apps answer
([One app refusing](../021-mcp/mcp.md#one-app-refusing)).

## Telemetry

An app's anonymous product events go to liveworkspace too, not to its own API. See
[telemetry.md](../008-telemetry/telemetry.md) for the batch format, the settings, and the steps for adding an app.

## Registered before launch

A new app is registered with every platform service before anyone can see it, so its build runs against the real
services and its launch is one small change. Until then it is **held**: every service accepts it, and nothing a
person sees lists it.

- **Accepted:** accounts takes its API resource, its OAuth client, its sign-in hand-off origins, its settings scope,
  its sign-ups and its phone devices; the index takes its items; media takes its uploads and previews; telemetry takes
  its events and its Workers' key; the Drive mirror writes its items' files (its format in `APP_FILE_FORMATS`, its
  doors in the service's `DRIVE_KEY_<APP>` and `APP_ORIGIN_<APP>`); its browser settings keys are known. Its API
  resource is in `INDEX_AUDIENCES` of every Worker that checks a person's token (the index, Drive, the Community and
  the subscription service, production and staging), or its pages read as signed out there: Pro's badges, plans and
  meters vanish from its Explorer and Settings ([subscription.md](../019-subscription/subscription.md#the-subscription-worker)).
- **Its own address:** the Explorer its router serves at `<app>.app/explorer` is its page, read with its session
  (`lib/explorer/page-app.ts` on the site), as a launched app's is; its own address is no list.
- **Held out of every list:** the site switcher, the sign-in pages' "one account for ..." line and the sign-in
  email's list of apps, the Explorer's apps (its New menu, filters, search and welcome), the telemetry dashboard's
  app picker, the status page, the settings panel's apps, and liveworkspace.app's landing, legal and help pages.
- **In code:** its site is in `SiteId` and `LOCAL_PORTS`, and its site row in `HELD_APP_SITES`
  (`@liveworkspace/sites`), not `APP_SITES`, which every list reads. Services that accept every app read
  `REGISTERED_APP_SITES` (both). Telemetry's held senders are `HELD_TELEMETRY_APPS` beside `TELEMETRY_APPS`.
- **Secrets** (owner only) come with the app's first deploy: its accounts client, and its `INDEX_KEY_<APP>`,
  `MEDIA_KEY_<APP>`, `TELEMETRY_KEY_<APP>` and `DRIVE_KEY_<APP>` (the same value as the app api's `DRIVE_KEY`). Until each is set, that service refuses the app's Workers, as for any
  app without its key.
- **Its category:** the row, held or listed, names the category it shows in (`category`: Work, Knowledge or People) and
  what it makes (`makes`), and the type asks for both. That one row is all the site switcher, the front door's orbit and
  the Explorer's Which Apps need ([The list](../010-site/site-switcher.md#the-list)).
- **Launch** moves the row from `HELD_APP_SITES` into `APP_SITES`, which lists the app everywhere above at once,
  and adds its bare domain to `APP_BARE_HOSTS`; the sign-in email's line names it in the same change, and its
  product's CI group drops `held: true` ([docs/ci.md](../../../../docs/ci.md)), so its Workers deploy. The app
  moves from `HELD_TELEMETRY_APPS` into `TELEMETRY_APPS` with its telemetry dashboard (step 3 of
  [telemetry.md](../008-telemetry/telemetry.md#adding-an-app)), since the dashboard's app picker reads that list.
  A list that draws something per app (the front door's window onto its work, the Explorer hero's pictures) carries
  the app's own drawing; until it has one, the Explorer hero leaves it out.

### Hidden in some places

An app that is live can still be **kept out of some places that list the apps** while it is not promoted. The rule asks
where the list is, one of four **places**:

| Place       | What it is                                                                                                             |
| ----------- | ---------------------------------------------------------------------------------------------------------------------- |
| `header`    | A site's header, its phone menu included, and the logo of the app a visitor came from beside liveworkspace's           |
| `switcher`  | The [site switcher](../010-site/site-switcher.md) on the logo, its phone card included                                 |
| `footer`    | A site's footer, liveworkspace.app's and the help centre's                                                             |
| `elsewhere` | Every other list: the front door, status, telemetry, the help centre's menus, the Explorer, the Community, emails, ... |

A filter or a picker inside a header (the Explorer's Which apps, the help search's app switch) chooses what a page shows
rather than which site to go to, so it is `elsewhere`.

- **Today:** livesites is hidden in `header` and `footer`, and shown everywhere else (Thomas, 2026-12-30:
  "The only places that we should be hiding it right now is in the headers, app switches, and also the footer. So it
  should everywhere else should be comparable with other apps"). It joined the switcher, under Knowledge, when the apps
  were grouped (Work Tracker 2202). Every list and
  what it shows is in
  [livesites's platform registration](../../../../livesites/docs/specs/016-platform/platform-registration.md#where-livesites-is-listed).
- **In code:** `HIDDEN_PLACES` (`@liveworkspace/sites`) names each such app's places, and it is the only switch. A list
  asks `listedAppSites(place)`, `listedAppNames(place)` or, when it keeps rows of its own, `isListedApp(app, place)`.
  The place has no default, so a new list has to say what it is. The app's row stays in `APP_SITES`, so everything that
  makes it work (token audiences, routing, the Drive's Open, its own brand on its own pages) is unchanged.
- **Where it applies:** staging and production. Every build reads the environment it is for from
  `NEXT_PUBLIC_DEPLOY_ENV`, set by `deploy-group.mjs` (`staging` or `production`), and a Worker hands in its own
  `ENVIRONMENT`. It is unset in a local stack and a fork's deploy, which hide nothing; start a local stack with
  `NEXT_PUBLIC_DEPLOY_ENV=production` to see what production shows.
- **Showing it in those places** is one line: its row leaves `HIDDEN_PLACES`. As every site and Worker that lists apps
  depends on `@liveworkspace/sites`, that change rebuilds and redeploys each of them.
- **A list can't forget an app.** `packages/sites/src/app-lists-guard.test.ts` reads the repository for lists that name
  four or more of the apps, and fails on one that leaves an app out unless the test's own table marks that app hidden
  there, with the reason (the app has no such feature, say). A mark that is no longer needed fails too.
- The one MCP's approval page offers every app the MCP serves, whatever this rule says
  ([mcp.md](../021-mcp/mcp.md#sign-in-and-per-app-consent)).

**liveknowledge** (`liveknowledge.app`, port block 3600, its item a **Knowledgebase**, its index kind
`knowledgebase`) was registered listed, never held, by
[liveknowledge's platform registration](../../../../liveknowledge/docs/specs/016-platform/platform-registration.md):
its row went straight into `APP_SITES`, `TELEMETRY_APPS` and every other list, with its telemetry dashboard, its
front-door window and its Explorer hero pictures in the same change. What waits is the owner's (its domain, client,
keys and KV namespaces), so its CI group is `held: true` until they exist and none of its Workers deploy. It is not a
help scope yet ([help-centre.md](../017-help/help-centre.md#liveknowledge)).

**livesites** (`livesites.app`, port block 3700, its item a **Site**, its index kind `site`) was registered the same way,
listed but held, by [livesites's platform registration](../../../../livesites/docs/specs/016-platform/platform-registration.md):
its row went straight into `APP_SITES`, `TELEMETRY_APPS` and every other list, with its telemetry dashboard and its
Explorer hero pictures in the same change. It was forked from livedesign, and names its item a site throughout: its
apiNoun is `site` and its editor route `/site/<id>`. Its API resource (`https://livesites.app/api`) is in every
`INDEX_AUDIENCES`, and the index, media, Drive, Community and export services name its keys (`INDEX_KEY_LIVESITES`,
`MEDIA_KEY_LIVESITES`, `DRIVE_KEY_LIVESITES`, `COMMUNITY_KEY_LIVESITES`, `DATA_EXPORT_KEY_LIVESITES`, with
`TELEMETRY_KEY_LIVESITES` on telemetry and media) and its `APP_ORIGIN_LIVESITES`. What waited was the owner's (its domain, accounts client, KV namespaces and R2), so its CI group was `held: true`
until its launch change lifted the hold and folded it into the one MCP and the one CLI. It is a help scope of its own
([help-centre.md](../017-help/help-centre.md#livesites)).

**livemanage** (`livemanage.app`, port block 3800, its item a **Person**, its index kind `person`) was registered the same
way, listed but held, by [livemanage's platform registration](../../../../livemanage/docs/specs/016-platform/platform-registration.md): its row is in `APP_SITES`,
`TELEMETRY_APPS` and every other list, header, switcher and footer included, with its telemetry dashboard and its Explorer
hero picture in the same change. It is no fork: one API Worker and one Durable Object a person, on the shared packages. Its
apiNoun is `person` and its editor route `/person/<id>`. Its API resource (`https://livemanage.app/api`) is in every
`INDEX_AUDIENCES`, and the services name its keys (`INDEX_KEY_LIVEMANAGE`, `MEDIA_KEY_LIVEMANAGE`, `DRIVE_KEY_LIVEMANAGE`,
`COMMUNITY_KEY_LIVEMANAGE`, `DATA_EXPORT_KEY_LIVEMANAGE`, `TELEMETRY_KEY_LIVEMANAGE`) and its `APP_ORIGIN_LIVEMANAGE`. Its
MCP tools and CLI commands are in the one MCP and the one CLI from the start. What waits is the owner's (its domain,
accounts client and keys), so its CI group is `held: true` until they exist. It is a help scope of its own
([help-centre.md](../017-help/help-centre.md#livemanage)). A person is a private record about someone, so the app leaves out
what would copy one elsewhere: Publish to the Community, embeds, live previews, connected content and every model
([privacy.md](../../../../livemanage/docs/specs/013-workspace/privacy.md)).

No app is held out of the lists today; livesites is hidden in two places ([above](#hidden-in-some-places)). **livehuddle** (`livehuddle.app`, port block 3500, its item a **Space**, its index kind
`space`) was registered this way, by
[livehuddle's platform registration](../../../../livehuddle/docs/specs/016-platform/platform-registration.md), and
launched with Work Tracker #189: its row is in `APP_SITES`. Its telemetry was held until its dashboard was built
(Work Tracker #400), and is now in `TELEMETRY_APPS`; the Explorer hero has no pictures of its kinds yet (a follow-up
to #189). It ships every platform-wide
feature, as the other apps do (owner, 2026-11-02): its MCP (a package the one MCP runs, with none of its own), which the status checks look at
([status.md](../009-status/status.md#where-the-checks-go)), and a Community, whose service takes its posts under
`COMMUNITY_KEY_LIVEHUDDLE` ([Community](../007-community/community.md#adding-an-app)), with Offline's
conversions and the Share dialog's Community tab in its `AppItems`.

A held app's Settings are its own from the start: its plain-data catalogue sits beside the listed apps'
(`@liveworkspace/settings/catalogues/<app>`, [accounts.md](../003-accounts/accounts.md#scopes)) and its id is a
`SettingsAppId` (`@liveworkspace/settings-ui`), so its editor's Settings panel names it and reads and writes its own
scope. The panel's apps (`SETTINGS_APP_IDS`) are `APP_SITES`' alone, so no other app's All and no liveworkspace.app
link (`?app=`) shows it; only the panel opened for the held app adds it ([site.md](../010-site/site.md#settings)
"A held app"). Launch needs no settings change of its own: moving its row into `APP_SITES` lists it.
