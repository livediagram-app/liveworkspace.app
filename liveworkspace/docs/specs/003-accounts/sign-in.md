# Sign-in

One account across every liveworkspace app. People sign in once at **liveworkspace.app/sign-in** with a code sent
to their email, with Google or with GitHub, and every app trusts that sign-in. The accounts Worker
(`liveworkspace/apps/accounts`) runs on Cloudflare Workers and D1, using [Better Auth](https://www.better-auth.com)
with its email-code (`emailOTP`), Google, GitHub and OAuth 2.1 / OpenID Connect provider plugins. Teams, API tokens,
guests, settings, profiles and the rest of the account are in [accounts.md](accounts.md).

The accounts Worker is an API only, on liveworkspace.app's origin: it is routed `/api/auth/*`, `/api/account/*`
and the two discovery documents under `/.well-known/` (`apps/accounts/wrangler.toml`), and the site
([site.md](../010-site/site.md)) keeps every other path. The issuer is `https://www.liveworkspace.app/api/auth`.

## How signing in works

The apps live on different sites (`livediagram.app`, `liveplanner.app`), so they can't share a
cookie. Each app sends the browser to the accounts site and gets it back with a one-time code:

1. The app redirects to `liveworkspace.app/api/auth/oauth2/authorize` (PKCE, `state`).
   The PKCE verifier, the `state` and the path to come back to ride one HttpOnly cookie for ten minutes,
   base64url over the JSON's UTF-8 bytes, so a path with any character in it (`/plan/☕東京`) can sign in. A
   cookie from the older Latin-1 encoding still reads, so a sign-in in flight across a deploy finishes. The
   path is kept percent-encoded, as a browser sends it, because it goes back in a `Location` header; a path
   that isn't on the app's own site reads as no cookie and the sign-in starts again.
2. Not signed in there yet? The person continues with Google or GitHub, or types their email, gets a
   6-digit code, and enters it, on the app's own address (`livediagram.app/sign-in`, served by the
   app's router). One quick hop to liveworkspace.app then gives it its own first-party cookie
   ([accounts.md](accounts.md#signing-in-on-the-apps-own-address)). The code's six boxes take a paste or the phone's
   suggestion whole, and typing over a digit replaces it.
3. The browser lands on the app's `/auth/callback?code=…`. The app's Worker swaps the code for
   an access token, a refresh token and an ID token.
4. The app's API checks access tokens locally against the published keys
   (`/api/auth/jwks`). There's no per-request call.
5. Signing in to a second app repeats step 1, finds the accounts cookie, and goes straight back
   with no code. That's single sign-on across all the apps.

## The sign-in and registration pages

`/sign-in` and `/sign-up` are livediagram's account pages, in liveworkspace's slate: the site's
header, the card, and beside it what an account adds (`apps/site/components/account/`). They are
static pages that call this API; on arrival they ask it for the deployment's options
(`GET /api/auth/sign-in-options`: the Turnstile site key, whether Google and GitHub are each set up, and the name
length), so one build of the site serves production and staging. Both ask for an email, then a
6-digit code. Registration also asks for a **first and last name**, stored as `givenName` and
`familyName` on the account (with `name` the two joined). Someone who signs in with a code to an
address that has no name yet is asked for one after the code, before going back to the app.
The card's line under the heading reads "One free account that works for every app in liveworkspace."

**The terms** (Work Tracker 1953). Under the email step's button both pages say "By continuing you agree to the Terms of
Use and Privacy Policy.", each name a link to liveworkspace.app's `/terms` and `/privacy` (staging's from a staging
address) that opens in a new tab, so the form, and the signed request its address carries, stay where they are.
`/sign-in` says it as well as `/sign-up`: Continue with Google or GitHub makes an account for an address that has
none, from either page. It is `TermsConsent` (`@liveworkspace/subscription-ui/terms-consent`), the same line every checkout shows
([subscription.md "The terms before payment"](../019-subscription/subscription.md#what-people-see)).

The code step keeps the keyboard in the code: focus is on the first box when the step opens, after a wrong code,
and after **Resend code** (sent or refused), so the new code can be typed at once; a sent Resend also empties the
boxes and says "We sent you a new code." A sign-in or registration opened at `/sign-in` or `/sign-up` itself, with
no app, CLI or page to go back to, goes straight on to the Explorer's Home (`/explorer`), a path on the address it is
on, so on an app's own address it is that app's Explorer. There is no "You're signed in" card to close: for a new
account this is the first thing after registering, and it lands where the work is.
An address kept for the tab by the Explorer's Invites (an invitation email opened signed out,
[accounts.md](accounts.md#invitations)) is filled into the email field of both pages, and forgotten once signed
in.

**Turnstile** checks once per code sent. A token goes with each send and is spent by it; the widget resets only
when the next send needs a fresh token (Resend, or a new address), so the code step doesn't show the widget again
straight after the email step's check.

**Continue with Google** sits above the email form on both pages when the Worker has a Google
OAuth client (`GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; without them the button isn't shown).
It takes Google's first and last name and leaves its picture behind, and an address that already
has an account (made with a code) signs in to that same account. The page hands the signed OAuth
request to `/sign-in/social`, and the provider finishes it when Google sends the browser back.
Signing in with Google reaches an account only through the Google account with **the same email address**: under the
button `/sign-in` says so (`/sign-up` doesn't: a new account takes Google's own address) ("Signing in with Google needs the Google account with the same email address as your
liveworkspace account. Google Drive can use any Google account."), since a Google account of another address makes a
new account instead. Google Drive's connection ([005-drive](../005-drive/drive.md#connecting)) is never a way to sign
in. Both `callbackURL` and `errorCallbackURL` are the page itself, so a refusal comes back to it with
`?error=<code>`, said in the words every refusal uses (`@liveworkspace/sites/sign-in-refusals`), never as an
expired link.
From `/sign-up`, the provider sends the browser back to `/sign-up`, which sees it is signed in and
finishes the registration as the email form does.

**Continue with GitHub** (Work Tracker 2046) sits under Continue with Google, the same outlined button with GitHub's
mark, when the Worker has a GitHub OAuth app (`GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`, reported by
`sign-in-options` as `github`; without both the button isn't shown, and either provider shows alone when it is the only
one). It works as Google does: the page hands the signed request to `/sign-in/social` with `provider: 'github'`, the
same page as `callbackURL` and `errorCallbackURL`, and the provider finishes the sign-in when GitHub sends the browser
back, so a new account lands in the same welcome ([onboarding.md](onboarding.md)) as one made with Google.

- **Only GitHub's verified primary address is trusted.** The Worker asks GitHub for the `user:email` scope alone and,
  with the access token GitHub's token endpoint has just handed over, reads `GET https://api.github.com/user` (who it
  is: GitHub's numeric id, which keys the link, its login and display name) and `GET https://api.github.com/user/emails`
  (`github-sign-in.ts`). It takes the address GitHub marks `primary`, only when GitHub marks it `verified`, lower-cased.
  The profile's public address is never used. With none (a primary address not verified, no addresses, or a list
  GitHub wouldn't give) the sign-in carries no address, so Better Auth makes and joins nothing: signing in comes back
  `?error=email_not_found`, connecting `?error=unable_to_link_account`. A private address is listed with that scope,
  so it signs in like any other.
- **It reaches an existing account only through the same verified address**, as Google does (`account.accountLinking`,
  neither provider trusted): an address that already has an account, made with a code or with Google, signs in to that
  same account and makes no second one. A GitHub account whose primary address is another makes a new account of that
  address instead. Under the buttons `/sign-in` says so; with both providers, in one line: "Signing in with Google or
  GitHub needs the account with the same email address as your liveworkspace account (on GitHub, its verified primary
  email). Google Drive can use any Google account." (GitHub alone: "Signing in with GitHub needs the GitHub account
  whose verified primary email is the same address as your liveworkspace account."). `/sign-up` says neither.
- **Names, and no picture.** A new account takes GitHub's display name, its last word as the last name and the rest as
  the first (one word is a first name alone), or the login when there is no display name. It leaves GitHub's avatar
  behind: a picture is Google's or none ([accounts.md](accounts.md#profile-pictures)), so signing in with GitHub never
  changes a Google picture or the Show My Google Picture switch.
- **On an app's address** the button always goes to liveworkspace.app's own page with the same signed request and
  `#github`, which starts GitHub there: a GitHub OAuth app has one callback address, so GitHub never comes back to an
  app's. The person comes back to the app signed in, as with Google before `GOOGLE_ON_APP_ORIGINS`.
- **Coming back refused** says the provider's own words (`@liveworkspace/sites/sign-in-refusals`, the page's tab-storage
  mark naming which provider the trip was): a cancel at GitHub (`access_denied`) is "Nothing changed: GitHub was
  cancelled before it finished.", no verified primary address (`email_not_found`) "That GitHub account has no verified
  primary email, so it can't sign in here. Verify your primary email in your GitHub email settings and try again, or
  use your email code.", a stale trip the stale-trip words. Never an error code.
- **Separate from liveplanner's GitHub connection.** liveplanner's pull request link is a GitHub App of liveplanner's
  own Worker ([liveplanner automations](../../../../liveplanner/docs/specs/026-plan/automations.md)); it never reaches
  the accounts Worker and never signs anyone in. This is the accounts Worker's own GitHub OAuth app, a sign-in method
  only.

An app's "Create Account" opens `/sign-up` by sending `prompt=create` to the authorize endpoint. Every heading,
button and link on both pages is in Title Case, as every app's labels are: **Sign In** and **Create Your Account**
over **Continue with Google**, **Continue with GitHub**, **Continue with Email** or **Create Account**, and **Sign In** or **Create an Account**
under them.
Once the account is made, the page tells the provider with `POST /oauth2/continue`
(`created: true`), which then returns to the app.

The ID token carries `name`, `given_name`, `family_name`, `email` and `email_verified`. Better
Auth's provider normally sends these only from `/userinfo`, so `customIdTokenClaims` adds them.

Access tokens last 15 minutes (refresh renews them) and name the app's API as their audience, so a livediagram token is
refused by liveplanner. They carry `sub` (the account id), `email` and `email_verified`. The index reads the two
email claims for a share link restricted to email domains, and counts an address only while `email_verified` is
true, so an account made with an address it never proved cannot pass for someone at that domain
([one-explorer-contracts.md](../004-index/one-explorer-contracts.md) "Sharing and access").

An app's "Use Another Account" (a share link's restricted page, for someone signed in at the wrong domain) sends
`prompt=login` to the authorize endpoint (`/api/auth/sign-in?screen=switch`), so the accounts site asks who is signing
in rather than handing back the session it already holds.

## Counting how people sign in

Telemetry shows new accounts and sign-ins by the method used
([telemetry.md](../008-telemetry/telemetry.md#how-people-sign-in)). This Worker counts both, because every account and every
session is made here, whichever app or page the person came from (`sign-in-method.ts`):

1. **A new account** is counted as Better Auth makes it, by the route that made it: `/sign-in/email-otp` is Email,
   `/callback/google` Google, `/callback/github` GitHub. Never the account's connected providers.
2. **A sign-in** is counted as Better Auth makes a session, by the same rule, unless the same request has just made the
   account: that is the sign-up, already counted.
3. **The app** is the one whose OAuth client the sign-in was for, or liveworkspace.app when there is none or the client
   is no app's.
4. **Sent** after the response, with the other events this Worker reports (`telemetry.ts`).

**What counts nothing.** Anything that makes no session: opening an app from a session already here, by a click or
silently; the hand-off that brings a session from an app's address; a session renewed; connecting Google or GitHub, in
Settings or the welcome. Nor does the client registrar, the one account and session that is nobody's.

A route or provider that isn't in the list is `Unknown`, so a new way in shows as Not Known rather than going missing.

Nothing here can slow or fail a sign-in: during it there is one push to a list in memory, and every failure is swallowed
with a log line that names nobody. Nothing about the method is stored here, and only its name is sent.

## Closing an account

An app's Delete Account closes the whole liveworkspace account, for every app. Being signed in is not enough on its
own: a session left open on a shared machine would let anyone close it. So closing needs a **6-digit code sent to the
account's email**, the same kind of code that signs in, and only the person who reads that inbox can give it.

1. **The code is sent.** The app's Worker asks `POST /api/auth/delete-account/code` with its client credentials
   (Basic, as for the token endpoint) and the person's access token (`sendDeletionCode` in `@liveworkspace/auth-client`).
   The code goes to the account's own address, never one the caller names, in the brand of the app that asked. A new
   code replaces the one before it.
2. **The code is checked, before anything is deleted.** The app's Worker sends the code it was given to
   `POST /api/auth/delete-account/check` (`checkDeletionCode`). A wrong code deletes nothing in any app. Nor does a right one while the space made for the
   person has others in it and can't be left to them just now (`503 own_space_unavailable`,
   [own-space.md](own-space.md#closing-an-account)).
3. **The app deletes its own data, then closes the account.** `POST /api/auth/delete-account` takes the same client
   credentials, the access token and the code (`closeAccount`), checks the code again and spends it, then closes the
   account. The check here is the one that counts: no app can close an account without the code, whatever it checked
   itself.

The Worker checks the client credentials and the token through the provider's introspection on all three, so a token
alone sends, checks and closes nothing, and an app can act only for someone signed in to it. Deleting the user removes
its sessions, its Google link, and every app's tokens and consents; refreshing then fails in every app, and an access
token already issued runs out within 15 minutes.

liveworkspace.app's own Settings closes an account too (Work Tracker 1758), with the same code: it has no app client,
so it asks over the person's liveworkspace session, from its own origin only, on the account API
(`POST /api/account/deletion-code`, then `POST /api/account/close { code }`), and the Worker runs the same send and
the same close behind the same limits. A session alone closes nothing: the code from the inbox is still what counts
([accounts.md](accounts.md#closing-an-account)).

Every app's own data for the account goes with the close: the closing app deletes its own first, and the
index purges every app's items and tells each app what was purged ([accounts.md](accounts.md#closing-an-account)).

## Signing out

Signing out in any app, or on liveworkspace.app, ends the liveworkspace session and every app's session in that
browser, so the next sign-in asks for a code or Google again. The app's Worker ends the session server to server
(`POST /api/auth/end-session`), then the browser takes one hop through `GET /api/auth/end-session`, which clears the
liveworkspace cookie and comes back to the app ([accounts.md](accounts.md#signing-out)).

## Deploys

CI's deploy ships the accounts Worker ([docs/ci.md](../../../../docs/ci.md#deploys) at the repository root):
staging on every push to `main`, production through the manual gate. It is in the first tier, so its D1 migrations
(`apps/accounts/migrations`, databases `liveworkspace-accounts` and `liveworkspace-accounts-staging`, ids in
`apps/accounts/wrangler.toml`) apply before its code. Email goes out through the `EMAIL` binding to Cloudflare Email
Service, with no key ([email.md](email.md)).

Because the migrations always apply before the code, the Worker never checks the database's tables while it runs.
Better Auth's own check would read D1's schema on every Worker's first request, before answering, which made the
first sign-in after a quiet spell (and the status page's Accounts check) wait on several round trips to the
database's region. The same check runs in CI instead, against a database built from the migrations, so a migration
that leaves out a table or column Better Auth needs still fails before it ships.

The OAuth provider also makes sure every app API it issues tokens for has its row before a Worker's first answer. It
looks them all up in one read rather than one read per app, so a cold Worker waits on a single round trip for them
however many apps there are, and adds only the rows that are missing. Rows already there are never changed, and the
apps a token may be for are still exactly the configured list.

Better Auth answers a database failure itself, as a 500 or as no session. When D1 is unavailable during a request
and Better Auth's answer is an error, the Worker answers `503 storage_unavailable` instead
([architecture.md](../002-architecture/architecture.md) "When a request fails"), so an outage is retryable and never
reads as someone signed out.

What a deploy never writes, set once per environment and kept across deploys:

- **Secrets**, with `corepack pnpm keys install` (liveworkspace/docs/specs/001-platform-scope/service-keys.md): it generates `BETTER_AUTH_SECRET` and the other services' keys, and asks once
  for `TURNSTILE_SECRET_KEY`, `ADMIN_TOKEN` and, for Google, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and for
  GitHub, `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` (each pair optional: without it that button isn't shown).
- **The Turnstile widget** for `liveworkspace.app` and every app's hostnames ([accounts.md](accounts.md#before-deploy)),
  its site key in `TURNSTILE_SITE_KEY`.
- **The Google OAuth client** (Web application) in Google Cloud, with
  `https://www.liveworkspace.app/api/auth/callback/google` as its redirect URI (and the staging one), and the apps' own
  addresses ([accounts.md](accounts.md#before-deploy)).
- **The GitHub OAuth app** (GitHub, Settings, Developer settings, OAuth Apps), one per environment, its
  Authorization callback URL `https://www.liveworkspace.app/api/auth/callback/github` (staging's:
  `https://staging.liveworkspace.app/api/auth/callback/github`; locally `http://localhost:3000/api/auth/callback/github`),
  its client id and a generated client secret set as `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` on that
  environment's accounts Worker. It needs no extra permission: the `user:email` scope is asked for at sign-in.
- **Each app's OAuth client**, registered once per environment (below).

## Registering an app

1. Add the app's API to `RESOURCES` in `apps/accounts/src/resources.ts`; CI's deploy ships it. An app can be
   registered before its launch, when nothing a person sees lists it yet
   ([Registered before launch](../002-architecture/integrating-an-app.md#registered-before-launch)), as livehuddle's
   API is in `RESOURCES` that way.
2. Register it once per environment. The secret is printed once, so store it straight away as
   the app's Worker secret:

   ```sh
   ADMIN_TOKEN=… node apps/accounts/scripts/register-client.ts \
     --accounts https://www.liveworkspace.app \
     --name livediagram \
     --app livediagram.app \
     --redirect https://www.livediagram.app/api/auth/callback \
     --redirect https://livediagram.app/api/auth/callback \
     --resource https://livediagram.app/api
   ```

   Give the callback on every origin the app serves (`www.` and bare). `<origin>/auth/guest` is where the guest
   hand-off returns ([accounts.md](accounts.md#guests)), matched exactly, so registering adds it for each origin
   given: a client without it answers every signed-out visit with `invalid_redirect_uri` while signed-in ones
   work. A client registered before that needs it added to its `redirectUris`. `--app` is the app the client is, which keeps it to that app's own
   settings and records ([accounts.md](accounts.md#which-app-a-client-is)); a client
   registered without one is given it with `scripts/map-clients.ts`.

   A database that doesn't take the app yet (a local one built before the migration that added the app, such as
   `0018_livehuddle.sql`, `0024_liveknowledge.sql`, `0034_livesites.sql` or `0039_livemanage.sql`) refuses to record which app the client is. Registration then removes the client it just
   made, so nothing is left half-registered, and answers `500 client_app_refused`, naming the app and saying to
   apply the migrations. Locally, each service's `dev` script applies its local migrations before it starts, so a
   database catches up on its own; registering again then works.

3. Wire the app up: [integrating-an-app.md](../002-architecture/integrating-an-app.md).

## Local clients

A fresh checkout (a new clone, or a worktree an agent works in) signs in and makes guests with no manual steps. Each
app has a fixed local OAuth client, kept in one fixture (`apps/accounts/scripts/local-clients.ts`):

| App           | Client id             | Redirect URIs (its router)                                                    |
| ------------- | --------------------- | ----------------------------------------------------------------------------- |
| livediagram   | `local-livediagram`   | `http://localhost:3100/api/auth/callback`, `http://localhost:3100/auth/guest` |
| liveplanner   | `local-liveplanner`   | the same on 3200                                                              |
| livedocuments | `local-livedocuments` | the same on 3300                                                              |
| livedesign    | `local-livedesign`    | the same on 3400                                                              |
| livehuddle    | `local-livehuddle`    | the same on 3500                                                              |
| liveknowledge | `local-liveknowledge` | the same on 3600                                                              |
| livesites     | `local-livesites`     | the same on 3700                                                              |
| livemanage    | `local-livemanage`    | the same on 3800                                                              |

Each secret is `local-<app>-client-secret`, the resource `http://localhost/api` (development's only one), and each
client is recorded as its app ([accounts.md](accounts.md#which-app-a-client-is)). They are local values, as
`ADMIN_TOKEN=local-admin-token` is: the fixture only ever writes a `--local` database, and production and staging take
no `http://localhost/api` resource, so the ids mean nothing there.

The subscription Worker has one too, `local-subscription` (secret `local-subscription-client-secret`), recorded as **no
app**, as a platform service is ([accounts.md](accounts.md#which-app-a-client-is)): an app's client is refused the billing
emails. Its `.dev.vars.example` names it.

**The accounts Worker's `dev` script** runs three steps before `wrangler dev`:

1. **`.dev.vars`.** When there is none, it is copied from `.dev.vars.example` (`packages/api-kit/scripts/dev-vars.ts`).
   The copy is an exclusive create, so it can't overwrite one even in a race. An existing `.dev.vars` keeps every line
   it has: a key the example gained since it was made (a new app's `INDEX_KEY_<APP>` at the index, say) is appended
   with the example's local value, under a comment naming the script, and the log names each key added. A key the file
   names only in a comment (`# KEY=…`) was turned off on purpose and is left out. Without this, an index set up before
   an app existed refuses that app's grants, and its embeds and workspace frames show "Not Found".
   Every liveworkspace service with a `.dev.vars.example` (community, Drive, export, the index, media, telemetry) runs
   the same step first in its own `dev` script.
2. **Migrations.** `wrangler d1 migrations apply --local`, as before.
3. **The local clients** (`scripts/seed-local-clients.ts`, also `corepack pnpm db:seed:local`). One SQL batch upserts
   the five clients, their resource and their apps. A client that is already there gets the fixture's secret and
   redirect URIs back, so a hand edit or an older copied database is put right on the next start; clients anyone
   registered with `register-client.ts` are left as they are. A local database copied in from another checkout picks
   the clients up the same way when the Worker restarts. It only ever passes `--local`.

`LOCAL_CLIENT_ORIGINS` adds redirect URIs for a stack run on other ports
(`LOCAL_CLIENT_ORIGINS=livedesign.app=http://localhost:3660`, several comma-separated; anything but an app and a
loopback `http` origin is skipped with a warning), and `--persist-to <dir>` seeds a database whose state lives
elsewhere.

**Each app's api** has a `.dev.vars.example` naming its local client (`ACCOUNTS_CLIENT_ID`, `ACCOUNTS_CLIENT_SECRET`),
`ACCOUNTS_URL=http://localhost:3000`, `API_RESOURCE`, `AUTH_ORIGIN` (its router) and the local index (`INDEX_ORIGIN`,
`INDEX_KEY`). Its `dev` script copies it to `.dev.vars` when there is none (and adds keys it gained, as above), but only once the checkout's accounts
Worker has a `.dev.vars` (it has run `dev:workspace`), because an api that names an accounts Worker sends every guest
there: started alone, the editor keeps working with no sign-in, as before. Run `dev:workspace` first, or restart the
app after it. A test checks each app's example against the fixture, so the two can't drift.

## When signing in fails on a page

A sign-in is a chain of full-page visits through liveworkspace.app (`/api/auth/*`): an app's sign-in, the no-click
sign-in a share link or a call's tab takes ([accounts.md](accounts.md#signing-in-without-a-click)), Google's callback,
the guest hand-off. When one of those visits fails, the browser used to stop on whatever the route answered: a bare
`{"error":"internal_error"}`, Better Auth's empty 500, or its default error page naming a code. Starting a call from a
liveplanner plan stopped there, with no way on (Work Tracker 1520). Now any failure of a **browser page load** on a
sign-in route shows a calm page instead:

- **Which loads.** A `GET` or `HEAD` the browser navigates to: `Sec-Fetch-Mode: navigate` (or
  `Sec-Fetch-Dest: document`); without the fetch metadata headers, one that accepts `text/html`. A fetch (any other
  `Sec-Fetch-Mode`) and every write keep the JSON they always had, so no app or page that reads these routes changes.
- **Which failures.** Anything that throws (the request guard's `500`, or `503` with `Retry-After: 5` when the
  database is down); any `4xx` or `5xx` answer of Better Auth's or of a route of ours that isn't already a page; and
  Better Auth's own error page (`/api/auth/error?error=<code>`), where its OAuth flows send a failure they can't send
  back to the app. Redirects are never touched: a `prompt=none` sign-in with no session still goes straight back to
  the app as `login_required`.
- **What it says.** In the site's look, light or dark with the device, at any width: the liveworkspace wordmark, a
  warning icon, a title and one calm line. Our side failing: **Signing In Hit a Problem**, nothing made was lost, try
  again in a moment. Too many tries (`429`): **Too Many Tries Just Now**, wait a minute. A request refused (`4xx`, or
  Better Auth's error page for anything but a server error): **This Sign-In Didn’t Work**, the link may have expired
  or been opened twice. The status code stays the answer's own. Better Auth's error page words each code it knows
  for what it is, never as an expired link (Work Tracker 1776), from `@liveworkspace/sites/sign-in-refusals` in
  Google's words (the page can't tell which provider sent it, and GitHub's flows always pass their own
  `errorCallbackURL`): another
  email address (`email_does_not_match`) is **That Google Account Uses Another Email** ("Signing in with Google needs
  the Google account with the same email address as your liveworkspace account. Google Drive can use any Google
  account."); a Google account already on another account (`account_already_linked_to_different_user`), an address
  Google hasn't verified (`email_not_verified`, `account_not_linked`), no address (`email_not_found`), a cancel at
  Google (`access_denied`), a trip that went stale or started in another tab (`state_mismatch`, `state_not_found`,
  `state_invalid`, `please_restart_the_process`, `invalid_code`, `no_code`) and a link that couldn't be saved
  (`unable_to_link_account`) each have their own title and line. Only a code it doesn't know keeps the expired-link
  words. Every flow we start passes its own `errorCallbackURL`, so this page is the last resort.
- **The way back.** The button goes to the app the sign-in came from. An authorize that names an app's callback
  (`redirect_uri` on one of our apps' origins in this environment, path `/api/auth/callback`) with its `state` sends
  the button there with `error=server_error` (`temporarily_unavailable` for too many tries, `invalid_request` for a
  refusal) and the same `state`, as OAuth says a failed authorize should: a no-click sign-in's tab lands back on the
  page it started on (the call, as a guest), and a clicked one on the app's sign-in page. It signs nobody in. Any
  other address of one of our apps (another `redirect_uri`, or the page's `Referer`) goes to that app's home; anything
  else to liveworkspace's home. Only an origin of one of our apps or liveworkspace's own is ever used, never a path
  or an address from elsewhere, so the page is no open redirect. Nothing goes there by itself: the page never
  redirects, so it can't loop.
- **Try Again and the status page.** Where the failure may pass (our side, too many tries) and the visit is safe to
  repeat, a **Try Again** link loads the same address again. Every page links the status page.
- **The reference.** The page shows a short code (`XXXX-XXXX`, Crockford base32: no I, L, O or U to misread) that is
  also in the failure's log line, so one screenshot finds what happened: `api error route=<route words> ref=<code>`
  for our side (with `status=` and the answer's machine `code=` when it was an answer, not a throw), `[auth] page
refused route=<route words> ref=<code> status=<status> code=<code>` for a refusal. The page never shows the error's
  text, and the log takes an answer's `code` or `error` only when it is a machine code (letters, digits, `_ . -`, at
  most 64), never Better Auth's `error_description`.
- **The page itself** carries no script, its own `Content-Security-Policy` (`default-src 'none'; style-src
'unsafe-inline'`, no framing), `no-store`, `Referrer-Policy: no-referrer`, and any cookies the failed answer set.

On the success path it costs one status check per sign-in visit: nothing is read, logged or drawn unless the answer
is an error.

## Security notes

- **Guessing codes:** each code is 6 digits, lasts 10 minutes, allows 3 tries and is stored
  hashed. Requesting codes needs Turnstile. Workers Rate Limiting caps code requests at 10 a
  minute per IP, and at 3 a minute per email address, so nobody can flood an inbox from many
  IPs. Better Auth's own limiter is off: on Workers it would count per isolate, which an attacker
  can spread across.
- **A day's codes per address:** a new code resets the 3 tries, so the per-minute limits alone would still let
  someone guess about 13,000 times a day at one address. So each address may be sent 20 codes a day, counted in D1
  (`sign_in_code_limit`, keyed by the SHA-256 of the trimmed, lower-case address, so addresses nobody signed up with
  are never stored) over a 24 hour window that starts with its first code. With 3 tries a code, that bounds guessing
  to 60 tries a day at one address: a 60 in 1,000,000 chance, about 0.006% a day.
  - A send counts once Better Auth has accepted it (Turnstile passed, the code mailed), so requests that fail
    Turnstile use up nothing. Over the cap, `429 { code: 'TOO_MANY_CODES' }`, and the page says "Too many codes sent
    to this address today. Continue with Google, or try again tomorrow." ("Try again tomorrow." where Google is
    off). Sends at once can each pass the check before any counts, so the cap can be overshot by a send or two,
    never more than the per-minute limit lets through.
  - Checks are not counted and never lock an address. Checking needs no Turnstile, so a lock after so many wrong
    codes would let anyone shut any email-only person out of signing in for a day, for free.
  - What remains: someone who solves 20 Turnstile challenges can use up an address's day of codes, so its owner gets
    no new code until the window ends. A code already sent still works for its 10 minutes, Google still signs them
    in, and nobody is signed out. That costs the attacker 20 solves per address per day, where a lock on checks
    would have cost nothing.
  - The hourly cron deletes windows that ended, up to 5,000 a run, the oldest first.
- **Registering clients:** only `POST /api/auth/internal/clients` with `ADMIN_TOKEN` can do it. Better
  Auth's default would let any signed-in account register its own OAuth client, so
  `clientPrivileges` refuses everything without the admin token. Dynamic registration stays off.
- **Account ids** keep the `user_` prefix (`src/ids.ts`). Imported accounts keep their exact
  Clerk id, and livediagram's guard against an account id sent as a guest id keeps working.
- **Closing an account** needs the code emailed to the account, and either an app's client secret with an access token
  issued to that app, or the person's liveworkspace session on a request from liveworkspace.app's own origin. The deletion code keeps the sign-in code's rules: 6 digits, 10 minutes, 3 tries (a correct check gives the
  tries back, so checking and then closing with it works), stored hashed in Better Auth's `verification` table. Each
  try counts in one atomic write, so guesses sent at once can't share a count. Sending one is held to the sign-in
  code's per-address limit (3 a minute, shared with signing in, so the two together can't flood an inbox); checking
  and closing to 10 a minute per account. It needs no Turnstile: only an app's server, for someone signed in to it, or the
  signed-in person on liveworkspace.app itself can ask.
- **Names** are trimmed and cut to 80 characters whenever an account is created or updated.
- **Signing in on an app's address:** the hand-off that brings the session to liveworkspace.app is
  single-use, lasts 60 seconds, is stored hashed, is bound to the browser that started the sign-in
  (a nonce cookie) and returns only to the app's own registered redirect URIs. The sign-in's
  cookies on the app's address are renamed, scoped to `/api/workspace/auth` and gone within 15
  minutes. The code limit per IP counts the address the app's router names
  (`X-Liveworkspace-Client-IP`) only beside the routers' shared secret
  (`X-Liveworkspace-Proxy-Secret`, `WORKSPACE_PROXY_SECRET` on both sides). A caller going
  straight to the Worker that names an address without it is counted by its own connection, so it
  can't rotate a made-up address past the limit. Until the secret is set, the named address is
  trusted as it was, but sending a code still needs Turnstile and the per-email limit holds.
- **The sign-in pages** can't be framed, send no Referer (the URL carries the signed OAuth
  request), and load scripts only from this origin and Turnstile (the site's Trusted Types policy).

## Performance

These were measured locally with `wrangler dev`, through the site's dev server. Production numbers
will differ but should be in the same range. The sign-in pages themselves are static files now:
see [site.md](../010-site/site.md) for their weight.

|                                            |                                                                                                       |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Worker bundle                              | 2.95 MB, 490 KiB gzipped (well under the 10 MB limit; Better Auth, zod and kysely make up most of it) |
| Startup (`wrangler check startup`)         | 211 ms CPU, inside the 1 s limit. The Better Auth instance is built once per isolate, not per request |
| Sign-in options / authorize / JWKS         | 4 / 12 / 11 ms (options cached at the edge for 5 minutes)                                             |
| Send code / sign in with code / token swap | 69 / 30 / 32 ms average                                                                               |

There is no cost per app request: apps check tokens against cached keys, and the accounts
Worker is only involved at sign-in and on a refresh about every 15 minutes while a tab is in use. Each sign-in writes to D1 a
handful of times (code, session, authorization code, tokens). The day's code count adds two small queries by
primary key to sending a code: a read before and a write once it is sent. Checking a code, signing in with Google and
every other door pay nothing.

**Startup is the risk to watch.** It grows with Better Auth upgrades. If it nears the 1 s
limit, start by checking which plugins are loaded.

## Known gaps

- **Email change and closing from liveworkspace.app:** the Settings panel's Profile edits the name and colour,
  but there is no change-email flow, and closing an account goes through an app's server
  ([site.md](../010-site/site.md#settings)).
- **Expired rows:** the daily cron sweeps team invitations, idle guests and token expiry warnings, but nothing
  deletes expired codes, sessions and OAuth tokens from D1.
