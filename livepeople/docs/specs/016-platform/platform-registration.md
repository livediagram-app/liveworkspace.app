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

Listed everywhere from the start, `held` in CI until the owner's resources exist, as liveknowledge and livesites were. None of
its Workers deploy while it is held.

## Different from the other apps

- **Community:** a person is never published. Only our own starters are ours to list, so the app has a Community page and no
  Publish in Share.
- **Live embeds:** a person can't be embedded in another app's file. Files of other apps can be shown in a person.
- **Knowledge sources, Connected content:** a person is never a source.

## The owner's steps

Before merging: `livepeople.app` as a zone on the account; the domain onboarded to Email Service; a rehearsal of the index
rebuild on a copy of production. After: the accounts client for staging and production, the api's four pasted secrets, Google's
Drive MIME type and sign-in origins, then the `held` flag comes off in its own change.
