# Platform registration

livepeople is the eighth app on liveworkspace: one account, the One Explorer, media, telemetry, status, Drive, data export, CI
and its own domain. How an app is registered is
[Integrating an app](../../../../liveworkspace/docs/specs/002-architecture/integrating-an-app.md); every place is ticked off
in [Places](../005-project-roadmap/places.md).

| Thing           | Value                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------- |
| Site            | `livepeople.app`; `www.livepeople.app`, `staging.livepeople.app`                                    |
| App name        | `livepeople`; index kind `person`; API noun `person` (`/api/persons/…`)                             |
| Item            | **Person**, plural **People**, at `/person/<id>`                                                    |
| Ports           | 3800 router, 3801 marketing, 3802 editor (3820 is livesites's host); 9487 API; inspectors from 9931 |
| Drive file      | `.livepeople`, `application/vnd.livepeople+json`, envelope `livepeople.person`                      |
| Accounts client | `local-livepeople` locally; resource `https://livepeople.app/api`                                   |

Listed everywhere, and not held in CI: merging the pull request is the launch ([Launch](#launch)).

## Different from the other apps

- **Community:** a person is never published. Only our own starters are ours to list, so the app has a Community page and no
  Publish in Share.
- **Live embeds:** a person can't be embedded in another app's file. Files of other apps can be shown in a person.
- **Knowledge sources, Connected content:** a person is never a source.

## Launch

Merging launches livepeople, as it did livesites: staging deploys from `main` straight after, production with the next
Deploy Production. It can't be held in CI, because the one MCP (`liveworkspace-mcp`) binds `livepeople-api` as
`LIVEPEOPLE_API`: were that Worker not deployed, the MCP's own deploy would fail and hold back every app's.

Order, through CI only: `livepeople-api`; then `livepeople-editor`, `livepeople-marketing` and the one MCP; then
`livepeople-router`. accounts applies `0036_livepeople.sql` and the index `0048_items_livepeople.sql` in the same deploy, and
its service-key top-up makes every internal key.

## The owner's steps

None can be done by an agent.

### Before merging

- **Rehearse the index rebuild** on production's data, in `liveworkspace/apps/index`:
  `wrangler d1 export liveworkspace-index --remote --output prod.sql` (it only reads), then
  `node scripts/items-rebuild-counts.ts rehearse prod.sql`.
- **Domain:** `livepeople.app` as a zone on the liveworkspace account, so `livepeople.app`, `www.livepeople.app` and
  `staging.livepeople.app` attach.
- **Email:** `livepeople.app` onboarded to the account's Email Service. Its mail is from `hello@livepeople.app`.
- **Words about records:** the privacy and terms pages here and on liveworkspace.app read and agreed.

### After merging

- **Accounts client**, per environment once its accounts has applied `0036_livepeople.sql`: `register-client.ts`
  (`--name livepeople --app livepeople.app`, `--resource https://livepeople.app/api`), then the api's four pasted secrets
  `ACCOUNTS_URL`, `API_RESOURCE`, `ACCOUNTS_CLIENT_ID` and `ACCOUNTS_CLIENT_SECRET` with
  `corepack pnpm keys install --env staging` (and `production`).
- **Google:** `application/vnd.livepeople+json` (`.livepeople`) among the Google Cloud project's Drive UI MIME types, and the
  new domain among its sign-in origins.
- **Production**, when staging is right: Deploy Production, then the same client and secrets there.
- **When ready:** a new MCP Registry listing (`liveworkspace/server.json` names people; its version is unchanged).
