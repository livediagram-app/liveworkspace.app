# Accounts

Follow the references below only as needed; never upfront.

- ./sign-in.md - when working on how signing in works: the OAuth flow, the sign-in and registration pages, closing an account, registering an app, security notes
- ./accounts.md - when working on what an account holds: guests, sessions on app addresses, teams, API tokens, settings, profiles, onboarding and notification emails, the account API
- ./own-space.md - when working on a person's own space (once My Work): how it is made at sign-up, its name and its
  mark, whose it is, guests' spaces, and converting the ones from before
- ./ending-a-space.md - when working on deleting or leaving any space: the last-space rule, where the files go, what
  happens when an account closes, and the default space for new files
- ./own-space-runbook.md - when converting accounts on staging or production: every step, what good looks like, undo
- ./organisations.md - when working on organisations: the parent of teams, its admins and members, entering a team
  you are not in, the directory and join requests, a team moving in, merging, its audit log and its routes
- ./ai-keys.md - when working on AI keys: a space's own provider key, which key is used where, the Settings
  category, the binding-only door apps read a key through, sealing and rotation
- ./brand-kit.md - when working on brand kits: a person's and a team's logos, colours and fonts, where they are kept,
  who may change them, the routes and the editor
- ./data-export.md - when working on Download All My Data: the export service, the zip, the doors it calls, the
  signed link, its email and the Settings category
- ./onboarding.md - when working on the first-run setup a new account sees at /welcome: who sees it, the six steps,
  progress in the `onboarding` setting, Home's Finish setting up card, its telemetry
- ./push.md - when working on phone notifications: devices, the per-kind switches, Web Push and VAPID, what an app hands accounts to send, the installable sites and their push-only service worker
- ./email.md - when working on how the platform sends email: Cloudflare Email Service, the senders, the templates
- ./inbound-email.md - when working on mail the platform takes in: Email Routing to an app's Worker, the shared reader, SPF/DKIM/DMARC from Authentication-Results, quoted reply stripping
- ./blueprints/README.md - when implementing an accounts spec: the blueprints hold the engineering detail derived from it
