# Platform registration

livemanage is the eighth app on liveworkspace: one account, the One Explorer, media, telemetry, status, Drive, data export, CI
and its own domain. How an app is registered is
[Integrating an app](../../../../liveworkspace/docs/specs/002-architecture/integrating-an-app.md); every place is ticked off
in [Places](../005-project-roadmap/places.md).

| Thing           | Value                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------- |
| Site            | `livemanage.app`; `www.livemanage.app`, `staging.livemanage.app`                                    |
| App name        | `livemanage`; index kind `person`; API noun `person` (`/api/persons/…`)                             |
| Item            | **Person**, plural **People**, at `/person/<id>`                                                    |
| Ports           | 3800 router, 3801 marketing, 3802 editor (3820 is livesites's host); 9487 API; inspectors from 9931 |
| Drive file      | `.livemanage`, `application/vnd.livemanage+json`, envelope `livemanage.person`                      |
| Accounts client | `local-livemanage` locally; resource `https://livemanage.app/api`                                   |

Listed everywhere, and not held in CI: merging the pull request is the launch ([Launch](#launch)).

## Different from the other apps

- **Community:** a person is never published. Only our own starters are ours to list, so the app has a Community page and no
  Publish in Share.
- **Live embeds:** a person can't be embedded in another app's file. Files of other apps can be shown in a person.
- **Knowledge sources, Connected content:** a person is never a source.

## Launch

Merging launches livemanage, as it did livesites: staging deploys from `main` straight after, production with the next
Deploy Production. It can't be held in CI, because the one MCP (`liveworkspace-mcp`) binds `livemanage-api` as
`LIVEMANAGE_API`: were that Worker not deployed, the MCP's own deploy would fail and hold back every app's.

Order, through CI only: `livemanage-api`; then `livemanage-editor`, `livemanage-marketing` and the one MCP; then
`livemanage-router`. accounts applies `0039_livemanage.sql` and the index `0054_items_livemanage.sql` in the same deploy, and
its service-key top-up makes every internal key.

## The owner's steps

None can be done by an agent.

### Before merging

- **Rehearse the index rebuild** on production's data, in `liveworkspace/apps/index`:
  `wrangler d1 export liveworkspace-index --remote --output prod.sql` (it only reads), then
  `node scripts/items-rebuild-counts.ts rehearse prod.sql`.
- **Domain:** `livemanage.app` as a zone on the liveworkspace account, so `livemanage.app`, `www.livemanage.app` and
  `staging.livemanage.app` attach.
- **Email:** `livemanage.app` onboarded to the account's Email Service. Its mail is from `hello@livemanage.app`.
- **Words about records:** the privacy and terms pages here and on liveworkspace.app read and agreed.

### After merging

- **Accounts client**, per environment once its accounts has applied `0039_livemanage.sql`: `register-client.ts`
  (`--name livemanage --app livemanage.app`, `--resource https://livemanage.app/api`), then the api's four pasted secrets
  `ACCOUNTS_URL`, `API_RESOURCE`, `ACCOUNTS_CLIENT_ID` and `ACCOUNTS_CLIENT_SECRET` with
  `corepack pnpm keys install --env staging` (and `production`).
- **Google:** `application/vnd.livemanage+json` (`.livemanage`) among the Google Cloud project's Drive UI MIME types, and the
  new domain among its sign-in origins.
- **Production**, when staging is right: Deploy Production, then the same client and secrets there.
- **When ready:** a new MCP Registry listing (`liveworkspace/server.json` names people; its version is unchanged).
