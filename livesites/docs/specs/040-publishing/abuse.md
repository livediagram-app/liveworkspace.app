# Abuse

Free hosting draws phishing and spam ([Scope](../002-project-scope/scope.md) "Risks"). livesites answers it with an
owner who can be reached (publishing asks for an account), limits on publishing ([Publishing](publishing.md)
"Limits"), checks before a publish, a way for anyone to report a site, and a takedown that is one switch.

## Checks before a publish

The build is checked before anything is uploaded ([Publishing](publishing.md) "What a publish is"). On a **free
address** (a site with no Live custom domain, whatever its owner's tier) these refuse a publish:

| Check                      | Refuses                                                                                                   | Says                                                                                  |
| -------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Password fields            | Any form field of type password, or labelled or named as a password, passcode or PIN                      | "Published forms can't ask for passwords. Remove the Password field on /login."       |
| Card fields                | Any field labelled or named as a card number, CVV/CVC, expiry or sort code, or with `autocomplete` `cc-*` | "Published forms can't ask for card details. Remove the Card Number field on /order." |
| Brand words in the address | See "Names that look like someone else's"                                                                 | At the address, before a publish                                                      |

On every address, whatever the tier:

- A form's action is the site's own form handling (connected Forms), never a URL the author typed: published forms
  cannot post to a third party.
- No script the author wrote runs on a published page. Custom Code's head snippet is checked: only `<meta>` and
  `<link rel="preconnect|dns-prefetch">` elements are kept; anything else stops the publish with the line it is on.
- A link to `javascript:`, `data:` or `vbscript:` is dropped from the build and the check names it.
- Every form post (a Form or Contact section's) needs a Cloudflare Turnstile token the api checks, beside the
  honeypot, the time trap and the limits ([Hosting](hosting.md) "The person check"), so a script can't fill a site's
  form, or its owner's inbox or plan, by posting straight to it. The check is made on livesites's own check page on
  the app's host, never on a site's address, so the token can only come from there; the page a visitor is sent back
  to afterwards is always the site's own address, read from what the host kept, never from the request. A form that
  can't be sent is given back only to the browser that wrote it ([Hosting](hosting.md) "When it can't be sent").
- An **embedded website**'s address is held to what a link's is, on every address, a custom domain's too: `https` only,
  no name or password in it, no address of a private network, and never one that reads as another company's sign-in
  page ("Names that look like someone else's", over its whole hostname). A person is told as they paste it, and a build
  leaves one out whoever wrote the site ([Video and embeds](../030-site/video-and-embeds.md) "Which links work").

## Names that look like someone else's

A free address (`livesites.app/live/<name>`) may not be made to look like another company's sign-in page. A name is refused when, once hyphens
and digits that stand for letters (`0` o, `1` l or i, `3` e, `4` a, `5` s, `7` t) are read as letters, it contains a
brand from the list (`paypal`, `apple`, `icloud`, `google`, `gmail`, `microsoft`, `outlook`, `office365`,
`amazon`, `netflix`, `facebook`, `instagram`, `whatsapp`, `meta`, `coinbase`, `binance`, `metamask`, `chase`,
`wellsfargo`, `bankofamerica`, `hsbc`, `barclays`, `lloyds`, `natwest`, `santander`, `monzo`, `revolut`,
`hmrc`, `govuk`, `irs`, `dhl`, `fedex`, `ups`, `royalmail`, `usps`, `steam`, `roblox`, `docusign`, `dropbox`,
`adobe`, `linkedin`, `twitter`, `stripe`) next to a word from the bait list (`login`, `log-in`, `signin`, `verify`,
`verification`, `secure`, `security`, `account`, `update`, `support`, `wallet`, `recovery`, `unlock`, `billing`,
`refund`, `confirm`, `auth`), or is a brand alone. "This address looks like it belongs to another company. Choose
another." The lists are data (`packages/site-build/src/checks/brand-names.ts`) and grow with what is reported.

A site on a custom domain is not held to this for its own name: the domain itself shows whose it is. The websites it
embeds are, but for a brand's own address (`paypal.com`), which is no imitation.

## Reporting a site

- A published page carries no Report link: its "Built with livesites" line ends at the logo (Thomas, 2026-12-29:
  "remove the report button btw"; [Section library](../030-site/section-library.md) "Built with livesites").
- Every address answers `/.well-known/report` (a free address under its own path, `/live/<name>/.well-known/report`)
  with the **Report This Site** page, so a report never depends on the site's own pages ([Hosting](hosting.md) "The
  Report path"). The help centre's Reporting a Site says how to reach it.
- The page asks why (Phishing or Fraud, Malware, Spam, Hate or Harassment, Sexual Content, Impersonation, Copyright,
  Something Else), an optional note (500 characters) and an optional email for a reply; it says the site's owner is
  not told who reported it. It has no script: a plain form posting to the api, which answers with a thank-you page.
- A report's email, and the moderation door, name the websites the live build embeds (`frameOrigins`), since what is
  reported may be one of them.
- Reports are limited per network (5 an hour, IPv4 /24 and IPv6 /56, as the Community's are) and count once per
  network per site.

### What a report does

- Every report is kept 90 days, then deleted by the daily run whether or not another arrives, with the site, the reason, the note, the reporter's network hash (never the address)
  and the time, and is sent to the moderation inbox (`ABUSE_EMAIL`) when it is set.
- **A free-address site with reports from 3 networks within 24 hours, at least one for Phishing or Fraud or
  Malware, is held**: it answers **This Site Isn't Available** (`503`) until a moderator looks. Its owner is told by
  email (below) and in the Publish panel. A site on a
  custom domain is never held automatically.
- A moderator then **Restores** the site (the reports so far no longer count toward a hold, and it serves again) or
  **Takes It Down**. A moderator can also put any site on hold. A hold keeps the site's files and its custom domain.

### What its owner is emailed

One email for each **hold**, **takedown** and **restore**, whoever or whatever made it, and none for one that changes
nothing (a hold on a site already held). It goes to the site's owner at their account's verified address. It is about
their account's own site, so no notification switch turns it off.

- **On hold**: that visitors can't see the site while it is looked at, why in plain words (the kind of reason, such as
  "phishing or fraud"; with none given, that it may break the terms), that they can still open and edit it and need do
  nothing else, that another email brings the outcome, and how to reply.
- **Taken down**: that it is offline at every address and can't be published, the kind of reason, that its custom domain
  was disconnected if it had one, that they can still open and edit it, and how to ask for a review.
- **Restored**: that the hold or takedown is over, and whether the site is back online or still unpublished. After a
  takedown, that a custom domain can be added again in the Publish panel.

It never says who reported the site, what they wrote, their address, or how many did. A moderator's own note is for the
record and is never sent; the kind of reason is a field of its own.

An email that can't be sent never stops or undoes what it is about: it is tried again by the daily run until it has gone
once. One whose hold has ended meanwhile is dropped, since the email about what came after says where the site stands.
An owner with no verified address, or a site deleted since, gets none.

## Takedown

- A **takedown** stops a site at every address at once: one write of its state to `taken-down`, which the host answers
  with **This Site Isn't Available** (`451`). No content of the site is shown.
- The site's owner can still open and edit it in the editor; publishing it is refused ("This site was taken down
  for breaking the terms. Reply to our email to ask for a review.").
- Its **custom domain** is removed in the same step: the site is down first, and its domain is free in livesites at once,
  then deleted at Cloudflare. A Cloudflare that can't be reached holds nothing up: the daily run asks again until the
  hostname is gone. No domain can be added while the site is down. A **Restore** does not put it back, because someone
  else may have it by then: the owner adds it again in the Publish panel.
- A takedown is made by a moderator through the api's moderation door, behind `MODERATION_TOKEN`
  ([blueprint](blueprints/publish-api.md) "Moderation"). Reversing it (**Restore**) is the same door.
- Every hold, takedown and restore is logged with its reason and who made it.

## Terms

The platform's terms already say a published site is its owner's public content and can be reported and taken down
([Platform registration](../016-platform/platform-registration.md)). The Report page links to them.
